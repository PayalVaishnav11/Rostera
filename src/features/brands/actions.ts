
"use server";

import { AppRole } from "@prisma/client";
import { revalidatePath } from "next/cache";

import { requireAppRole } from "@/lib/auth/access";

import {
  createBrand,
  saveBrandProcess,
  updateBrand,
  deleteUnusedBrand,
  archiveBrand,
  reactivateBrand,
} from "@/lib/services/brand-service";

import {
  getFormString,
  getInteger,
} from "@/lib/actions/form-helpers";

export async function createBrandAction(
  formData: FormData,
) {
  const user = await requireAppRole(AppRole.ADMIN);

  const name = getFormString(formData, "name");

  await createBrand({
    workspaceId: user.workspaceId,
    name,
  });

  revalidatePath("/setup");
}


export async function updateBrandAction(formData: FormData) {
  const user = await requireAppRole(AppRole.ADMIN);

  const brandId = getFormString(formData, "brandId");
  const name = getFormString(formData, "name");

  await updateBrand({
    workspaceId: user.workspaceId,
    brandId,
    name,
  });

  revalidatePath("/setup");
  revalidatePath("/roster");
}

export async function deleteBrandAction(formData: FormData) {
  const user = await requireAppRole(AppRole.ADMIN);

  const brandId = getFormString(formData, "brandId");

  await deleteUnusedBrand(user.workspaceId, brandId);

  revalidatePath("/setup");
  revalidatePath("/roster");
}

export async function archiveBrandAction(formData: FormData) {
  const user = await requireAppRole(AppRole.ADMIN);

  const brandId = getFormString(formData, "brandId");

  await archiveBrand(user.workspaceId, brandId);

  revalidatePath("/setup");
  revalidatePath("/roster");
}

export async function reactivateBrandAction(formData: FormData) {
  const user = await requireAppRole(AppRole.ADMIN);
  const brandId = getFormString(formData, "brandId");

  await reactivateBrand(user.workspaceId, brandId);

  revalidatePath("/setup");
  revalidatePath("/roster");
}