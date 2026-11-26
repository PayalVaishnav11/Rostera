import type { DayStatus } from "@prisma/client";
import { prisma } from "./db";
import {
  generateRoster,
  type SchedulerBrandProcess,
  type SchedulerInput,
} from "./scheduler";

export async function loadSchedulerInput(
  year: number,
  month: number,
): Promise<SchedulerInput> {
  const [employees, brandProcesses, holidays, availability] = await Promise.all([
    prisma.employee.findMany({
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        preferredWeeklyOff: true,
        podId: true,
      },
    }),
    prisma.brandProcess.findMany({
      include: {
        brand: true,
        process: true,
        assignments: { select: { employeeId: true } },
      },
    }),
    prisma.publicHoliday.findMany({
      where: {
        date: {
          gte: `${year}-${String(month).padStart(2, "0")}-01`,
          lte: `${year}-${String(month).padStart(2, "0")}-31`,
        },
      },
    }),
    prisma.availability.findMany({
      where: {
        date: {
          gte: `${year}-${String(month).padStart(2, "0")}-01`,
          lte: `${year}-${String(month).padStart(2, "0")}-31`,
        },
      },
    }),
  ]);

  const mappedBp: SchedulerBrandProcess[] = brandProcesses.map((bp) => ({
    id: bp.id,
    brandId: bp.brandId,
    brandName: bp.brand.name,
    processId: bp.processId,
    processName: bp.process.name,
    calendarType: bp.calendarType,
    minStaff: bp.minStaff,
    assigneeIds: bp.assignments.map((a) => a.employeeId),
  }));

  return {
    year,
    month,
    employees,
    brandProcesses: mappedBp,
    holidays: holidays.map((h) => h.date),
    availability: availability.map((a) => ({
      employeeId: a.employeeId,
      date: a.date,
      kind: a.kind,
    })),
  };
}

export async function generateAndSaveRoster(year: number, month: number) {
  const input = await loadSchedulerInput(year, month);
  const result = generateRoster(input);

  return prisma.$transaction(async (tx) => {
    const existing = await tx.roster.findUnique({
      where: { year_month: { year, month } },
    });
    if (existing) {
      await tx.rosterConflict.deleteMany({ where: { rosterId: existing.id } });
      await tx.rosterDay.deleteMany({ where: { rosterId: existing.id } });
      await tx.roster.delete({ where: { id: existing.id } });
    }

    const roster = await tx.roster.create({
      data: {
        year,
        month,
        status: "DRAFT",
        days: {
          create: result.days.map((d) => ({
            employeeId: d.employeeId,
            date: d.date,
            status: d.status,
          })),
        },
        conflicts: {
          create: result.conflicts.map((c) => ({
            date: c.date,
            brandProcessId: c.brandProcessId || null,
            brandName: c.brandName,
            processName: c.processName,
            severity: c.severity,
            message: c.message,
            requiredStaff: c.requiredStaff,
            availableStaff: c.availableStaff,
            backupSuggestion: c.backupSuggestion,
          })),
        },
      },
      include: {
        conflicts: true,
        _count: { select: { days: true, conflicts: true } },
      },
    });

    return roster;
  });
}

