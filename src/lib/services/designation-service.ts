
import { Prisma } from "@prisma/client";

import { prisma } from "@/lib/db/prisma";

type CreateDesignationInput = {
  workspaceId: string;
  name: string;
};

type UpdateDesignationInput = {
  workspaceId: string;
  designationId: string;
  name: string;
};

function validateWorkspaceId(workspaceId: string) {
  if (!workspaceId?.trim()) {
    throw new Error("Workspace is required.");
  }
}

function normalizeName(name: string) {
  return name.trim().replace(/\s+/g, " ");
}

function validateName(name: string) {
  if (!name || name.length > 120) {
    throw new Error("Designation name must contain 1–120 characters.");
  }
}

function handleDuplicateError(error: unknown): never {
  if (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2002"
  ) {
    throw new Error("A designation with this name already exists.");
  }

  throw error;
}

async function ensureUniqueDesignationName(
  workspaceId: string,
  name: string,
  excludeId?: string,
) {
  const existing = await prisma.designation.findFirst({
    where: {
      workspaceId,
      name: {
        equals: name,
        mode: "insensitive",
      },
      ...(excludeId ? { id: { not: excludeId } } : {}),
    },
    select: { id: true },
  });

  if (existing) {
    throw new Error("A designation with this name already exists.");
  }
}

export async function createDesignation(
  input: CreateDesignationInput,
) {
  const workspaceId = input.workspaceId.trim();
  const name = normalizeName(input.name);

  validateWorkspaceId(workspaceId);
  validateName(name);

  await ensureUniqueDesignationName(workspaceId, name);

  try {
    return await prisma.designation.create({
      data: {
        workspaceId,
        name,
      },
    });
  } catch (error) {
    handleDuplicateError(error);
  }
}

export async function updateDesignation(
  input: UpdateDesignationInput,
) {
  const workspaceId = input.workspaceId.trim();
  const designationId = input.designationId.trim();
  const name = normalizeName(input.name);

  validateWorkspaceId(workspaceId);
  validateName(name);

  if (!designationId) {
    throw new Error("Designation is required.");
  }

  const existing = await prisma.designation.findFirst({
    where: {
      id: designationId,
      workspaceId,
    },
    select: { id: true },
  });

  if (!existing) {
    throw new Error("Designation not found.");
  }

  await ensureUniqueDesignationName(
    workspaceId,
    name,
    designationId,
  );

  try {
    return await prisma.designation.update({
      where: {
        id_workspaceId: {
          id: designationId,
          workspaceId,
        },
      },
      data: { name },
    });
  } catch (error) {
    handleDuplicateError(error);
  }
}

export async function setDesignationActive(
  workspaceId: string,
  designationId: string,
  isActive: boolean,
) {
  validateWorkspaceId(workspaceId);

  const normalizedWorkspaceId = workspaceId.trim();
  const normalizedDesignationId = designationId.trim();

  if (!normalizedDesignationId) {
    throw new Error("Designation is required.");
  }

  const result = await prisma.designation.updateMany({
    where: {
      id: normalizedDesignationId,
      workspaceId: normalizedWorkspaceId,
    },
    data: { isActive },
  });

  if (result.count === 0) {
    throw new Error("Designation not found.");
  }

  return { success: true };
}
