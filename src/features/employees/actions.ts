
"use server";

import {
  AppRole,
  Weekday,
  WeeklyOffPolicy,
} from "@prisma/client";
import { revalidatePath } from "next/cache";

import { requireAppRole } from "@/lib/auth/access";
import { createEmployee , updateEmployee } from "@/lib/services/employee-service";


import {
  getFormString,
  getOptionalFormString,
} from "@/lib/actions/form-helpers";

function isWeekday(value: string): value is Weekday {
  return Object.values(Weekday).some((day) => day === value);
}

function isWeeklyOffPolicy(
  value: string,
): value is WeeklyOffPolicy {
  return Object.values(WeeklyOffPolicy).some(
    (policy) => policy === value,
  );
}


export async function createEmployeeAction(formData: FormData) {
  // 1. Authenticate and authorize.
  const user = await requireAppRole(AppRole.ADMIN);

  // 2. Read employee details.
  const name = getFormString(formData, "name");
  const email = getFormString(formData, "email");
  const designationId = getFormString(formData, "designationId");
  const podId = getOptionalFormString(formData, "podId");

  // 3. Validate workspace role.
  const roleValue = getFormString(formData, "role");

  if (
    roleValue !== AppRole.EMPLOYEE &&
    roleValue !== AppRole.POD_LEAD
  ) {
    throw new Error("Please select a valid employee role.");
  }

  const role: AppRole = roleValue;


  // 4. Parse Leadership Pods.
  const rawLedPodIds = formData.getAll("ledPodIds");

  if (rawLedPodIds.some((value) => typeof value !== "string")) {
    throw new Error("Invalid leadership Pod selection.");
  }

  const ledPodIds = rawLedPodIds.map((value) => {
    const id = (value as string).trim();

    if (!id) {
      throw new Error("Invalid leadership Pod ID.");
    }

    return id;
  });

  if (new Set(ledPodIds).size !== ledPodIds.length) {
    throw new Error(
      "Duplicate leadership Pod selections are not allowed.",
    );
  }
  
  // 5. Parse weekly-off days.
  const rawWeeklyOffDays = formData.getAll("weeklyOffDays");

  const weeklyOffDays = rawWeeklyOffDays.map((value) => {
    if (typeof value !== "string") {
      throw new Error("Invalid weekly off selection.");
    }

    const day = value.trim();

    if (!isWeekday(day)) {
      throw new Error(`Invalid weekly off day: ${day}`);
    }

    return day;
  });

  if (weeklyOffDays.length < 1 || weeklyOffDays.length > 6) {
    throw new Error("Select between 1 and 6 weekly off days.");
  }

  if (new Set(weeklyOffDays).size !== weeklyOffDays.length) {
    throw new Error("Duplicate weekly off days are not allowed.");
  }

  
  // 6. Validate weekly-off policy.
  const policyValue =
    getOptionalFormString(formData, "weeklyOffPolicy") ??
    WeeklyOffPolicy.MANDATORY;

  if (!isWeeklyOffPolicy(policyValue)) {
    throw new Error("Please select a valid weekly off policy.");
  }

  const weeklyOffPolicy = policyValue;

  // 7. Create employee and pending invitation.
  await createEmployee({
    workspaceId: user.workspaceId,
    invitedByMembershipId: user.membershipId,

    name,
    email,
    designationId,
    podId,

    weeklyOffDays,
    weeklyOffPolicy,

    role,
    ledPodIds,
  });

  // 8. Refresh affected pages.
  revalidatePath("/setup");
  revalidatePath("/roster");
  revalidatePath("/");
}


export async function updateEmployeeAction(formData: FormData) {
  const user = await requireAppRole(AppRole.ADMIN);

  const employeeId = getFormString(formData, "employeeId");
  const name = getFormString(formData, "name");
  const designationId = getFormString(formData, "designationId");
  const podId = getOptionalFormString(formData, "podId");

  const roleValue = getFormString(formData, "role");

  if (
    roleValue !== AppRole.EMPLOYEE &&
    roleValue !== AppRole.POD_LEAD
  ) {
    throw new Error("Please select a valid employee role.");
  }

  const rawLedPodIds = formData.getAll("ledPodIds");

  if (rawLedPodIds.some((value) => typeof value !== "string")) {
    throw new Error("Invalid leadership Pod selection.");
  }

  const ledPodIds = rawLedPodIds.map((value) => (value as string).trim());

  if (ledPodIds.some((id) => !id)) {
    throw new Error("Invalid leadership Pod ID.");
  }

  if (new Set(ledPodIds).size !== ledPodIds.length) {
    throw new Error("Duplicate leadership Pod selections are not allowed.");
  }

  const rawWeeklyOffDays = formData.getAll("weeklyOffDays");

  const weeklyOffDays = rawWeeklyOffDays.map((value) => {
    if (typeof value !== "string" || !isWeekday(value.trim())) {
      throw new Error("Invalid weekly off selection.");
    }

    return value.trim() as Weekday;
  });

  if (
    weeklyOffDays.length < 1 ||
    weeklyOffDays.length > 6 ||
    new Set(weeklyOffDays).size !== weeklyOffDays.length
  ) {
    throw new Error("Select between 1 and 6 unique weekly off days.");
  }

  const policyValue =
    getOptionalFormString(formData, "weeklyOffPolicy") ??
    WeeklyOffPolicy.MANDATORY;

  if (!isWeeklyOffPolicy(policyValue)) {
    throw new Error("Please select a valid weekly off policy.");
  }

  await updateEmployee({
    workspaceId: user.workspaceId,
    employeeId,
    name,
    designationId,
    podId,
    weeklyOffDays,
    weeklyOffPolicy: policyValue,
    role: roleValue,
    ledPodIds,
  });

  revalidatePath("/setup");
  revalidatePath("/roster");
  revalidatePath("/");
}