export async function revalidateRosterFromCurrentState(
  year: number,
  month: number,
) {
  const roster = await prisma.roster.findUnique({
    where: { year_month: { year, month } },
    include: { days: true },
  });
  if (!roster) {
    return generateAndSaveRoster(year, month);
  }

  const overrides: Record<string, DayStatus> = {};
  for (const day of roster.days) {
    overrides[`${day.employeeId}:${day.date}`] = day.status;
  }

  const input = await loadSchedulerInput(year, month);
  // Merge availability into overrides so new leaves win
  for (const a of input.availability) {
    const key = `${a.employeeId}:${a.date}`;
    const status =
      a.kind === "LEAVE"
        ? "LEAVE"
        : a.kind === "COMP_OFF"
          ? "COMP_OFF"
          : "UNAVAILABLE";
    overrides[key] = status;
  }

  const result = generateRoster({ ...input, dayOverrides: overrides });

  return prisma.$transaction(async (tx) => {
    await tx.rosterConflict.deleteMany({ where: { rosterId: roster.id } });
    await tx.rosterDay.deleteMany({ where: { rosterId: roster.id } });
    await tx.rosterDay.createMany({
      data: result.days.map((d) => ({
        rosterId: roster.id,
        employeeId: d.employeeId,
        date: d.date,
        status: d.status,
      })),
    });
    await tx.rosterConflict.createMany({
      data: result.conflicts.map((c) => ({
        rosterId: roster.id,
        date: c.date,
        brandProcessId: c.brandProcessId || null,
        brandName: c.brandName,
        processName: c.processName,
        severity: c.severity,
        message: c.message,
        requiredStaff: c.requiredStaff,
        availableStaff: c.availableStaff,
        backupSuggestion: c.backupSuggestion,
      })),
    });
    return tx.roster.update({
      where: { id: roster.id },
      data: { updatedAt: new Date() },
      include: {
        conflicts: { orderBy: [{ severity: "asc" }, { date: "asc" }] },
        _count: { select: { days: true, conflicts: true } },
      },
    });
  });
}

export async function setEmployeeDayStatus(
  year: number,
  month: number,
  employeeId: string,
  date: string,
  status: DayStatus,
) {
  const roster = await prisma.roster.findUnique({
    where: { year_month: { year, month } },
  });
  if (!roster) throw new Error("Generate a roster for this month first.");

  if (status === "LEAVE" || status === "COMP_OFF" || status === "UNAVAILABLE") {
    await prisma.availability.upsert({
      where: { employeeId_date: { employeeId, date } },
      create: {
        employeeId,
        date,
        kind:
          status === "LEAVE"
            ? "LEAVE"
            : status === "COMP_OFF"
              ? "COMP_OFF"
              : "UNAVAILABLE",
        note: "Manual change from roster",
      },
      update: {
        kind:
          status === "LEAVE"
            ? "LEAVE"
            : status === "COMP_OFF"
              ? "COMP_OFF"
              : "UNAVAILABLE",
      },
    });
  } else {
    await prisma.availability.deleteMany({ where: { employeeId, date } });
  }

  await prisma.rosterDay.upsert({
    where: {
      rosterId_employeeId_date: {
        rosterId: roster.id,
        employeeId,
        date,
      },
    },
    create: { rosterId: roster.id, employeeId, date, status },
    update: { status },
  });

  return revalidateRosterFromCurrentState(year, month);
}

export async function getRosterBundle(year: number, month: number) {
  const roster = await prisma.roster.findUnique({
    where: { year_month: { year, month } },
    include: {
      days: true,
      conflicts: { orderBy: [{ severity: "asc" }, { date: "asc" }] },
    },
  });

  const [employees, pods, brands, processes, brandProcesses, holidays] =
    await Promise.all([
      prisma.employee.findMany({
        include: {
          pod: true,
          assignments: {
            include: {
              brandProcess: { include: { brand: true, process: true } },
            },
          },
        },
        orderBy: { name: "asc" },
      }),
      prisma.pod.findMany({
        include: { lead: true },
        orderBy: { name: "asc" },
      }),
      prisma.brand.findMany({ orderBy: { name: "asc" } }),
      prisma.process.findMany({ orderBy: { name: "asc" } }),
      prisma.brandProcess.findMany({
        include: {
          brand: true,
          process: true,
          assignments: { include: { employee: true } },
        },
      }),
      prisma.publicHoliday.findMany({
        where: {
          date: {
            gte: `${year}-${String(month).padStart(2, "0")}-01`,
            lte: `${year}-${String(month).padStart(2, "0")}-31`,
          },
        },
        orderBy: { date: "asc" },
      }),
    ]);

  return { roster, employees, pods, brands, processes, brandProcesses, holidays };
}
