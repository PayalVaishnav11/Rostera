
import { AppRole } from "@prisma/client";
import { revalidatePath } from "next/cache";

import { canAccessEmployee } from "@/lib/auth/access";

import {
  apiJson,
  badRequest,
  forbidden,
  isRole,
  notFound,
  parseDate,
  withApiUser,
} from "@/lib/api/http";

import { prisma } from "@/lib/db/prisma";
import {
  deleteAvailability,
  LeaveRequestConflictError,
  LeaveRequestEmployeeError,
} from "@/lib/services/leave-service";

import {
  revalidateRosterFromCurrentState,
} from "@/lib/services/roster"

type Context = {
  params: Promise<{
    employeeId: string;
    date: string;
  }>;
};

// --------------------------------------------------
// DELETE: REMOVE AVAILABILITY
// --------------------------------------------------

export async function DELETE(
  request: Request,
  context: Context,
) {
  return withApiUser(request, async (user) => {
    if (!isRole(user.role, AppRole.ADMIN, AppRole.POD_LEAD)) {
      return forbidden();
    }

    const { employeeId, date } = await context.params;

    if (!employeeId?.trim() || employeeId.length > 128) {
      return badRequest("A valid employee ID is required.");
    }

    parseDate(date, "date");

    // Verify employee belongs to the authenticated workspace.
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

    // Enforce Admin / Pod Lead access scope.
    if (!canAccessEmployee(user, employee)) {
      return forbidden(
        "Employee is outside your access scope.",
      );
    }

    let result;

    try {
      result = await deleteAvailability({
        workspaceId: user.workspaceId,
        employeeId: employee.id,
        date,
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

    if (!result.deleted) {
      return notFound("Availability record not found.");
    }

    // Revalidate the affected roster after successful deletion.
    const [year, month] = date.split("-").map(Number);

    let revalidationWarning: string | null = null;

    try {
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

      if (roster) {
        await revalidateRosterFromCurrentState(
          user.workspaceId,
          year,
          month,
        );
      }
    } catch (error) {
      console.error(
        "Availability deleted, but roster revalidation failed:",
        error,
      );

      revalidationWarning =
        "Availability was deleted, but the roster could not be refreshed. Please retry roster revalidation.";
    }

    revalidatePath("/setup");
    revalidatePath("/roster");
    revalidatePath("/");

    return apiJson({
      data: {
        employeeId: employee.id,
        date,
        deleted: true,
      },
      ...(revalidationWarning
        ? { warning: revalidationWarning }
        : {}),
    });
  });
}
