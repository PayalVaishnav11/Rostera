import { AppRole } from "@prisma/client";
import { Nav } from "@/components/Nav";
import { RosterWorkspace } from "@/components/RosterWorkspace";
import { canAccessEmployee, requireAppUser } from "@/lib/access";
import { getRosterBundle } from "@/lib/roster-service";
import { prisma } from "@/lib/db";

export const instant = false;

type RosterSearch = {
  year?: string;
  month?: string;
  workspace?: "schedule" | "calendar" | "conflicts" | "changes";
  view?: string;
  podId?: string;
  brandId?: string;
  processId?: string;
  employeeId?: string;
};

export default async function RosterPage({
  searchParams,
}: {
  searchParams: Promise<RosterSearch>;
}) {
  const appUser = await requireAppUser();
  const params = await searchParams;
  const requestedYear = Number(params.year);
  const requestedMonth = Number(params.month);
  const year = Number.isInteger(requestedYear) && requestedYear >= 2020 && requestedYear <= 2100 ? requestedYear : 2026;
  const month = Number.isInteger(requestedMonth) && requestedMonth >= 1 && requestedMonth <= 12 ? requestedMonth : 12;
  const workspace = appUser.role === AppRole.EMPLOYEE && params.workspace === "conflicts"
    ? "schedule"
    : params.workspace || "schedule";
  const defaultView = appUser.role === AppRole.EMPLOYEE
    ? "employee"
    : appUser.role === AppRole.POD_LEAD
      ? "pod"
      : "company";
  const view = (params.view || defaultView) as "company" | "pod" | "brand" | "process" | "employee";

  const bundle = await getRosterBundle(year, month);
  const employees = bundle.employees.filter((employee) => canAccessEmployee(appUser, employee));
  const employeeIds = new Set(employees.map((employee) => employee.id));
  const leaveRequests = await prisma.leaveRequest.findMany({
    where: { employeeId: { in: [...employeeIds] } },
    include: { employee: { select: { name: true } } },
    orderBy: [{ status: "asc" }, { startDate: "asc" }],
  });
  const brandProcesses = bundle.brandProcesses.filter((item) =>
    appUser.role === AppRole.ADMIN || item.assignments.some((assignment) => employeeIds.has(assignment.employee.id)),
  );
  const visibleBrandProcessIds = new Set(brandProcesses.map((item) => item.id));
  const roster = bundle.roster ? {
    ...bundle.roster,
    days: bundle.roster.days.filter((day) => employeeIds.has(day.employeeId)),
    conflicts: bundle.roster.conflicts.filter((conflict) =>
      appUser.role === AppRole.ADMIN || Boolean(conflict.brandProcessId && visibleBrandProcessIds.has(conflict.brandProcessId)),
    ),
  } : null;
  const pods = bundle.pods.filter((pod) =>
    appUser.role === AppRole.ADMIN || employees.some((employee) => employee.podId === pod.id),
  );
  const brands = bundle.brands.filter((brand) => brandProcesses.some((item) => item.brandId === brand.id));
  const processes = bundle.processes.filter((process) => brandProcesses.some((item) => item.processId === process.id));

  return (
    <>
      <Nav current="/roster" role={appUser.role} />
      <RosterWorkspace
        role={appUser.role}
        employeeName={appUser.employee?.name ?? null}
        employeeId={appUser.employeeId}
        employeePodId={appUser.employee?.podId ?? null}
        year={year}
        month={month}
        workspace={workspace}
        view={view}
        params={{ podId: params.podId, brandId: params.brandId, processId: params.processId, employeeId: params.employeeId }}
        roster={roster}
        employees={employees}
        pods={pods}
        brands={brands}
        processes={processes}
        brandProcesses={brandProcesses}
        holidays={bundle.holidays}
        leaveRequests={leaveRequests}
      />
    </>
  );
}
