
"use server";

import { AppRole } from "@prisma/client";
import { revalidatePath } from "next/cache";

import { requireAppRole } from "@/lib/auth/access";

import {
  createHoliday,
  syncIndiaHolidayCalendar,
} from "@/lib/services/holiday-service";

import {
  getFormString,
  getInteger,
  validateActionDate,
  validateYear,
} from "@/lib/actions/form-helpers";

export async function createHolidayAction(
  formData: FormData,
) {
  const user = await requireAppRole(AppRole.ADMIN);

  const date = getFormString(formData, "date");
  const name = getFormString(formData, "name");

  validateActionDate(date);

  await createHoliday({
    workspaceId: user.workspaceId,
    date,
    name,
  });

  revalidatePath("/setup");
  revalidatePath("/roster");
  revalidatePath("/");
}

export async function syncIndiaHolidaysAction(
  formData: FormData,
) {
  const user = await requireAppRole(AppRole.ADMIN);

  const year = getInteger(
    formData,
    "year",
    new Date().getFullYear(),
  );

  validateYear(year);

  const result = await syncIndiaHolidayCalendar(
    user.workspaceId,
    year,
  );

  revalidatePath("/setup");
  revalidatePath("/roster");
  revalidatePath("/");

  return result;
}
