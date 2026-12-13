
import {
  AppRole,
  AvailabilityKind,
  Prisma,
} from "@prisma/client";

import { revalidatePath } from "next/cache";

import {
  apiJson,
  badRequest,
  conflict,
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
  createLeaveRequest,
  LeaveRequestConflictError,
  LeaveRequestEmployeeError,
} from "@/lib/services/leave-service";

// GET: LIST LEAVE REQUESTS
export function GET(request: Request) {
  return withApiUser(request, async (user) => {
    const employeeWhere: Prisma.EmployeeWhereInput = {
      workspaceId: user.workspaceId,
    };

    // POD_LEAD: only employees in pods they lead.
    if (user.role === AppRole.POD_LEAD) {
      const ledPodIds =
        user.employee?.ledPods.map((pod) => pod.id) ?? [];

      if (ledPodIds.length === 0) {
        return apiJson({ data: [] });
      }

      employeeWhere.podId = {
        in: ledPodIds,
      };
    }

    // EMPLOYEE: only their own requests.
    else if (user.role === AppRole.EMPLOYEE) {
      if (!user.employeeId) {
        return apiJson({ data: [] });
      }

      employeeWhere.id = user.employeeId;
    }

    // ADMIN: all requests in their workspace.
    else if (!isRole(user.role, AppRole.ADMIN)) {
      return forbidden();
    }

    const requests = await prisma.leaveRequest.findMany({
      where: {
        workspaceId: user.workspaceId,
        employee: employeeWhere,
      },
      select: {
        id: true,
        employeeId: true,
        requesterId: true,
        startDate: true,
        endDate: true,
        kind: true,
        reason: true,
        status: true,
        reviewerId: true,
        decisionNote: true,
        decidedAt: true,
        createdAt: true,

        employee: {
          select: {
            id: true,
            name: true,
            podId: true,
          },
        },
      },
      orderBy: [
        { status: "asc" },
        { startDate: "asc" },
        { createdAt: "desc" },
      ],
    });

    return apiJson({
      data: requests,
    });
  });
}

// POST: CREATE LEAVE REQUEST
export function POST(request: Request) {
  return withApiUser(request, async (user) => {
    if (
      !isRole(
        user.role,
        AppRole.ADMIN,
        AppRole.POD_LEAD,
        AppRole.EMPLOYEE,
      )
    ) {
      return forbidden();
    }

    // Every role can request leave only for their own
    // linked employee record.
    if (!user.employeeId || !user.membershipId) {
      return forbidden(
        "Your account must have an active workspace membership linked to an employee record.",
      );
    }

    const body = await readJsonObject(request);

    // Validate dates.
    const startDate = requiredString(body, "startDate");
    const endDate = requiredString(body, "endDate");

    parseDate(startDate, "startDate");
    parseDate(endDate, "endDate");

    if (endDate < startDate) {
      return badRequest(
        "End date cannot be earlier than start date.",
      );
    }

    // Enforce the inclusive 90-calendar-day limit.
    const start = new Date(`${startDate}T00:00:00.000Z`);
    const end = new Date(`${endDate}T00:00:00.000Z`);

    const duration =
      Math.floor(
        (end.getTime() - start.getTime()) / 86_400_000,
      ) + 1;

    if (duration > 90) {
      return badRequest(
        "A single leave request cannot exceed 90 days.",
      );
    }

    // Validate leave type.
    const kind =
      body.kind === undefined
        ? AvailabilityKind.LEAVE
        : body.kind;

    if (
      kind !== AvailabilityKind.LEAVE &&
      kind !== AvailabilityKind.COMP_OFF
    ) {
      return badRequest(
        "kind must be LEAVE or COMP_OFF.",
      );
    }

    // Validate reason.
    if (
      body.reason !== undefined &&
      body.reason !== null &&
      typeof body.reason !== "string"
    ) {
      return badRequest("Reason must be a string.");
    }

    const reason =
      typeof body.reason === "string"
        ? body.reason.trim() || null
        : null;

    if (reason && reason.length > 1000) {
      return badRequest(
        "Reason cannot exceed 1000 characters.",
      );
    }

    try {
      const data = await createLeaveRequest({
        workspaceId: user.workspaceId,
        employeeId: user.employeeId,

        // WorkspaceMembership ID, not AppUser ID.
        requesterId: user.membershipId,

        startDate,
        endDate,
        kind,
        reason,
      });

      revalidatePath("/roster");
      revalidatePath("/setup");
      revalidatePath("/");

      return apiJson({ data }, 201);
    } catch (error) {
      if (error instanceof LeaveRequestConflictError) {
        return conflict(error.message);
      }

      if (error instanceof LeaveRequestEmployeeError) {
        return notFound(
          "Linked employee record was not found.",
        );
      }

      throw error;
    }
  });
}
