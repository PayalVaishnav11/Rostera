
import {
  DaySource,
  DayStatus,
  Prisma,
} from "@prisma/client";

import { prisma } from "@/lib/db/prisma";
import { generateRoster } from "@/lib/scheduler/engine";

import {
  loadSchedulerInputWithClient,
} from "./input";

import {
  assertWorkspace,
  getDayKey,
  getDayStatus,
  getMonthDateRange,
  validatePeriod,
} from "./shared";

// --------------------------------------------------
// TRANSACTION CONFIGURATION
// --------------------------------------------------

const ROSTER_TRANSACTION_OPTIONS = {
  isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
  maxWait: 10_000,
  timeout: 30_000,
} as const;

// --------------------------------------------------
// INTERNAL HELPERS
// --------------------------------------------------

function isAssignmentActiveOnDate(
  assignment: {
    validFrom: string | null;
    validTo: string | null;
  },
  date: string,
): boolean {
  return (
    (assignment.validFrom === null ||
      assignment.validFrom <= date) &&
    (assignment.validTo === null ||
      assignment.validTo >= date)
  );
}

/**
 * Validate scheduler output before persisting it.
 *
 * This is a defensive persistence check. The scheduler remains
 * responsible for making the actual staffing decisions.
 */
function validateGeneratedResult(
  input: Awaited<
    ReturnType<typeof loadSchedulerInputWithClient>
  >,
  result: ReturnType<typeof generateRoster>,
  year: number,
  month: number,
): void {
  const { startDate, endDate } = getMonthDateRange(year, month);

  const employeeIds = new Set(
    input.employees.map((employee) => employee.id),
  );

  const brandProcesses = new Map(
    input.brandProcesses.map((bp) => [bp.id, bp]),
  );

  const dayStatuses = new Map(
    result.days.map((day) => [
      getDayKey(day.employeeId, day.date),
      day.status,
    ]),
  );

  const seenDayKeys = new Set<string>();

  for (const day of result.days) {
    if (!employeeIds.has(day.employeeId)) {
      throw new Error(
        `Scheduler returned a roster day for an unknown or inactive employee: ${day.employeeId}.`,
      );
    }

    if (day.date < startDate || day.date > endDate) {
      throw new Error(
        `Scheduler returned a roster day outside the selected month: ${day.date}.`,
      );
    }

    const key = getDayKey(day.employeeId, day.date);

    if (seenDayKeys.has(key)) {
      throw new Error(
        `Scheduler returned duplicate roster days for employee ${day.employeeId} on ${day.date}.`,
      );
    }

    seenDayKeys.add(key);
  }

  const seenAllocationKeys = new Set<string>();

  for (const allocation of result.allocations) {
    const { employeeId, date, brandProcessId } = allocation;

    if (!employeeIds.has(employeeId)) {
      throw new Error(
        `Scheduler returned an allocation for an unknown or inactive employee: ${employeeId}.`,
      );
    }

    if (date < startDate || date > endDate) {
      throw new Error(
        `Scheduler returned an allocation outside the selected month: ${date}.`,
      );
    }

    const bp = brandProcesses.get(brandProcessId);

    if (!bp) {
      throw new Error(
        `Scheduler returned an allocation for an inactive or unknown brand-process: ${brandProcessId}.`,
      );
    }

    const dayKey = getDayKey(employeeId, date);
    const dayStatus = dayStatuses.get(dayKey);

    if (dayStatus !== "WORKING") {
      throw new Error(
        `Invalid allocation: employee ${employeeId} is not working on ${date}.`,
      );
    }

    const hasActiveAssignment = bp.assignmentPeriods
      ? bp.assignmentPeriods.some(
          (assignment) =>
            assignment.employeeId === employeeId &&
            isAssignmentActiveOnDate(assignment, date),
        )
      : bp.assigneeIds.includes(employeeId);

    if (!hasActiveAssignment) {
      throw new Error(
        `Invalid allocation: employee ${employeeId} has no active assignment for ${bp.brandName} / ${bp.processName} on ${date}.`,
      );
    }

    const allocationKey = [
      employeeId,
      date,
      brandProcessId,
    ].join("|");

    if (seenAllocationKeys.has(allocationKey)) {
      throw new Error(
        `Scheduler returned a duplicate allocation for employee ${employeeId} on ${date}.`,
      );
    }

    seenAllocationKeys.add(allocationKey);
  }
}

