
"use server";

import {
  AppRole,
  AvailabilityKind,
} from "@prisma/client";

import { revalidatePath } from "next/cache";

import {
  canAccessEmployee,
  requireAppRole,
} from "@/lib/auth/access";

import {
  getEmployeeAccessTarget,
} from "@/lib/services/employee-service";

import {
  createLeaveRequest,
  reviewLeaveRequest,
  saveAvailability,
  getLeaveRequestForReview,
} from "@/lib/services/leave-service";

import {
  getFormString,
  getOptionalFormString,
  getAvailabilityKind,
  parseDateOnly,
} from "@/lib/actions/form-helpers";
import { revalidateRosterFromCurrentState } from "@/lib/services/roster"


export async function createLeaveAction(formData: FormData) {
  const user = await requireAppRole(
    AppRole.ADMIN,
    AppRole.POD_LEAD,
  );

  const employeeId = getFormString(formData, "employeeId");
  const startDate = getFormString(formData, "startDate");
  const endDate = getFormString(formData, "endDate");

  const kind = getAvailabilityKind(
    getFormString(formData, "kind"),
  );

  const note = getOptionalFormString(formData, "note");

  const start = parseDateOnly(startDate);
  const end = parseDateOnly(endDate);

  if (!start || !end || endDate < startDate) {
    throw new Error("Choose a valid start and end date.");
  }

  const duration =
    Math.floor(
      (Date.UTC(
        end.getFullYear(),
        end.getMonth(),
        end.getDate(),
      ) -
        Date.UTC(
          start.getFullYear(),
          start.getMonth(),
          start.getDate(),
        )) /
        86_400_000,
    ) + 1;

  if (duration > 90) {
    throw new Error(
      "An availability range cannot exceed 90 calendar days.",
    );
  }

  const employee = await getEmployeeAccessTarget(
    user.workspaceId,
    employeeId,
  );

  if (!employee || !canAccessEmployee(user, employee)) {
    throw new Error(
      "You cannot change this employee's availability.",
    );
  }

  await saveAvailability({
    workspaceId: user.workspaceId,
    employeeId,
    startDate,
    endDate,
    kind,
    note,
  });

  revalidatePath("/setup");
  revalidatePath("/roster");
  revalidatePath("/");
}


export async function createLeaveRequestAction(
  formData: FormData,
) {
  const user = await requireAppRole(
    AppRole.ADMIN,
    AppRole.POD_LEAD,
    AppRole.EMPLOYEE,
  );

  if (!user.membershipId || !user.employeeId) {
    throw new Error(
      "Your account must have an active workspace membership linked to an employee.",
    );
  }

  const startDate = getFormString(
    formData,
    "startDate",
  );

  const endDate = getFormString(
    formData,
    "endDate",
  );

  const reason = getOptionalFormString(
    formData,
    "reason",
  );

  const kind = getAvailabilityKind(
    getOptionalFormString(formData, "kind") ?? "LEAVE",
  );

  if (
    kind !== AvailabilityKind.LEAVE &&
    kind !== AvailabilityKind.COMP_OFF
  ) {
    throw new Error("Choose leave or comp-off.");
  }

  const start = parseDateOnly(startDate);
  const end = parseDateOnly(endDate);

  if (!start || !end || end < start) {
    throw new Error("Choose a valid date range.");
  }

  const duration =
    Math.floor(
      (end.getTime() - start.getTime()) / 86_400_000,
    ) + 1;

  if (duration > 90) {
    throw new Error(
      "A single request cannot exceed 90 days.",
    );
  }

  await createLeaveRequest({
    workspaceId: user.workspaceId,
    employeeId: user.employeeId,
    requesterId: user.membershipId,
    startDate,
    endDate,
    reason,
    kind,
  });

  revalidatePath("/roster");
  revalidatePath("/setup");
}

export async function reviewLeaveRequestAction(
  formData: FormData,
) {
  const reviewer = await requireAppRole(
    AppRole.ADMIN,
    AppRole.POD_LEAD,
  );
  if (!reviewer.membershipId) {
     throw new Error("Active workspace membership required.");
  }
  

  const requestId = getFormString(
    formData,
    "requestId",
  );

  const decision = getFormString(
    formData,
    "decision",
  );

  const decisionNote = getOptionalFormString(
    formData,
    "decisionNote",
  );

  if (
    decision !== "APPROVED" &&
    decision !== "REJECTED"
  ) {
    throw new Error("Choose approve or reject.");
  }

  const request = await getLeaveRequestForReview(
    reviewer.workspaceId,
    requestId,
  );

  if (!request || request.status !== "PENDING") {
    throw new Error(
      "This request is no longer pending.",
    );
  }

  // requesterId is a WorkspaceMembership ID.
  if (request.requesterId === reviewer.membershipId) {
    throw new Error(
      "You cannot review your own leave request.",
    );
  }

  if (!canAccessEmployee(reviewer, request.employee)) {
    throw new Error(
      "You cannot review requests for this employee.",
    );
  }

  const result = await reviewLeaveRequest({
    workspaceId: reviewer.workspaceId,
    requestId,
    reviewerId: reviewer.membershipId,
    decision,
    decisionNote,
  });

  if (decision === "APPROVED") {
    for (const period of result.affectedMonths) {
      await revalidateRosterFromCurrentState(
        reviewer.workspaceId,
        period.year,
        period.month,
      );
    }
  }

  revalidatePath("/roster");
  revalidatePath("/setup");
  revalidatePath("/");
}
