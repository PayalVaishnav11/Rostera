
"use server";

import { AppRole } from "@prisma/client";
import { revalidatePath } from "next/cache";

import { requireAppRole } from "@/lib/auth/access";
import {
  createDesignation,
  updateDesignation,
  setDesignationActive,
} from "@/lib/services/designation-service";

import { getFormString } from "@/lib/actions/form-helpers";

export async function createDesignationAction(formData: FormData) {
  const user = await requireAppRole(AppRole.ADMIN);

  const name = getFormString(formData, "name");

  await createDesignation({
    workspaceId: user.workspaceId,
    name,
  });

  revalidatePath("/setup");
}

export async function updateDesignationAction(formData: FormData) {
  const user = await requireAppRole(AppRole.ADMIN);

  const designationId = getFormString(formData, "designationId");
  const name = getFormString(formData, "name");

  await updateDesignation({
    workspaceId: user.workspaceId,
    designationId,
    name,
  });

  revalidatePath("/setup");
}

export async function deactivateDesignationAction(formData: FormData) {
  const user = await requireAppRole(AppRole.ADMIN);

  const designationId = getFormString(formData, "designationId");

  await setDesignationActive(
    user.workspaceId,
    designationId,
    false,
  );

  revalidatePath("/setup");
}

export async function reactivateDesignationAction(formData: FormData) {
  const user = await requireAppRole(AppRole.ADMIN);

  const designationId = getFormString(formData, "designationId");

  await setDesignationActive(
    user.workspaceId,
    designationId,
    true,
  );

  revalidatePath("/setup");
}
