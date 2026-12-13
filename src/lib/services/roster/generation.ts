import { DaySource,DayStatus, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { generateRoster } from "@/lib/scheduler/engine";
import {
  loadSchedulerInput,
  loadSchedulerInputWithClient,
} from "./input";
import { assertWorkspace, getAvailabilityKind, getDayKey, getDayStatus, getMonthDateRange, validatePeriod } from "./shared";

// --------------------------------------------------



export async function generateAndSaveRoster(
  workspaceId: string,
  year: number,
  month: number,
) {
  assertWorkspace(workspaceId);
  validatePeriod(year, month);

  // 1. Check whether a roster already exists.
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

  if (existing) {
    throw new Error(
      existing.status === "PUBLISHED"
        ? "This roster is already published and cannot be regenerated."
        : "A roster already exists for this month. Use revalidation instead.",
    );
  }

  // 2. Load scheduling inputs.
  const input = await loadSchedulerInput(
    workspaceId,
    year,
    month,
  );

  // 3. Generate days, allocations and conflicts.
  const result = generateRoster(input);

  const availabilityKeys = new Set(
    input.availability.map((item) =>
      getDayKey(item.employeeId, item.date),
    ),
  );

  // 4. Save everything atomically.
  try {
    return await prisma.$transaction(
      async (tx) => {
        // Double-check for concurrent roster creation.
        const current = await tx.roster.findFirst({
          where: {
            workspaceId,
            year,
            month,
          },
          select: {
            id: true,
          },
        });

        if (current) {
          throw new Error(
            "A roster was created for this month by another request. Refresh and try again.",
          );
        }

        const now = new Date();

        // 5. Create roster, days and conflicts.
        const roster = await tx.roster.create({
          data: {
            workspaceId,
            year,
            month,
            status: "DRAFT",
            generatedAt: now,

            days: {
              create: result.days.map((day) => {
                const key = getDayKey(
                  day.employeeId,
                  day.date,
                );

                const hasAvailability =
                  availabilityKeys.has(key);

                return {
                  workspaceId,
                  employeeId: day.employeeId,
                  date: day.date,
                  status: day.status,
                  source: hasAvailability
                    ? DaySource.AVAILABILITY
                    : DaySource.GENERATED,
                  isManualOverride: false,
                };
              }),
            },

            conflicts: {
              create: result.conflicts.map((item) => ({
                workspaceId,
                date: item.date,
                brandProcessId:
                  item.brandProcessId || null,
                brandName: item.brandName,
                processName: item.processName,
                severity: item.severity,
                message: item.message,
                requiredStaff: item.requiredStaff,
                availableStaff: item.availableStaff,
                backupSuggestion: item.backupSuggestion,
              })),
            },
          },
          select: {
            id: true,
          },
        });

        // 6. Fetch created roster days to obtain their IDs.
        const createdDays = await tx.rosterDay.findMany({
          where: {
            workspaceId,
            rosterId: roster.id,
          },
          select: {
            id: true,
            employeeId: true,
            date: true,
          },
        });

        const rosterDayIds = new Map(
          createdDays.map((day) => [
            getDayKey(day.employeeId, day.date),
            day.id,
          ]),
        );

        // 7. Prepare automatic allocations.
        const allocationData = result.allocations.map(
          (allocation) => {
            const key = getDayKey(
              allocation.employeeId,
              allocation.date,
            );

            const rosterDayId = rosterDayIds.get(key);

            if (!rosterDayId) {
              throw new Error(
                `Roster day not found for employee ${allocation.employeeId} on ${allocation.date}.`,
              );
            }

            return {
              workspaceId,
              rosterDayId,
              brandProcessId:
                allocation.brandProcessId,
              source: "GENERATED" as const,
              isTemporary: false,
            };
          },
        );

        // 8. Save allocations.
        if (allocationData.length > 0) {
          await tx.rosterAllocation.createMany({
            data: allocationData,
          });
        }

        // 9. Return the complete generated roster.
        return tx.roster.findFirstOrThrow({
          where: {
            id: roster.id,
            workspaceId,
          },
          include: {
            days: {
              include: {
                allocations: true,
              },
            },
            conflicts: true,
            _count: {
              select: {
                days: true,
                conflicts: true,
              },
            },
          },
        });
      },
      {
        isolationLevel:
          Prisma.TransactionIsolationLevel.Serializable,
      },
    );
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError
    ) {
      if (error.code === "P2002") {
        throw new Error(
          "A roster already exists for this workspace and month.",
        );
      }

      if (error.code === "P2034") {
        throw new Error(
          "Another operation modified the roster simultaneously. Please refresh and try again.",
        );
      }
    }

    throw error;
  }
}

