
"use server";

import { revalidatePath } from "next/cache";
import { AppRole, DayStatus } from "@prisma/client";

import {
  canAccessEmployee,
  requireAppRole,
} from "@/lib/auth/access";

import {
  getEmployeeAccessTarget,
} from "@/lib/services/employee-service";

import {
  generateAndSaveRoster,
  setEmployeeDayStatus,
  publishRoster,
  revalidateRosterFromCurrentState,
} from "@/lib/services/roster"

import {
  getFormString,
  getInteger,
  getDayStatus,
  validatePeriod,
  validateDateInMonth,
} from "@/lib/actions/form-helpers";


export async function generateRosterAction(
  year: number,
  month: number,
) {
  const user = await requireAppRole(AppRole.ADMIN);

  validatePeriod(year, month);

  const roster = await revalidateRosterFromCurrentState(
    user.workspaceId,
    year,
    month,
  );

  revalidatePath("/");
  revalidatePath("/roster");
  revalidatePath("/setup");

  return {
    id: roster.id,
    hardConflicts: roster.conflicts.filter(
      (conflict) => conflict.severity === "HARD",
    ).length,
    softConflicts: roster.conflicts.filter(
      (conflict) => conflict.severity === "SOFT",
    ).length,
  };
}


export async function updateDayAction(
  formData: FormData,
) {
  const user = await requireAppRole(
    AppRole.ADMIN,
    AppRole.POD_LEAD,
  );

  const year = getInteger(formData, "year");
  const month = getInteger(formData, "month");
  const employeeId = getFormString(formData, "employeeId");
  const date = getFormString(formData, "date");
  const status = getDayStatus(
    getFormString(formData, "status"),
  );

  validatePeriod(year, month);
  validateDateInMonth(date, year, month);

  const employee = await getEmployeeAccessTarget(
    user.workspaceId,
    employeeId,
  );

  if (!employee || !canAccessEmployee(user, employee)) {
    throw new Error(
      "You cannot edit this employee's roster.",
    );
  }

  await setEmployeeDayStatus(
    user.workspaceId,
    year,
    month,
    employeeId,
    date,
    status,
  );

  revalidatePath("/");
  revalidatePath("/roster");
}


export async function markAvailabilityAction(
  formData: FormData,
) {
  const user = await requireAppRole(
    AppRole.ADMIN,
    AppRole.POD_LEAD,
  );
  const note = getFormString(formData, "note");

  const year = getInteger(formData, "year");
  const month = getInteger(formData, "month");
  const employeeId = getFormString(formData, "employeeId");
  const date = getFormString(formData, "date");
  const kind = getFormString(formData, "kind");

  validatePeriod(year, month);
  validateDateInMonth(date, year, month);

  const statusByKind = {
    LEAVE: DayStatus.LEAVE,
    COMP_OFF: DayStatus.COMP_OFF,
    UNAVAILABLE: DayStatus.UNAVAILABLE,
  } as const;

  if (!(kind in statusByKind)) {
    throw new Error("Invalid availability type.");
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

  await setEmployeeDayStatus(
    user.workspaceId,
    year,
    month,
    employeeId,
    date,
    statusByKind[kind as keyof typeof statusByKind],
    note,
  );

  revalidatePath("/");
  revalidatePath("/roster");
  revalidatePath("/setup");
}


export async function publishRosterAction(
  year: number,
  month: number,
) {
  const user = await requireAppRole(AppRole.ADMIN);

  validatePeriod(year, month);

  await publishRoster(
    user.workspaceId,
    year,
    month,
  );

  revalidatePath("/roster");
  revalidatePath("/");
}
