import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { revalidateRosterFromCurrentState } from "./generation";
import { assertWorkspace, validatePeriod } from "./shared";

// --------------------------------------------------

export async function publishRoster(
  workspaceId: string,
  year: number,
  month: number,
) {
  assertWorkspace(workspaceId);
  validatePeriod(year, month);

  const existing = await prisma.roster.findFirst({
    where: {
      workspaceId,
      year,
      month,
    },
    select: {
      id: true,
      status: true,
    },
  });

  if (!existing) {
    throw new Error("Roster not found for this month.");
  }

  if (existing.status === "PUBLISHED") {
    throw new Error("This roster is already published.");
  }

  // Refresh the draft before publication so hard conflicts
  // are calculated from current scheduling inputs.
  await revalidateRosterFromCurrentState(
    workspaceId,
    year,
    month,
  );
  const refreshedRoster = await prisma.roster.findFirst({
    where: {
      workspaceId,
      year,
      month,
    },
    select: {
      id: true,
      updatedAt: true,
      status: true,
    },
  });

  if (!refreshedRoster) {
    throw new Error("Roster not found for this month.");
  }

  if (refreshedRoster.status !== "DRAFT") {
    throw new Error("Roster status changed. Refresh and try again.");
  }

  return prisma.$transaction(
    async (tx) => {
      const roster = await tx.roster.findFirst({
        where: {
          workspaceId,
          year,
          month,
        },
        include: {
          conflicts: true,
        },
      });

      if (!roster) {
        throw new Error("Roster not found for this month.");
      }

      if (roster.status === "PUBLISHED") {
        throw new Error("This roster is already published.");
      }

      // Only unresolved hard conflicts prevent publication.
      const hardConflicts = roster.conflicts.filter(
        (item) =>
          item.severity === "HARD" &&
          item.status === "OPEN",
      );

      if (hardConflicts.length > 0) {
        throw new Error(
          `Cannot publish this roster. Resolve or waive its ${hardConflicts.length} open hard conflict(s) first.`,
        );
      }

      const updated = await tx.roster.updateMany({
        where: {
          id: refreshedRoster.id,
          workspaceId,
          status: "DRAFT",
          updatedAt: refreshedRoster.updatedAt,
        },
        data: {
          status: "PUBLISHED",
          publishedAt: new Date(),
        },
      });

      if (updated.count !== 1) {
        throw new Error(
          "Roster status changed. Refresh and try again.",
        );
      }

      return tx.roster.findFirstOrThrow({
        where: {
          id: roster.id,
          workspaceId,
        },
        include: {
          days: true,
          conflicts: true,
        },
      });
    },
    {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    },
  );
}
