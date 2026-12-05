import { auth } from "@clerk/nextjs/server";
import { AppRole } from "@prisma/client";
import { redirect } from "next/navigation";
import { Nav } from "@/components/Nav";
import { DashboardWorkspace } from "@/components/DashboardWorkspace";
import { ProductLanding } from "@/components/ProductLanding";
import { prisma } from "@/lib/db";
import { resolveAppUser } from "@/lib/access";

const DEFAULT_YEAR = 2026;
const DEFAULT_MONTH = 12;

export const instant = false;

type DashboardSearch = { year?: string; month?: string };

export default async function HomePage({
    searchParams,
}: {
    searchParams: Promise<DashboardSearch>;
}) {
    const { userId } = await auth();
    if (!userId) {
        let stats = { employees: 34, brands: 16, pods: 4, processes: 5 };
        try {
            const [employees, brands, pods, processes] = await Promise.all([
                prisma.employee.count(),
                prisma.brand.count(),
                prisma.pod.count(),
                prisma.process.count(),
            ]);
            if (employees > 0 || brands > 0) {
                stats = { employees, brands, pods, processes };
            }
        } catch {
            // Fall back to default showcase counts if database is unavailable.
        }
        return <ProductLanding stats={stats} />;
    }

    const appUser = await resolveAppUser();
    if (!appUser) redirect("/pending-access");
    const params = await searchParams;
    const requestedYear = Number(params.year);
    const requestedMonth = Number(params.month);
    const year = Number.isInteger(requestedYear) && requestedYear >= 2020 && requestedYear <= 2100 ? requestedYear : DEFAULT_YEAR;
    const month = Number.isInteger(requestedMonth) && requestedMonth >= 1 && requestedMonth <= 12 ? requestedMonth : DEFAULT_MONTH;

    const employeeWhere = appUser.role === AppRole.ADMIN
        ? {}
        : appUser.role === AppRole.POD_LEAD
            ? { podId: appUser.employee?.podId ?? "__no_pod__" }
            : { id: appUser.employeeId ?? "__no_employee__" };

    const visibleEmployees = await prisma.employee.findMany({ where: employeeWhere, select: { id: true } });
    const visibleEmployeeIds = visibleEmployees.map((employee) => employee.id);
    const visibleBrandProcesses = await prisma.brandProcess.findMany({
        where: appUser.role === AppRole.ADMIN ? {} : { assignments: { some: { employeeId: { in: visibleEmployeeIds } } } },
        select: { id: true, brandId: true },
    });
    const visibleBrandProcessIds = new Set(visibleBrandProcesses.map((item) => item.id));

    const [employeeCount, podCount, fullRoster, holidays] = await Promise.all([
        prisma.employee.count({ where: employeeWhere }),
        appUser.role === AppRole.ADMIN
            ? prisma.pod.count()
            : appUser.employee?.podId
                ? prisma.pod.count({ where: { id: appUser.employee.podId } })
                : Promise.resolve(0),
        prisma.roster.findUnique({
            where: { year_month: { year, month } },
            include: {
                conflicts: true,
                days: { select: { employeeId: true, status: true, date: true } },
            },
        }),
        prisma.publicHoliday.findMany({
            where: { date: { gte: `${year}-${String(month).padStart(2, "0")}-01`, lte: `${year}-${String(month).padStart(2, "0")}-31` } },
            orderBy: { date: "asc" },
        }),
    ]);

    const roster = fullRoster ? {
        status: fullRoster.status,
        days: fullRoster.days.filter((day) => visibleEmployeeIds.includes(day.employeeId)),
        conflicts: fullRoster.conflicts.filter((conflict) => appUser.role === AppRole.ADMIN || Boolean(conflict.brandProcessId && visibleBrandProcessIds.has(conflict.brandProcessId))),
    } : null;

    return (
        <>
            <Nav current="/" role={appUser.role} />
            <DashboardWorkspace
                appRole={appUser.role}
                employeeName={appUser.employee?.name ?? null}
                year={year}
                month={month}
                employeeCount={employeeCount}
                brandCount={new Set(visibleBrandProcesses.map((item) => item.brandId)).size}
                podCount={podCount}
                roster={roster}
                holidays={holidays}
                visibleEmployeeIds={visibleEmployeeIds}
                visibleBrandProcessIds={visibleBrandProcessIds}
            />
        </>
    );
}