// --------------------------------------------------
// REVALIDATE AN EXISTING DRAFT ROSTER
// --------------------------------------------------


/**
 * Revalidates an existing draft roster using an existing transaction.
 *
 * Returns null when no roster exists. It deliberately does not generate
 * a new roster, because callers may be approving leave requests and
 * must not create a roster unexpectedly inside that workflow.
 */
export async function revalidateDraftRosterWithClient(
  tx: Prisma.TransactionClient,
  workspaceId: string,
  year: number,
  month: number,
) {
  assertWorkspace(workspaceId);
  validatePeriod(year, month);

  // 1. Load the existing roster inside the transaction.
  const roster = await tx.roster.findFirst({
    where: {
      workspaceId,
      year,
      month,
    },
    include: {
      days: {
        include: {
          allocations: {
            select: {
              source: true,
              brandProcessId: true,
            },
          },
        },
      },
      conflicts: true,
    },
  });

  // Do not generate a roster inside this helper.
  if (!roster) {
    return null;
  }

  if (roster.status !== "DRAFT") {
    throw new Error(
      "Only draft rosters can be revalidated. Published rosters require an explicit revision workflow.",
    );
  }

  // 2. Load scheduling inputs using the SAME transaction.
  // This includes availability records inserted earlier in the transaction.
  const input = await loadSchedulerInputWithClient(
    tx,
    workspaceId,
    year,
    month,
  );

  // 3. Identify days that must be preserved.
  const preservedDays = new Map(
    roster.days
      .filter((day) => {
        const hasManualAllocation = day.allocations.some(
          (allocation) => allocation.source !== "GENERATED",
        );

        return (
          day.isManualOverride ||
          day.source === DaySource.MANUAL ||
          day.isLocked ||
          hasManualAllocation
        );
      })
      .map((day) => [
        getDayKey(day.employeeId, day.date),
        day,
      ]),
  );

  // 4. Prepare scheduler overrides.
  const overrides: Record<string, DayStatus> = {};

  for (const [key, day] of preservedDays) {
    overrides[key] = day.status;
  }

  // Availability takes precedence over ordinary manual overrides.
  // It must not silently override locked days or manually allocated days.
  for (const item of input.availability) {
    const key = getDayKey(item.employeeId, item.date);
    const preservedDay = preservedDays.get(key);

    if (preservedDay?.isLocked) {
      throw new Error(
        `Availability on ${item.date} conflicts with a locked roster day. Unlock or revise the roster before approving this availability change.`,
      );
    }

    const hasManualAllocation =
      preservedDay?.allocations.some(
        (allocation) => allocation.source !== "GENERATED",
      ) ?? false;

    if (preservedDay && hasManualAllocation) {
      throw new Error(
        "An availability change conflicts with a manually maintained allocation. Remove or reassign that allocation before revalidating.",
      );
    }

    overrides[key] = getDayStatus(item.kind);
  }

  // 5. Generate updated days, allocations and conflicts.
  const result = generateRoster({
    ...input,
    dayOverrides: overrides,
  });

  // 6. Merge generated days with preserved days.
  const desiredDays = new Map<
    string,
    {
      employeeId: string;
      date: string;
      status: DayStatus;
    }
  >();

  for (const day of result.days) {
    desiredDays.set(
      getDayKey(day.employeeId, day.date),
      day,
    );
  }

  // Preserve manually maintained days even if an employee
  // is no longer part of the active scheduler input.
  for (const [key, day] of preservedDays) {
    if (!desiredDays.has(key)) {
      desiredDays.set(key, {
        employeeId: day.employeeId,
        date: day.date,
        status: day.status,
      });
    }
  }

  const availabilityKeys = new Set(
    input.availability.map((item) =>
      getDayKey(item.employeeId, item.date),
    ),
  );

  // 7. Preserve previous conflict resolutions.
  const previousConflicts = new Map(
    roster.conflicts.map((item) => [
      [
        item.date,
        item.brandProcessId ?? "",
        item.severity,
        item.message,
      ].join("|"),
      item,
    ]),
  );

  // 8. Recheck roster version inside the transaction.
  const currentRoster = await tx.roster.findFirst({
    where: {
      id: roster.id,
      workspaceId,
    },
    select: {
      id: true,
      status: true,
      updatedAt: true,
    },
  });

  if (!currentRoster) {
    throw new Error("Roster no longer exists.");
  }

  if (currentRoster.status !== "DRAFT") {
    throw new Error("Published rosters cannot be revalidated.");
  }

  if (
    currentRoster.updatedAt.getTime() !==
    roster.updatedAt.getTime()
  ) {
    throw new Error(
      "The roster changed during revalidation. Refresh and try again.",
    );
  }

  const existingDays = await tx.rosterDay.findMany({
    where: {
      workspaceId,
      rosterId: roster.id,
    },
    include: {
      allocations: {
        select: {
          id: true,
          source: true,
          brandProcessId: true,
        },
      },
    },
  });

  const desiredKeys = new Set(desiredDays.keys());

  const currentDaysByKey = new Map(
    existingDays.map((day) => [
      getDayKey(day.employeeId, day.date),
      day,
    ]),
  );

  // 9. Delete obsolete generated days only.
  for (const existingDay of existingDays) {
    const key = getDayKey(
      existingDay.employeeId,
      existingDay.date,
    );

    if (desiredKeys.has(key)) {
      continue;
    }

    const hasManualAllocation =
      existingDay.allocations.some(
        (allocation) => allocation.source !== "GENERATED",
      );

    const mustPreserve =
      existingDay.isManualOverride ||
      existingDay.source === DaySource.MANUAL ||
      existingDay.isLocked ||
      hasManualAllocation;

    if (mustPreserve) {
      continue;
    }

    await tx.rosterAllocation.deleteMany({
      where: {
        workspaceId,
        rosterDayId: existingDay.id,
        source: "GENERATED",
      },
    });

    const deleted = await tx.rosterDay.deleteMany({
      where: {
        id: existingDay.id,
        workspaceId,
        rosterId: roster.id,
        isLocked: false,
      },
    });

    if (deleted.count !== 1) {
      throw new Error(
        "A roster day changed during revalidation. Refresh and try again.",
      );
    }
  }

  // 10. Create or update desired roster days.
  for (const [key, day] of desiredDays) {
    const existingDay = currentDaysByKey.get(key);

    // Never modify a locked day.
    if (existingDay?.isLocked) {
      continue;
    }

    const availabilityOverridesDay =
      availabilityKeys.has(key);

    const manualOverride =
      !availabilityOverridesDay &&
      Boolean(
        existingDay?.isManualOverride ||
        existingDay?.source === DaySource.MANUAL,
      );

    const source = availabilityOverridesDay
      ? DaySource.AVAILABILITY
      : manualOverride
        ? DaySource.MANUAL
        : DaySource.GENERATED;

    if (existingDay) {
      const updatedDay = await tx.rosterDay.updateMany({
        where: {
          id: existingDay.id,
          workspaceId,
          rosterId: roster.id,
          isLocked: false,
        },
        data: {
          status: day.status,
          source,
          isManualOverride: manualOverride,
        },
      });

      if (updatedDay.count !== 1) {
        throw new Error(
          "Roster day changed during revalidation. Refresh and try again.",
        );
      }
    } else {
      await tx.rosterDay.create({
        data: {
          workspaceId,
          rosterId: roster.id,
          employeeId: day.employeeId,
          date: day.date,
          status: day.status,
          source,
          isManualOverride: false,
        },
      });
    }
  }

  // 11. Reconcile generated allocations.
  // Fetch days again because some may have just been created.
  const rosterDays = await tx.rosterDay.findMany({
    where: {
      workspaceId,
      rosterId: roster.id,
    },
    select: {
      id: true,
      employeeId: true,
      date: true,
      isLocked: true,
      allocations: {
        select: {
          source: true,
          brandProcessId: true,
        },
      },
    },
  });

  const rosterDayByKey = new Map(
    rosterDays.map((day) => [
      getDayKey(day.employeeId, day.date),
      day,
    ]),
  );

  // Build the set of manually maintained allocations.
  const manualAllocationKeys = new Set<string>();

  for (const day of rosterDays) {
    for (const allocation of day.allocations) {
      if (allocation.source !== "GENERATED") {
        manualAllocationKeys.add(
          `${day.id}|${allocation.brandProcessId}`,
        );
      }
    }
  }

  // Remove old generated allocations from unlocked days.
  // Manual allocations and locked-day allocations remain untouched.
  for (const day of rosterDays) {
    if (day.isLocked) {
      continue;
    }

    await tx.rosterAllocation.deleteMany({
      where: {
        workspaceId,
        rosterDayId: day.id,
        source: "GENERATED",
      },
    });
  }

  // Convert scheduler allocation plans into database records.
  const allocationRecords = result.allocations.flatMap(
    (allocation) => {
      const key = getDayKey(
        allocation.employeeId,
        allocation.date,
      );

      const rosterDay = rosterDayByKey.get(key);

      if (!rosterDay || rosterDay.isLocked) {
        return [];
      }

      // Manual allocation takes precedence for the same process.
      if (
        manualAllocationKeys.has(
          `${rosterDay.id}|${allocation.brandProcessId}`,
        )
      ) {
        return [];
      }

      return [
        {
          workspaceId,
          rosterDayId: rosterDay.id,
          brandProcessId: allocation.brandProcessId,
          source: "GENERATED" as const,
          isTemporary: false,
        },
      ];
    },
  );

  if (allocationRecords.length > 0) {
    await tx.rosterAllocation.createMany({
      data: allocationRecords,
      skipDuplicates: true,
    });
  }

  // 12. Replace calculated conflicts while retaining
  // resolution information for conflicts that still exist.
  await tx.rosterConflict.deleteMany({
    where: {
      rosterId: roster.id,
      workspaceId,
    },
  });

  if (result.conflicts.length > 0) {
    await tx.rosterConflict.createMany({
      data: result.conflicts.map((item) => {
        const key = [
          item.date,
          item.brandProcessId || "",
          item.severity,
          item.message,
        ].join("|");

        const previous = previousConflicts.get(key);

        return {
          workspaceId,
          rosterId: roster.id,
          date: item.date,
          brandProcessId: item.brandProcessId || null,
          brandName: item.brandName,
          processName: item.processName,
          severity: item.severity,
          message: item.message,
          requiredStaff: item.requiredStaff,
          availableStaff: item.availableStaff,
          backupSuggestion: item.backupSuggestion,
          status: previous?.status ?? "OPEN",
          resolutionNote: previous?.resolutionNote ?? null,
          resolvedAt: previous?.resolvedAt ?? null,
        };
      }),
    });
  }

  // 13. Update parent roster version.
  const updated = await tx.roster.updateMany({
    where: {
      id: roster.id,
      workspaceId,
      status: "DRAFT",
      updatedAt: roster.updatedAt,
    },
    data: {
      generatedAt: new Date(),
      updatedAt: new Date(),
    },
  });

  if (updated.count !== 1) {
    throw new Error(
      "Roster changed during revalidation. Refresh and try again.",
    );
  }

  // 14. Return the updated roster with allocations.
  return tx.roster.findFirstOrThrow({
    where: {
      id: roster.id,
      workspaceId,
    },
    include: {
      days: {
        include: {
          allocations: true,
        },
      },
      conflicts: {
        orderBy: [
          { severity: "asc" },
          { date: "asc" },
        ],
      },
      _count: {
        select: {
          days: true,
          conflicts: true,
        },
      },
    },
  });
}

/**
 * Public entry point used by existing callers.
 *
 * Existing rosters are revalidated transactionally.
 * If no roster exists, a new roster is generated as before.
 */
export async function revalidateRosterFromCurrentState(
  workspaceId: string,
  year: number,
  month: number,
) {
  assertWorkspace(workspaceId);
  validatePeriod(year, month);

  const result = await prisma.$transaction(
    (tx) =>
      revalidateDraftRosterWithClient(
        tx,
        workspaceId,
        year,
        month,
      ),
    {
      isolationLevel:
        Prisma.TransactionIsolationLevel.Serializable,
    },
  );

  if (result) {
    return result;
  }

  return generateAndSaveRoster(workspaceId, year, month);
}