function buildAvailabilityKeys(
  input: Awaited<
    ReturnType<typeof loadSchedulerInputWithClient>
  >,
): Set<string> {
  return new Set(
    input.availability.map((item) =>
      getDayKey(item.employeeId, item.date),
    ),
  );
}

function getPreservedDays(
  days: Array<{
    employeeId: string;
    date: string;
    status: DayStatus;
    source: DaySource;
    isLocked: boolean;
    isManualOverride: boolean;
    allocations: Array<{
      source: string;
      brandProcessId: string;
    }>;
  }>,
) {
  return new Map(
    days
      .filter((day) => {
        const hasManualAllocation = day.allocations.some(
          (allocation) => allocation.source !== "GENERATED",
        );

        return (
          day.isLocked ||
          day.isManualOverride ||
          day.source === DaySource.MANUAL ||
          hasManualAllocation
        );
      })
      .map((day) => [
        getDayKey(day.employeeId, day.date),
        day,
      ]),
  );
}

function getConflictKey(item: {
  date: string;
  brandProcessId: string | null;
  severity: string;
  message: string;
}) {
  return [
    item.date,
    item.brandProcessId ?? "",
    item.severity,
    item.message,
  ].join("|");
}

function isPrismaError(
  error: unknown,
  code: string,
): error is Prisma.PrismaClientKnownRequestError {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === code
  );
}

// --------------------------------------------------
// CREATE A NEW MONTHLY ROSTER
// --------------------------------------------------

/**
 * Generates and saves a new monthly roster.
 *
 * Important:
 * - Scheduler input is loaded inside the transaction.
 * - Generation uses that transaction's consistent database view.
 * - Roster, days, allocations and conflicts are saved atomically.
 * - Existing rosters are never silently overwritten.
 * - Published rosters cannot be regenerated.
 */
export async function generateAndSaveRoster(
  workspaceId: string,
  year: number,
  month: number,
) {
  assertWorkspace(workspaceId);
  validatePeriod(year, month);

  try {
    return await prisma.$transaction(
      async (tx) => {
        // 1. Check whether a roster already exists.
        const existing = await tx.roster.findFirst({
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

        // 2. Load all scheduler input inside this transaction.
        const input = await loadSchedulerInputWithClient(
          tx,
          workspaceId,
          year,
          month,
        );

        // 3. Generate the monthly schedule.
        const result = generateRoster(input);

        // 4. Validate the scheduler output before writing.
        validateGeneratedResult(
          input,
          result,
          year,
          month,
        );

        const availabilityKeys = buildAvailabilityKeys(input);
        const now = new Date();

        // 5. Create the parent roster.
        const roster = await tx.roster.create({
          data: {
            workspaceId,
            year,
            month,
            status: "DRAFT",
            generatedAt: now,
          },
          select: {
            id: true,
            workspaceId: true,
          },
        });

        // 6. Create roster days.
        if (result.days.length > 0) {
          await tx.rosterDay.createMany({
            data: result.days.map((day) => {
              const key = getDayKey(
                day.employeeId,
                day.date,
              );

              return {
                workspaceId: roster.workspaceId,
                rosterId: roster.id,
                employeeId: day.employeeId,
                date: day.date,
                status: day.status,
                source: availabilityKeys.has(key)
                  ? DaySource.AVAILABILITY
                  : DaySource.GENERATED,
                isManualOverride: false,
              };
            }),
          });
        }

        // 7. Create conflicts.
        if (result.conflicts.length > 0) {
          await tx.rosterConflict.createMany({
            data: result.conflicts.map((item) => ({
              workspaceId: roster.workspaceId,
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
            })),
          });
        }

        // 8. Fetch created roster-day IDs.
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

        // 9. Prepare generated allocations.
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
              workspaceId: roster.workspaceId,
              rosterDayId,
              brandProcessId: allocation.brandProcessId,
              source: "GENERATED" as const,
              isTemporary: false,
            };
          },
        );

        // 10. Save allocations.
        if (allocationData.length > 0) {
          await tx.rosterAllocation.createMany({
            data: allocationData,
          });
        }

        // 11. Return the complete roster.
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
      ROSTER_TRANSACTION_OPTIONS,
    );
  } catch (error) {
    if (isPrismaError(error, "P2002")) {
      throw new Error(
        "A roster already exists for this workspace and month. Refresh and try again.",
      );
    }

    if (isPrismaError(error, "P2034")) {
      throw new Error(
        "Another operation modified scheduling data simultaneously. Refresh and try again.",
      );
    }

    throw error;
  }
}

