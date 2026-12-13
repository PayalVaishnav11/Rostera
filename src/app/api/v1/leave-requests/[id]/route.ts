
import { AppRole, LeaveRequestStatus } from "@prisma/client";
import { revalidatePath } from "next/cache";

import { canAccessEmployee } from "@/lib/auth/access";

import {
  apiJson,
  badRequest,
  conflict,
  forbidden,
  isRole,
  notFound,
  readJsonObject,
  withApiUser,
} from "@/lib/api/http";

import { prisma } from "@/lib/db/prisma";

import {
  LeaveRequestConflictError,
  LeaveRequestNotFoundError,
  reviewLeaveRequest,
} from "@/lib/services/leave-service";

import { revalidateRosterFromCurrentState } from "@/lib/services/roster"

type Context = {
  params: Promise<{ id: string }>;
};

export async function PATCH(
  request: Request,
  context: Context,
) {
  return withApiUser(request, async (user) => {
    // Only ADMIN and POD_LEAD can review leave requests.
    if (!isRole(user.role, AppRole.ADMIN, AppRole.POD_LEAD)) {
      return forbidden();
    }

    if (!user.membershipId) {
      return forbidden("Active workspace membership is required.");
    }

    const { id } = await context.params;
    const requestId = id?.trim();

    if (!requestId) {
      return badRequest("Invalid leave request ID.");
    }

    const body = await readJsonObject(request);

    const decision = body.decision;

    if (
      decision !== LeaveRequestStatus.APPROVED &&
      decision !== LeaveRequestStatus.REJECTED
    ) {
      return badRequest(
        "decision must be APPROVED or REJECTED.",
      );
    }

    // Validate decision note.
    if (
      body.decisionNote !== undefined &&
      body.decisionNote !== null &&
      typeof body.decisionNote !== "string"
    ) {
      return badRequest("Decision note must be a string.");
    }

    const decisionNote =
      typeof body.decisionNote === "string"
        ? body.decisionNote.trim() || null
        : null;

    if (decisionNote && decisionNote.length > 1000) {
      return badRequest(
        "Decision note cannot exceed 1000 characters.",
      );
    }

    // Find the request within the authenticated workspace.
    const leaveRequest = await prisma.leaveRequest.findFirst({
      where: {
        id: requestId,
        workspaceId: user.workspaceId,
      },
      select: {
        id: true,
        status: true,
        employee: {
          select: {
            id: true,
            podId: true,
          },
        },
      },
    });

    if (!leaveRequest) {
      return notFound("Leave request not found.");
    }

    if (leaveRequest.status !== LeaveRequestStatus.PENDING) {
      return conflict(
        "This leave request has already been reviewed.",
      );
    }

    // Enforce employee-level access.
    if (!canAccessEmployee(user, leaveRequest.employee)) {
      return forbidden(
        "Leave request is outside your access scope.",
      );
    }

    let result;

    try {
      result = await reviewLeaveRequest({
        workspaceId: user.workspaceId,
        requestId,
        reviewerId: user.membershipId,
        decision,
        decisionNote,
      });
    } catch (error) {
      if (error instanceof LeaveRequestNotFoundError) {
        return notFound(error.message);
      }

      if (error instanceof LeaveRequestConflictError) {
        return conflict(error.message);
      }

      throw error;
    }

    // Approval has already committed at this point.
    // Roster revalidation is a separate operation.
    let rosterRevalidationFailed = false;

    if (decision === LeaveRequestStatus.APPROVED) {
      try {
        for (const affectedMonth of result.affectedMonths) {
          const roster = await prisma.roster.findFirst({
            where: {
              workspaceId: user.workspaceId,
              year: affectedMonth.year,
              month: affectedMonth.month,
            },
            select: {
              id: true,
            },
          });

          if (roster) {
            await revalidateRosterFromCurrentState(
              user.workspaceId,
              affectedMonth.year,
              affectedMonth.month,
            );
          }
        }
      } catch (error) {
        rosterRevalidationFailed = true;

        console.error(
          "Leave was approved, but roster revalidation failed.",
          {
            requestId,
            workspaceId: user.workspaceId,
            error,
          },
        );
      }
    }

    revalidatePath("/roster");
    revalidatePath("/setup");
    revalidatePath("/");

    if (rosterRevalidationFailed) {
      return apiJson({
        data: result,
        warning:
          "Leave request was successfully approved, but roster revalidation failed. The affected roster requires attention.",
      });
    }

    return apiJson({
      data: result,
    });
  });
}
