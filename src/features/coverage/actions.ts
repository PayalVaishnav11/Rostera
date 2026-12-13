"use server";

import { AppRole } from "@prisma/client";
import { revalidatePath } from "next/cache";

import { requireAppRole } from "@/lib/auth/access";
import {
  getFormString,
  getInteger,
} from "@/lib/actions/form-helpers";
import {
  saveBrandProcess,
  updateBrandProcess,
  deleteUnusedBrandProcess,
  archiveBrandProcess,
} from "@/lib/services/brand-service";


export async function createBrandProcessAction(
  formData: FormData,
) {
  const user = await requireAppRole(AppRole.ADMIN);

  const brandId = getFormString(formData, "brandId");
  const processId = getFormString(formData, "processId");
  const calendarType = getFormString(
    formData,
    "calendarType",
  );

  const minStaff = getInteger(
    formData,
    "minStaff",
    1,
  );

  const allowedCalendarTypes = [
    "ALWAYS_ON",
    "HOLIDAYS_OFF",
    "SUNDAY_AND_HOLIDAYS_OFF",
  ] as const;

  if (
    !allowedCalendarTypes.some(
      (value) => value === calendarType,
    )
  ) {
    throw new Error("Invalid calendar type.");
  }

  if (minStaff < 1) {
    throw new Error("Minimum staff must be at least 1.");
  }

  await saveBrandProcess({
    workspaceId: user.workspaceId,
    brandId,
    processId,
    calendarType: calendarType as
      | "ALWAYS_ON"
      | "HOLIDAYS_OFF"
      | "SUNDAY_AND_HOLIDAYS_OFF",
    minStaff,
  });

  revalidatePath("/setup");
  revalidatePath("/roster");
}


function getCoverageFormValues(formData: FormData) {
  const brandProcessId = getFormString(formData, "brandProcessId");
  const calendarType = getFormString(formData, "calendarType");
  const minStaff = getInteger(formData, "minStaff", 1);

  const allowedCalendarTypes = [
    "ALWAYS_ON",
    "HOLIDAYS_OFF",
    "SUNDAY_AND_HOLIDAYS_OFF",
  ] as const;

  if (!allowedCalendarTypes.some((value) => value === calendarType)) {
    throw new Error("Invalid calendar type.");
  }

  if (!Number.isInteger(minStaff) || minStaff < 1 || minStaff > 1000) {
    throw new Error("Minimum staff must be between 1 and 1000.");
  }

  return {
    brandProcessId,
    calendarType: calendarType as
      | "ALWAYS_ON"
      | "HOLIDAYS_OFF"
      | "SUNDAY_AND_HOLIDAYS_OFF",
    minStaff,
  };
}

export async function updateBrandProcessAction(formData: FormData) {
  const user = await requireAppRole(AppRole.ADMIN);
  const values = getCoverageFormValues(formData);

  await updateBrandProcess({
    workspaceId: user.workspaceId,
    ...values,
  });

  revalidatePath("/setup");
  revalidatePath("/roster");
}

export async function deleteBrandProcessAction(formData: FormData) {
  const user = await requireAppRole(AppRole.ADMIN);
  const brandProcessId = getFormString(formData, "brandProcessId");

  await deleteUnusedBrandProcess(user.workspaceId, brandProcessId);

  revalidatePath("/setup");
  revalidatePath("/roster");
}

export async function archiveBrandProcessAction(formData: FormData) {
  const user = await requireAppRole(AppRole.ADMIN);
  const brandProcessId = getFormString(formData, "brandProcessId");

  await archiveBrandProcess(user.workspaceId, brandProcessId);

  revalidatePath("/setup");
  revalidatePath("/roster");
}