// --------------------------------------------------
// REVALIDATE AN EXISTING DRAFT ROSTER
// --------------------------------------------------

/**
 * Revalidates an existing draft roster using an existing
 * Prisma transaction.
 *
 * Returns null when no roster exists.
 *
 * This helper deliberately does not create a new roster.
 */
export async function revalidateDraftRosterWithClient(
  tx: Prisma.TransactionClient,
  workspaceId: string,
  year: number,
  month: number,
) {
  assertWorkspace(workspaceId);
  validatePeriod(year, month);

  // 1. Load the existing roster.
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
              id: true,
              source: true,
              brandProcessId: true,
            },
          },
        },
      },
      conflicts: true,
    },
  });

  if (!roster) {
    return null;
  }

  if (roster.status !== "DRAFT") {
    throw new Error(
      "Only draft rosters can be revalidated. Published rosters require an explicit revision workflow.",
    );
  }

  // 2. Load fresh scheduling input using the same transaction.
  const input = await loadSchedulerInputWithClient(
    tx,
    workspaceId,
    year,
    month,
  );

  // 3. Identify manually maintained days.
  const preservedDays = getPreservedDays(roster.days);

  // 4. Prepare scheduler day overrides.
  const overrides: Record<string, DayStatus> = {};

  for (const [key, day] of preservedDays) {
    overrides[key] = day.status;
  }

  // Availability changes take precedence over ordinary manual
  // overrides, but cannot silently invalidate locked or manually
  // allocated days.
  for (const item of input.availability) {
    const key = getDayKey(
      item.employeeId,
      item.date,
    );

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
        `Availability on ${item.date} conflicts with a manually maintained allocation. Remove or reassign that allocation before revalidating.`,
      );
    }

    overrides[key] = getDayStatus(item.kind);
  }

  // 5. Generate the updated schedule.
  const result = generateRoster({
    ...input,
    dayOverrides: overrides,
  });

  validateGeneratedResult(
    input,
    result,
    year,
    month,
  );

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

  // Preserve manually maintained days even if their employee
  // is no longer in the active scheduler input.
  for (const [key, day] of preservedDays) {
    if (!desiredDays.has(key)) {
      desiredDays.set(key, {
        employeeId: day.employeeId,
        date: day.date,
        status: day.status,
      });
    }
  }

  const availabilityKeys = buildAvailabilityKeys(input);

  // 7. Keep previous conflict resolution information.
  const previousConflicts = new Map(
    roster.conflicts.map((item) => [
      getConflictKey(item),
      item,
    ]),
  );

  // 8. Check roster version before modifying existing data.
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
    throw new Error(
      "Published rosters cannot be revalidated.",
    );
  }

  if (
    currentRoster.updatedAt.getTime() !==
    roster.updatedAt.getTime()
  ) {
    throw new Error(
      "The roster changed during revalidation. Refresh and try again.",
    );
  }

  // 9. Load existing days and their allocations.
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

  const currentDaysByKey = new Map(
    existingDays.map((day) => [
      getDayKey(day.employeeId, day.date),
      day,
    ]),
  );

  const desiredKeys = new Set(desiredDays.keys());

  // 10. Identify obsolete generated days.
  const obsoleteDayIds: string[] = [];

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
      existingDay.isLocked ||
      existingDay.isManualOverride ||
      existingDay.source === DaySource.MANUAL ||
      hasManualAllocation;

    if (!mustPreserve) {
      obsoleteDayIds.push(existingDay.id);
    }
  }

  // Delete generated allocations before deleting their days.
  if (obsoleteDayIds.length > 0) {
    await tx.rosterAllocation.deleteMany({
      where: {
        workspaceId,
        rosterDayId: {
          in: obsoleteDayIds,
        },
        source: "GENERATED",
      },
    });

    const deletedDays = await tx.rosterDay.deleteMany({
      where: {
        id: {
          in: obsoleteDayIds,
        },
        workspaceId,
        rosterId: roster.id,
        isLocked: false,
      },
    });

    if (deletedDays.count !== obsoleteDayIds.length) {
      throw new Error(
        "Some roster days changed during revalidation. Refresh and try again.",
      );
    }
  }

  // 11. Prepare existing-day updates and missing-day inserts.
  const updateGroups = new Map<
    string,
    {
      ids: string[];
      status: DayStatus;
      source: DaySource;
      isManualOverride: boolean;
    }
  >();

  const newDays: Prisma.RosterDayCreateManyInput[] = [];

  for (const [key, day] of desiredDays) {
    const existingDay = currentDaysByKey.get(key);

    // Locked days are never changed.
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

    if (!existingDay) {
      newDays.push({
        workspaceId,
        rosterId: roster.id,
        employeeId: day.employeeId,
        date: day.date,
        status: day.status,
        source,
        isManualOverride: false,
      });

      continue;
    }

    const groupKey = [
      day.status,
      source,
      String(manualOverride),
    ].join("|");

    const group = updateGroups.get(groupKey);

    if (group) {
      group.ids.push(existingDay.id);
    } else {
      updateGroups.set(groupKey, {
        ids: [existingDay.id],
        status: day.status,
        source,
        isManualOverride: manualOverride,
      });
    }
  }

  // 12. Apply grouped updates.
  for (const group of updateGroups.values()) {
    const updated = await tx.rosterDay.updateMany({
      where: {
        id: {
          in: group.ids,
        },
        workspaceId,
        rosterId: roster.id,
        isLocked: false,
      },
      data: {
        status: group.status,
        source: group.source,
        isManualOverride: group.isManualOverride,
      },
    });

    if (updated.count !== group.ids.length) {
      throw new Error(
        "Some roster days changed during revalidation. Refresh and try again.",
      );
    }
  }

  // 13. Insert missing days.
  if (newDays.length > 0) {
    await tx.rosterDay.createMany({
      data: newDays,
      skipDuplicates: true,
    });
  }

  // 14. Reload days after inserts and updates.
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

  // 15. Record manually maintained allocation keys.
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

  // 16. Delete generated allocations from unlocked days.
  const unlockedDayIds = rosterDays
    .filter((day) => !day.isLocked)
    .map((day) => day.id);

  if (unlockedDayIds.length > 0) {
    await tx.rosterAllocation.deleteMany({
      where: {
        workspaceId,
        rosterDayId: {
          in: unlockedDayIds,
        },
        source: "GENERATED",
      },
    });
  }

  // 17. Recreate generated allocations.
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

      // Do not duplicate a manually maintained allocation
      // for the same employee-day and brand-process.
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

  // 18. Replace calculated conflicts while retaining resolutions
  // for conflicts that still match the previous conflict identity.
  await tx.rosterConflict.deleteMany({
    where: {
      rosterId: roster.id,
      workspaceId,
    },
  });

  if (result.conflicts.length > 0) {
    await tx.rosterConflict.createMany({
      data: result.conflicts.map((item) => {
        const key = getConflictKey({
          date: item.date,
          brandProcessId: item.brandProcessId || null,
          severity: item.severity,
          message: item.message,
        });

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

  // 19. Update the roster version.
  const now = new Date();

  const updated = await tx.roster.updateMany({
    where: {
      id: roster.id,
      workspaceId,
      status: "DRAFT",
      updatedAt: roster.updatedAt,
    },
    data: {
      generatedAt: now,
      updatedAt: now,
    },
  });

  if (updated.count !== 1) {
    throw new Error(
      "Roster changed during revalidation. Refresh and try again.",
    );
  }

  // 20. Return the updated roster.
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

// --------------------------------------------------
// PUBLIC REVALIDATION ENTRY POINT
// --------------------------------------------------

/**
 * Revalidates an existing draft roster.
 *
 * If no roster exists, creates a new roster.
 */
export async function revalidateRosterFromCurrentState(
  workspaceId: string,
  year: number,
  month: number,
) {
  assertWorkspace(workspaceId);
  validatePeriod(year, month);

  try {
    const result = await prisma.$transaction(
      (tx) =>
        revalidateDraftRosterWithClient(
          tx,
          workspaceId,
          year,
          month,
        ),
      ROSTER_TRANSACTION_OPTIONS,
    );

    if (result) {
      return result;
    }

    return generateAndSaveRoster(
      workspaceId,
      year,
      month,
    );
  } catch (error) {
    if (isPrismaError(error, "P2034")) {
      throw new Error(
        "Another operation modified scheduling data simultaneously. Refresh and try again.",
      );
    }

    if (isPrismaError(error, "P2002")) {
      throw new Error(
        "A roster or roster allocation was created simultaneously. Refresh and try again.",
      );
    }

    throw error;
  }
}
