
import { prisma } from "@/lib/db/prisma";
import type { Prisma } from "@prisma/client";
import type {
  SchedulerBrandProcess,
  SchedulerInput,
} from "@/lib/scheduler/engine";
import {
  assertWorkspace,
  getMonthDateRange,
  validatePeriod,
} from "./shared";

type SchedulerDbClient = Pick<
  Prisma.TransactionClient,
  "employee" | "brandProcess" | "publicHoliday" | "availability"
>;

/**
 * Loads scheduler input using the supplied database client.
 *
 * Use this inside an existing Prisma transaction when scheduler input
 * must include writes made earlier in that same transaction.
 */
export async function loadSchedulerInputWithClient(
  db: SchedulerDbClient,
  workspaceId: string,
  year: number,
  month: number,
): Promise<SchedulerInput> {
  assertWorkspace(workspaceId);
  validatePeriod(year, month);

  const { startDate, endDate } = getMonthDateRange(year, month);

  const [employees, brandProcesses, holidays, availability] =
    await Promise.all([
      db.employee.findMany({
        where: {
          workspaceId,
          isActive: true,
        },
        orderBy: {
          name: "asc",
        },
        select: {
          id: true,
          name: true,
          weeklyOffDays: true,
          weeklyOffPolicy: true,
          podId: true,
        },
      }),

      db.brandProcess.findMany({
        where: {
          workspaceId,
          isActive: true,
          brand: {
            isActive: true,
          },
          process: {
            isActive: true,
          },
        },
        include: {
          brand: true,
          process: true,
          assignments: {
            select: {
              employeeId: true,
              validFrom: true,
              validTo: true,
            },
          },
          eligibilities: {
            where: {
              isTrained: true,
              isAuthorized: true,
            },
            select: {
              employeeId: true,
            },
          },
        },
      }),

      db.publicHoliday.findMany({
        where: {
          workspaceId,
          date: {
            gte: startDate,
            lte: endDate,
          },
        },
        select: {
          date: true,
        },
      }),

      db.availability.findMany({
        where: {
          workspaceId,
          date: {
            gte: startDate,
            lte: endDate,
          },
        },
        select: {
          employeeId: true,
          date: true,
          kind: true,
        },
      }),
    ]);

  const mappedBrandProcesses: SchedulerBrandProcess[] =
    brandProcesses.map((bp) => ({
      id: bp.id,
      brandId: bp.brandId,
      brandName: bp.brand.name,
      processId: bp.processId,
      processName: bp.process.name,
      calendarType: bp.calendarType,
      minStaff: bp.minStaff,

      assigneeIds: bp.assignments.map(
        (assignment) => assignment.employeeId,
      ),

      assignmentPeriods: bp.assignments.map((assignment) => ({
        employeeId: assignment.employeeId,
        validFrom: assignment.validFrom,
        validTo: assignment.validTo,
      })),

      eligibleEmployeeIds: bp.eligibilities.map(
        (eligibility) => eligibility.employeeId,
      ),
    }));

  return {
    year,
    month,
    employees,
    brandProcesses: mappedBrandProcesses,
    holidays: holidays.map((holiday) => holiday.date),
    availability: availability.map((item) => ({
      employeeId: item.employeeId,
      date: item.date,
      kind: item.kind,
    })),
  };
}

/**
 * Normal entry point for scheduler input outside a transaction.
 *
 * Existing callers can continue using loadSchedulerInput()
 * without any changes.
 */
export async function loadSchedulerInput(
  workspaceId: string,
  year: number,
  month: number,
): Promise<SchedulerInput> {
  return loadSchedulerInputWithClient(
    prisma,
    workspaceId,
    year,
    month,
  );
}
