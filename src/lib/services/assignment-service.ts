
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";

type AssignmentInput = {
  workspaceId: string;
  employeeId: string;
  brandProcessId: string;
  isPrimary?: boolean;
  validFrom?: string | null;
  validTo?: string | null;
};

function requiredId(value: string, field: string) {
  const normalized = value?.trim();

  if (!normalized) {
    throw new Error(`${field} is required.`);
  }

  return normalized;
}

function parseDateOnly(value: string | null | undefined, field: string) {
  if (value == null || value === "") return null;

  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new Error(`${field} must use YYYY-MM-DD format.`);
  }

  const parsed = new Date(`${value}T00:00:00.000Z`);

  if (
    Number.isNaN(parsed.getTime()) ||
    parsed.toISOString().slice(0, 10) !== value
  ) {
    throw new Error(`${field} is not a valid calendar date.`);
  }

  return value;
}

function isSerializationConflict(error: unknown) {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2034"
  );
}

export async function createAssignment(input: AssignmentInput) {
  const workspaceId = requiredId(input.workspaceId, "Workspace");
  const employeeId = requiredId(input.employeeId, "Employee");
  const brandProcessId = requiredId(
    input.brandProcessId,
    "Brand process",
  );

  const validFrom = parseDateOnly(input.validFrom, "Valid from");
  const validTo = parseDateOnly(input.validTo, "Valid to");

  if (validFrom && validTo && validFrom > validTo) {
    throw new Error("Valid-to date cannot be before valid-from date.");
  }

  if (
    input.isPrimary !== undefined &&
    typeof input.isPrimary !== "boolean"
  ) {
    throw new Error("isPrimary must be a boolean.");
  }

  const isPrimary = input.isPrimary ?? true;

  // Retry serialization conflicts caused by concurrent requests.
  const maxAttempts = 3;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await prisma.$transaction(
        async (tx) => {
          const employee = await tx.employee.findFirst({
            where: {
              id: employeeId,
              workspaceId,
            },
            select: {
              id: true,
            },
          });

          if (!employee) {
            throw new Error(
              "Employee was not found in this workspace.",
            );
          }

          const brandProcess = await tx.brandProcess.findFirst({
            where: {
              id: brandProcessId,
              workspaceId,
            },
            select: {
              id: true,
              isActive: true,
              brand: {
                select: { isActive: true },
              },
              process: {
                select: { isActive: true },
              },
            },
          });

          if (!brandProcess) {
            throw new Error(
              "Brand process was not found in this workspace.",
            );
          }

          if (
            !brandProcess.isActive ||
            !brandProcess.brand.isActive ||
            !brandProcess.process.isActive
          ) {
            throw new Error(
              "Cannot assign an inactive brand or process.",
            );
          }

          // Find assignments whose validity periods overlap.
          // A null validFrom means no lower date boundary.
          // A null validTo means no upper date boundary.
          const overlapConditions: Prisma.AssignmentWhereInput[] = [];

          if (validFrom) {
            overlapConditions.push({
              OR: [
                { validTo: null },
                { validTo: { gte: validFrom } },
              ],
            });
          }

          if (validTo) {
            overlapConditions.push({
              OR: [
                { validFrom: null },
                { validFrom: { lte: validTo } },
              ],
            });
          }

          const overlappingAssignment =
            await tx.assignment.findFirst({
              where: {
                workspaceId,
                employeeId,
                brandProcessId,
                AND: overlapConditions,
              },
              select: {
                id: true,
                validFrom: true,
                validTo: true,
              },
            });

          if (overlappingAssignment) {
            throw new Error(
              "An assignment already exists for this employee and process during an overlapping period.",
            );
          }

          return tx.assignment.create({
            data: {
              workspaceId,
              employeeId,
              brandProcessId,
              isPrimary,
              validFrom,
              validTo,
            },
          });
        },
        {
          isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
        },
      );
    } catch (error) {
      if (isSerializationConflict(error) && attempt < maxAttempts) {
        continue;
      }

      throw error;
    }
  }

  throw new Error(
    "Could not create assignment because of concurrent changes. Please retry.",
  );
}

export async function deleteAssignment(
  workspaceId: string,
  assignmentId: string,
) {
  const normalizedWorkspaceId = requiredId(
    workspaceId,
    "Workspace",
  );
  const normalizedAssignmentId = requiredId(
    assignmentId,
    "Assignment",
  );

  const result = await prisma.assignment.deleteMany({
    where: {
      id: normalizedAssignmentId,
      workspaceId: normalizedWorkspaceId,
    },
  });

  if (result.count !== 1) {
    throw new Error("Assignment not found in this workspace.");
  }

  return { success: true };
}
