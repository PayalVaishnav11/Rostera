
import { AppRole, Prisma } from "@prisma/client"

import { prisma } from "@/lib/db/prisma"

const MONTH_DATE_FORMAT = (year: number, month: number) =>
  `${year}-${String(month).padStart(2, "0")}-01`

export type DashboardQueryInput = {
  workspaceId: string
  role: AppRole
  employeeId: string | null
  employeePodId: string | null
  ledPodIds: string[]
  year: number
  month: number
}

export async function getDashboardData({
  workspaceId,
  role,
  employeeId,
  employeePodId,
  ledPodIds,
  year,
  month,
}: DashboardQueryInput) {
  if (!workspaceId) {
    throw new Error("Workspace is required.")
  }

  if (
    !Number.isInteger(year) ||
    year < 2000 ||
    year > 2100 ||
    !Number.isInteger(month) ||
    month < 1 ||
    month > 12
  ) {
    throw new Error("Invalid dashboard period.")
  }

  const monthStart = MONTH_DATE_FORMAT(year, month)
  const nextMonthStart = new Date(
    Date.UTC(year, month, 1),
  ).toISOString().slice(0, 10)

  // Determine which employees this user is allowed to see.
  const employeeWhere: Prisma.EmployeeWhereInput = {
    workspaceId,
    ...(role === AppRole.ADMIN
      ? {}
      : role === AppRole.POD_LEAD
        ? {
            podId: {
              in: ledPodIds,
            },
          }
        : {
            id: employeeId ?? "__no_employee__",
          }),
  }

  const visibleEmployees = await prisma.employee.findMany({
    where: employeeWhere,
    select: {
      id: true,
    },
  })

  const visibleEmployeeIds = visibleEmployees.map(
    (employee) => employee.id,
  )

  // Determine which pods this user can see.
  const visiblePodIds =
    role === AppRole.ADMIN
      ? null
      : role === AppRole.POD_LEAD
        ? ledPodIds
        : employeePodId
          ? [employeePodId]
          : []

  const podWhere: Prisma.PodWhereInput = {
    workspaceId,
    ...(visiblePodIds === null
      ? {}
      : {
          id: {
            in: visiblePodIds,
          },
        }),
  }

  // Restrict brand-process combinations to the user's scope.
  const brandProcessWhere: Prisma.BrandProcessWhereInput = {
    workspaceId,
    isActive: true,
    brand: {
      isActive: true,
    },
    process: {
      isActive: true,
    },
    ...(role === AppRole.ADMIN
      ? {}
      : {
          assignments: {
            some: {
              employeeId: {
                in: visibleEmployeeIds,
              },
              AND: [
                {
                  OR: [
                    { validFrom: null },
                    {
                      validFrom: {
                        lt: nextMonthStart,
                      },
                    },
                  ],
                },
                {
                  OR: [
                    { validTo: null },
                    {
                      validTo: {
                        gte: monthStart,
                      },
                    },
                  ],
                },
              ],
            },
          },
        }),
  }

  const [
    employeeCount,
    podCount,
    visibleBrandProcesses,
    fullRoster,
    holidays,
  ] = await Promise.all([
    prisma.employee.count({
      where: employeeWhere,
    }),

    prisma.pod.count({
      where: podWhere,
    }),

    prisma.brandProcess.findMany({
      where: brandProcessWhere,
      select: {
        id: true,
        brandId: true,
      },
    }),

    prisma.roster.findFirst({
      where: {
        workspaceId,
        year,
        month,
      },
      include: {
        conflicts: true,
        days: {
          where: {
            employeeId: {
              in: visibleEmployeeIds,
            },
          },
          select: {
            employeeId: true,
            status: true,
            date: true,
          },
        },
      },
    }),

    prisma.publicHoliday.findMany({
      where: {
        workspaceId,
        date: {
          gte: monthStart,
          lt: nextMonthStart,
        },
      },
      select: {
        id: true,
        date: true,
        name: true,
      },
      orderBy: {
        date: "asc",
      },
    }),
  ])

  const visibleBrandProcessIds = new Set(
    visibleBrandProcesses.map((item) => item.id),
  )

  const visibleBrandIds = new Set(
    visibleBrandProcesses.map((item) => item.brandId),
  )

  const roster = fullRoster
    ? {
        status: fullRoster.status,
        days: fullRoster.days,
        conflicts: fullRoster.conflicts.filter(
          (conflict) =>
            role === AppRole.ADMIN ||
            Boolean(
              conflict.brandProcessId &&
                visibleBrandProcessIds.has(
                  conflict.brandProcessId,
                ),
            ),
        ),
      }
    : null

  return {
    employeeCount,
    brandCount: visibleBrandIds.size,
    podCount,
    roster,
    holidays,
    visibleEmployeeIds,
    visibleBrandProcessIds: [...visibleBrandProcessIds],
  }
}
