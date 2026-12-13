
import {
  AppRole,
  AvailabilityKind,
  Prisma,
} from "@prisma/client";

import { revalidatePath } from "next/cache";

import { canAccessEmployee } from "@/lib/auth/access";

import {
  apiJson,
  badRequest,
  forbidden,
  isRole,
  notFound,
  parseDate,
  readJsonObject,
  requiredString,
  withApiUser,
} from "@/lib/api/http";
import { prisma } from "@/lib/db/prisma";

import {
  LeaveRequestConflictError,
  LeaveRequestEmployeeError,
  saveAvailability,
} from "@/lib/services/leave-service";

import {
  revalidateRosterFromCurrentState,
} from "@/lib/services/roster"

// --------------------------------------------------
// GET: FETCH AVAILABILITY
// --------------------------------------------------

export function GET(request: Request) {
  return withApiUser(request, async (user) => {
    const employeeWhere: Prisma.EmployeeWhereInput = {
      workspaceId: user.workspaceId,
    };

    if (user.role === AppRole.POD_LEAD) {
      const ledPodIds =
        user.employee?.ledPods?.map((pod) => pod.id) ?? [];

      if (ledPodIds.length === 0) {
        return apiJson({ data: [] });
      }

      employeeWhere.podId = {
        in: ledPodIds,
      };
    } else if (user.role === AppRole.EMPLOYEE) {
      if (!user.employeeId) {
        return apiJson({ data: [] });
      }

      employeeWhere.id = user.employeeId;
    } else if (!isRole(user.role, AppRole.ADMIN)) {
      return forbidden();
    }

    const availability = await prisma.availability.findMany({
      where: {
        workspaceId: user.workspaceId,
        employee: employeeWhere,
      },
      select: {
        id: true,
        employeeId: true,
        date: true,
        kind: true,
        note: true,
        employee: {
          select: {
            id: true,
            name: true,
            podId: true,
          },
        },
      },
      orderBy: [
        { date: "asc" },
        { employee: { name: "asc" } },
      ],
    });

    return apiJson({
      data: availability,
    });
  });
}

// --------------------------------------------------
// POST: CREATE OR UPDATE AVAILABILITY
// --------------------------------------------------

export function POST(request: Request) {
  return withApiUser(request, async (user) => {
    if (!isRole(user.role, AppRole.ADMIN, AppRole.POD_LEAD)) {
      return forbidden();
    }

    const body = await readJsonObject(request);

    const employeeId = requiredString(
      body,
      "employeeId",
      128,
    );

    const date = requiredString(body, "date", 10);

    parseDate(date, "date");

    if (
      typeof body.kind !== "string" ||
      !Object.values(AvailabilityKind).includes(
        body.kind as AvailabilityKind,
      )
    ) {
      return badRequest("Invalid availability kind.");
    }

    const kind = body.kind as AvailabilityKind;

    if (
      body.note !== undefined &&
      body.note !== null &&
      typeof body.note !== "string"
    ) {
      return badRequest("Note must be a string.");
    }

    const note =
      typeof body.note === "string"
        ? body.note.trim() || null
        : null;

    if (note && note.length > 1000) {
      return badRequest(
        "Note cannot exceed 1000 characters.",
      );
    }

    // Verify employee belongs to the current workspace.
    const employee = await prisma.employee.findFirst({
      where: {
        id: employeeId,
        workspaceId: user.workspaceId,
      },
      select: {
        id: true,
        podId: true,
      },
    });

    if (!employee) {
      return notFound("Employee not found.");
    }

    // Enforce employee-level access for Pod Leads.
    if (!canAccessEmployee(user, employee)) {
      return forbidden(
        "Employee is outside your access scope.",
      );
    }

    try {
      const data = await saveAvailability({
        workspaceId: user.workspaceId,
        employeeId: employee.id,
        date,
        kind,
        note,
      });

      const [year, month] = date.split("-").map(Number);

      // Revalidate only if a roster exists for this month.
      const roster = await prisma.roster.findFirst({
        where: {
          workspaceId: user.workspaceId,
          year,
          month,
        },
        select: {
          id: true,
        },
      });

      let revalidationWarning: string | null = null;

      if (roster) {
        try {
          await revalidateRosterFromCurrentState(
            user.workspaceId,
            year,
            month,
          );
        } catch (error) {
          console.error(
            "Availability saved, but roster revalidation failed:",
            error,
          );

          revalidationWarning =
            "Availability was saved, but the roster could not be refreshed. Please retry roster revalidation.";
        }
      }

      revalidatePath("/setup");
      revalidatePath("/roster");
      revalidatePath("/");

      return apiJson({
        data,
        ...(revalidationWarning
          ? { warning: revalidationWarning }
          : {}),
      });
    } catch (error) {
      if (error instanceof LeaveRequestConflictError) {
        return apiJson(
          { error: error.message },
          409,
        );
      }

      if (error instanceof LeaveRequestEmployeeError) {
        return notFound(error.message);
      }

      throw error;
    }
  });
}
