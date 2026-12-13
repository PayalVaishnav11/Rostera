
import { auth } from "@clerk/nextjs/server"
import { redirect } from "next/navigation"
import { prisma } from "@/lib/db/prisma";
import { Nav } from "@/components/layout/Nav"
import { DashboardWorkspace } from "@/features/dashboard/components/DashboardWorkspace"
import { ProductLanding } from "@/features/landing/components/ProductLanding"
import { resolveAppUser } from "@/lib/auth/access"
import { getDashboardData } from "@/lib/services/dashboard-service"

export const instant = false;

type DashboardSearch = {
  year?: string
  month?: string
}

const now = new Date()
const DEFAULT_YEAR = now.getUTCFullYear()
const DEFAULT_MONTH = now.getUTCMonth() + 1

function getDashboardPeriod(params: DashboardSearch) {
  const requestedYear = Number(params.year)
  const requestedMonth = Number(params.month)

  const year =
    Number.isInteger(requestedYear) &&
    requestedYear >= 2000 &&
    requestedYear <= 2100
      ? requestedYear
      : DEFAULT_YEAR

  const month =
    Number.isInteger(requestedMonth) &&
    requestedMonth >= 1 &&
    requestedMonth <= 12
      ? requestedMonth
      : DEFAULT_MONTH

  return { year, month }
}

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<DashboardSearch>
}) {
    const { userId } = await auth()

    // Public landing page.
    // These are demonstration statistics, not tenant data.
    if (!userId) {
        return (
        <ProductLanding
            stats={{
            employees: 34,
            brands: 16,
            pods: 4,
            processes: 5,
            }}
        />
        )
    }

    const existingAppUser = await prisma.appUser.findUnique({
        where: {
            clerkUserId: userId,
        },
        select: {
            id: true,
        },
    });

    // A new Clerk identity needs to create its first workspace.
    if (!existingAppUser) {
    redirect("/onboarding");
    }

    const appUser = await resolveAppUser();

    // Existing Rostera user without valid workspace access.
    if (!appUser) {
    redirect("/pending-access");
    }

    const params = await searchParams
    const { year, month } = getDashboardPeriod(params)

    const dashboard = await getDashboardData({
        workspaceId: appUser.workspaceId,
        role: appUser.role,
        employeeId: appUser.employeeId ?? null,
        employeePodId: appUser.employee?.podId ?? null,
        ledPodIds:
        appUser.employee?.ledPods.map((pod) => pod.id) ?? [],
        year,
        month,
    })

  return (
    <>
      <Nav current="/" role={appUser.role} />

      <DashboardWorkspace
        appRole={appUser.role}
        employeeId={appUser.employeeId ?? null}
        employeeName={appUser.employee?.name ?? null}
        year={year}
        month={month}
        employeeCount={dashboard.employeeCount}
        brandCount={dashboard.brandCount}
        podCount={dashboard.podCount}
        roster={dashboard.roster}
        holidays={dashboard.holidays}
        visibleEmployeeIds={dashboard.visibleEmployeeIds}
        visibleBrandProcessIds={
            new Set(dashboard.visibleBrandProcessIds)
        }
      />
    </>
  )
}
