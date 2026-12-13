
"use server";

import { AppRole } from "@prisma/client";
import { revalidatePath } from "next/cache";

import { requireAppRole } from "@/lib/auth/access";

import {
  createProcess,
  updateProcess,
  archiveProcess,
  reactivateProcess,
  deleteUnusedProcess,
} from "@/lib/services/brand-service";

import { getFormString } from "@/lib/actions/form-helpers";

export async function createProcessAction(formData: FormData) {
  const user = await requireAppRole(AppRole.ADMIN);

  await createProcess({
    workspaceId: user.workspaceId,
    name: getFormString(formData, "name"),
    code: getFormString(formData, "code"),
  });

  revalidatePath("/setup");
}

export async function updateProcessAction(formData: FormData) {
  const user = await requireAppRole(AppRole.ADMIN);

  await updateProcess({
    workspaceId: user.workspaceId,
    processId: getFormString(formData, "processId"),
    name: getFormString(formData, "name"),
    code: getFormString(formData, "code"),
  });

  revalidatePath("/setup");
}

export async function archiveProcessAction(formData: FormData) {
  const user = await requireAppRole(AppRole.ADMIN);

  await archiveProcess(
    user.workspaceId,
    getFormString(formData, "processId"),
  );

  revalidatePath("/setup");
  revalidatePath("/roster");
}

export async function reactivateProcessAction(formData: FormData) {
  const user = await requireAppRole(AppRole.ADMIN);

  await reactivateProcess(
    user.workspaceId,
    getFormString(formData, "processId"),
  );

  revalidatePath("/setup");
  revalidatePath("/roster");
}

export async function deleteUnusedProcessAction(formData: FormData) {
  const user = await requireAppRole(AppRole.ADMIN);

  await deleteUnusedProcess(
    user.workspaceId,
    getFormString(formData, "processId"),
  );

  revalidatePath("/setup");
  revalidatePath("/roster");
}
