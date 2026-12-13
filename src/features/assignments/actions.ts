
"use server";

import { AppRole } from "@prisma/client";
import { revalidatePath } from "next/cache";

import { requireAppRole } from "@/lib/auth/access";

import {
  createAssignment,
  deleteAssignment,
} from "@/lib/services/assignment-service";

import {
  getFormString,
} from "@/lib/actions/form-helpers";

export async function createAssignmentAction(
  formData: FormData,
) {
  const user = await requireAppRole(AppRole.ADMIN);

  const employeeId = getFormString(
    formData,
    "employeeId",
  );

  const brandProcessId = getFormString(
    formData,
    "brandProcessId",
  );

  await createAssignment({
    workspaceId: user.workspaceId,
    employeeId,
    brandProcessId,
  });

  revalidatePath("/setup");
  revalidatePath("/roster");
}

export async function deleteAssignmentAction(
  formData: FormData,
) {
  const user = await requireAppRole(AppRole.ADMIN);

  const id = getFormString(formData, "id");

  await deleteAssignment(user.workspaceId, id);

  revalidatePath("/setup");
  revalidatePath("/roster");
}
