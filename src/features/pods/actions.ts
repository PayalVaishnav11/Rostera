
"use server";

import { AppRole } from "@prisma/client";
import { revalidatePath } from "next/cache";

import { requireAppRole } from "@/lib/auth/access";
import { createPod } from "@/lib/services/pod-service";
import { getFormString } from "@/lib/actions/form-helpers";

export async function createPodAction(formData: FormData) {
  const user = await requireAppRole(AppRole.ADMIN);

  const name = getFormString(formData, "name");

  const pod = await createPod({
    workspaceId: user.workspaceId,
    name,
  });

  revalidatePath("/setup");
  revalidatePath("/roster");
  revalidatePath("/");

  return {
    success: true,
    pod,
  };
}
