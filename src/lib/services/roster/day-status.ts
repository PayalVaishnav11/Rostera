import { DaySource, DayStatus, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";
import { generateRoster } from "@/lib/scheduler/engine";
import { loadSchedulerInput } from "./input";
import { assertWorkspace, getAvailabilityKind, getDayKey, getMonthDateRange, isAvailabilityStatus, isValidDateOnly, validatePeriod } from "./shared";
import { validateDateInMonth } from "@/lib/actions/form-helpers";

// --------------------------------------------------


export async function setEmployeeDayStatus(
  workspaceId: string,
  year: number,
  month: number,
  employeeId: string,
  date: string,
  status: DayStatus,
  note?: string,
) {
  // Validate workspace, period, and date
  assertWorkspace(workspaceId);
  validatePeriod(year, month);
  validateDateInMonth(date, year, month);

  const availabilityNote =
    note?.trim() || "Manual change from roster";

  if (availabilityNote.length > 1000) {
    throw new Error("Availability note cannot exceed 1000 characters.");
  }

  const { startDate, endDate } = getMonthDateRange(year, month);

  if (!isValidDateOnly(date)) {
    throw new Error("Invalid roster date.");
  }

  if (date < startDate || date > endDate) {
    throw new Error("The selected date is outside this roster month.");
  }

  const validStatuses = Object.values(DayStatus) as DayStatus[];

  if (!validStatuses.includes(status)) {
    throw new Error("Invalid roster day status.");
  }

  // Load scheduler inputs before the transaction.
  // Replace this employee/date's availability with the requested status
  // so the scheduler calculates allocations for the intended state.
  const schedulerInput = await loadSchedulerInput(
    workspaceId,
    year,
    month,
  );

  const targetKey = getDayKey(employeeId, date);

  const updatedAvailability = schedulerInput.availability.filter(
    (item) =>
      !(item.employeeId === employeeId && item.date === date),
  );

  if (isAvailabilityStatus(status)) {
    updatedAvailability.push({
      employeeId,
      date,
      kind: getAvailabilityKind(status),
    });
  }

  const schedulerResult = generateRoster({
    ...schedulerInput,
    availability: updatedAvailability,
    dayOverrides: {
      ...schedulerInput.dayOverrides,
      [targetKey]: status,
    },
  });

  // Only allocations for this employee and date are relevant.
  const desiredAllocations = schedulerResult.allocations.filter(
    (allocation) =>
      allocation.employeeId === employeeId &&
      allocation.date === date,
  );

  return prisma.$transaction(
    async (tx) => {
      // 1. Verify employee belongs to this workspace.
      const employee = await tx.employee.findFirst({
        where: {
          id: employeeId,
          workspaceId,
        },
        select: {
          id: true,
          isActive: true,
        },
      });

      if (!employee || !employee.isActive) {
        throw new Error(
          "Active employee not found in this workspace.",
        );
      }

      // 2. Fetch the draft roster.
      const roster = await tx.roster.findFirst({
        where: {
          workspaceId,
          year,
          month,
        },
        select: {
          id: true,
          status: true,
          updatedAt: true,
        },
      });

      if (!roster) {
        throw new Error(
          "Generate a roster for this month first.",
        );
      }

      if (roster.status !== "DRAFT") {
        throw new Error("Only draft rosters can be edited.");
      }

      // 3. Check existing roster day.
      const existingDay = await tx.rosterDay.findFirst({
        where: {
          workspaceId,
          rosterId: roster.id,
          employeeId,
          date,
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

      if (existingDay?.isLocked) {
        throw new Error(
          "This roster day is locked and cannot be edited.",
        );
      }

      // 4. Approved leave is authoritative.
      const approvedLeave = await tx.leaveRequest.findFirst({
        where: {
          workspaceId,
          employeeId,
          status: "APPROVED",
          startDate: { lte: date },
          endDate: { gte: date },
        },
        select: {
          id: true,
        },
      });

      if (approvedLeave) {
        throw new Error(
          "This date belongs to an approved leave request. Manage it through the leave workflow.",
        );
      }

      // 5. Fetch existing availability.
      const existingAvailability = await tx.availability.findFirst({
        where: {
          workspaceId,
          employeeId,
          date,
        },
        select: {
          id: true,
          leaveRequestId: true,
        },
      });

      if (existingAvailability?.leaveRequestId) {
        throw new Error(
          "This availability is linked to a leave request and cannot be changed here.",
        );
      }

      // 6. Protect manually maintained allocations.
      const manualAllocations =
        existingDay?.allocations.filter(
          (allocation) => allocation.source !== "GENERATED",
        ) ?? [];

      if (
        manualAllocations.length > 0 &&
        status !== "WORKING"
      ) {
        throw new Error(
          "This employee has manually maintained allocations. Remove or reassign them before changing the day to a non-working status.",
        );
      }

      let source: DaySource;
      let isManualOverride: boolean;

      // 7. Update availability.
      if (isAvailabilityStatus(status)) {
        const kind = getAvailabilityKind(status);

        if (existingAvailability) {
          const availabilityUpdated = await tx.availability.updateMany({
            where: {
              id: existingAvailability.id,
              workspaceId,
              employeeId,
              leaveRequestId: null,
            },
            data: {
              kind,
              note: "Manual change from roster",
            },
          });

          if (availabilityUpdated.count !== 1) {
            throw new Error(
              "Availability changed. Refresh and try again.",
            );
          }
        } else {
          await tx.availability.create({
            data: {
              workspaceId,
              employeeId,
              date,
              kind,
              note: "Manual change from roster",
            },
          });
        }

        source = DaySource.AVAILABILITY;
        isManualOverride = false;
      } else {
        await tx.availability.deleteMany({
          where: {
            workspaceId,
            employeeId,
            date,
            leaveRequestId: null,
          },
        });

        source = DaySource.MANUAL;
        isManualOverride = true;
      }

      // 8. Create or update the roster day.
      let rosterDayId = existingDay?.id;

      if (existingDay) {
        const updated = await tx.rosterDay.updateMany({
          where: {
            id: existingDay.id,
            workspaceId,
            rosterId: roster.id,
            isLocked: false,
          },
          data: {
            status,
            source,
            isManualOverride,
          },
        });

        if (updated.count !== 1) {
          throw new Error(
            "Roster day changed or was locked. Refresh and try again.",
          );
        }
      } else {
        const created = await tx.rosterDay.create({
          data: {
            workspaceId,
            rosterId: roster.id,
            employeeId,
            date,
            status,
            source,
            isManualOverride,
          },
          select: {
            id: true,
          },
        });

        rosterDayId = created.id;
      }

      if (!rosterDayId) {
        throw new Error("Could not resolve the roster day.");
      }

      // 9. Synchronize generated allocations.
      // Never delete manually maintained allocations.
      await tx.rosterAllocation.deleteMany({
        where: {
          workspaceId,
          rosterDayId,
          source: "GENERATED",
        },
      });

      // Only WORKING days can receive generated allocations.
      if (status === "WORKING" && desiredAllocations.length > 0) {
        const manualBrandProcessIds = new Set(
          manualAllocations.map(
            (allocation) => allocation.brandProcessId,
          ),
        );

        const allocationRecords = desiredAllocations
          .filter(
            (allocation) =>
              !manualBrandProcessIds.has(
                allocation.brandProcessId,
              ),
          )
          .map((allocation) => ({
            workspaceId,
            rosterDayId,
            brandProcessId: allocation.brandProcessId,
            source: "GENERATED" as const,
            isTemporary: false,
          }));

        if (allocationRecords.length > 0) {
          await tx.rosterAllocation.createMany({
            data: allocationRecords,
            skipDuplicates: true,
          });
        }
      }

      // 10. Update parent roster version.
      const rosterUpdated = await tx.roster.updateMany({
        where: {
          id: roster.id,
          workspaceId,
          status: "DRAFT",
          updatedAt: roster.updatedAt,
        },
        data: {
          updatedAt: new Date(),
        },
      });

      if (rosterUpdated.count !== 1) {
        throw new Error(
          "Roster changed or was published. Refresh and try again.",
        );
      }

      return {
        rosterId: roster.id,
        employeeId,
        date,
        status,
        source,
        isManualOverride,
        allocationsCreated:
          status === "WORKING"
            ? desiredAllocations.filter(
              (allocation) =>
                !manualAllocations.some(
                  (manual) =>
                    manual.brandProcessId ===
                    allocation.brandProcessId,
                ),
            ).length
            : 0,
      };
    },
    {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    },
  );
}
