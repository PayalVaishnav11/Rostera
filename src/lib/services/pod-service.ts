
import { Prisma } from "@prisma/client";

import { prisma } from "@/lib/db/prisma";

type CreatePodInput = {
  workspaceId: string;
  name: string;
};

function validateWorkspaceId(workspaceId: string) {
  if (!workspaceId?.trim()) {
    throw new Error("Workspace is required.");
  }
}

export async function createPod(input: CreatePodInput) {
  const workspaceId = input.workspaceId.trim();
  const name = input.name.trim().replace(/\s+/g, " ");

  validateWorkspaceId(workspaceId);

  if (!name || name.length > 80) {
    throw new Error("Pod name must contain 1–80 characters.");
  }

  try {
    return await prisma.$transaction(async (tx) => {
      const existingPod = await tx.pod.findFirst({
        where: {
          workspaceId,
          name: {
            equals: name,
            mode: "insensitive",
          },
        },
        select: {
          id: true,
        },
      });

      if (existingPod) {
        throw new Error(
          "A Pod with this name already exists in your workspace.",
        );
      }

      return tx.pod.create({
        data: {
          workspaceId,
          name,
        },
        select: {
          id: true,
          name: true,
          leadId: true,
          createdAt: true,
        },
      });
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      throw new Error(
        "A Pod with this name already exists in your workspace.",
      );
    }

    throw error;
  }
}
