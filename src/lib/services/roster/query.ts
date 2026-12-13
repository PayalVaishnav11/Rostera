import { prisma } from "@/lib/db/prisma";
import { assertWorkspace, getMonthDateRange } from "./shared";

// --------------------------------------------------

export async function getRosterBundle(
  workspaceId: string,
  year: number,
  month: number,
) {
  assertWorkspace(workspaceId);

  const { startDate, endDate } = getMonthDateRange(
    year,
    month,
  );

  const [
    roster,
    employees,
    pods,
    brands,
    processes,
    brandProcesses,
    holidays,
  ] = await Promise.all([
    prisma.roster.findFirst({
      where: {
        workspaceId,
        year,
        month,
      },
      include: {
        days: true,
        conflicts: {
          orderBy: [
            { severity: "asc" },
            { date: "asc" },
          ],
        },
      },
    }),

    
    prisma.employee.findMany({
      where: {
        workspaceId,
      },
      include: {
        designation: {
          select: {
            id: true,
            name: true,
          },
        },
        pod: true,
        assignments: {
          include: {
            brandProcess: {
              include: {
                brand: true,
                process: true,
              },
            },
          },
        },
      },
      orderBy: {
        name: "asc",
      },
    }),


    prisma.pod.findMany({
      where: {
        workspaceId,
      },
      include: {
        lead: true,
      },
      orderBy: {
        name: "asc",
      },
    }),

    prisma.brand.findMany({
      where: {
        workspaceId,
      },
      orderBy: {
        name: "asc",
      },
    }),

    prisma.process.findMany({
      where: {
        workspaceId,
      },
      orderBy: {
        name: "asc",
      },
    }),

    prisma.brandProcess.findMany({
      where: {
        workspaceId,
      },
      include: {
        brand: true,
        process: true,
        assignments: {
          include: {
            employee: true,
          },
        },
      },
    }),

    prisma.publicHoliday.findMany({
      where: {
        workspaceId,
        date: {
          gte: startDate,
          lte: endDate,
        },
      },
      orderBy: {
        date: "asc",
      },
    }),
  ]);

  return {
    roster,
    employees,
    pods,
    brands,
    processes,
    brandProcesses,
    holidays,
  };
}
