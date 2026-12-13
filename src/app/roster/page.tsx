
import { AppRole } from "@prisma/client";
import { Nav } from "@/components/layout/Nav";
import { RosterWorkspace } from "@/features/roster/components/RosterWorkspace";
import { canAccessEmployee, requireAppUser } from "@/lib/auth/access";
import { getRosterBundle } from "@/lib/services/roster";
import { getLeaveRequestsForEmployees } from "@/lib/services/leave-service";

export const instant = false;

const VALID_WORKSPACES = [
  "schedule",
  "calendar",
  "conflicts",
  "changes",
] as const;

const VALID_VIEWS = [
  "company",
  "pod",
  "brand",
  "process",
  "employee",
] as const;

type RosterWorkspaceTab = (typeof VALID_WORKSPACES)[number];
type RosterView = (typeof VALID_VIEWS)[number];

type RosterSearch = {
  year?: string;
  month?: string;
  workspace?: string;
  view?: string;
  podId?: string;
  brandId?: string;
  processId?: string;
  employeeId?: string;
};

function parseWorkspace(value?: string): RosterWorkspaceTab {
  if (
    value &&
    VALID_WORKSPACES.includes(value as RosterWorkspaceTab)
  ) {
    return value as RosterWorkspaceTab;
  }

  return "schedule";
}

function parseDate(
  value: string | undefined,
  fallback: number,
  min: number,
  max: number
) {
  const parsed = Number(value);

  return Number.isInteger(parsed) && parsed >= min && parsed <= max
    ? parsed
    : fallback;
}

function getAllowedViews(role: AppRole): RosterView[] {
  switch (role) {
    case AppRole.ADMIN:
      return ["company", "pod", "brand", "process", "employee"];

    case AppRole.POD_LEAD:
      return ["pod", "brand", "process", "employee"];

    case AppRole.EMPLOYEE:
      return ["employee"];

    default:
      return ["employee"];
  }
}

export default async function RosterPage({
  searchParams,
}: {
  searchParams: Promise<RosterSearch>;
}) {
  const appUser = await requireAppUser();
  const workspaceId = appUser.workspaceId;
  const params = await searchParams;

  const now = new Date();

  const year = parseDate(params.year, now.getFullYear(), 2020, 2100);
  const month = parseDate(params.month, now.getMonth() + 1, 1, 12);

  // Resolve the requested workspace tab.
  const requestedWorkspace = parseWorkspace(params.workspace);

  const workspace: RosterWorkspaceTab =
    appUser.role === AppRole.EMPLOYEE &&
    requestedWorkspace === "conflicts"
      ? "schedule"
      : requestedWorkspace;

  // Resolve role-allowed views.
  const allowedViews = getAllowedViews(appUser.role);

  const defaultView: RosterView =
    appUser.role === AppRole.ADMIN
      ? "company"
      : appUser.role === AppRole.POD_LEAD
        ? "pod"
        : "employee";

  const requestedView = VALID_VIEWS.includes(
    params.view as RosterView
  )
    ? (params.view as RosterView)
    : defaultView;

  const view = allowedViews.includes(requestedView)
    ? requestedView
    : defaultView;

  // Load data only for the authenticated workspace.
  const bundle = await getRosterBundle(workspaceId, year, month);

  // Restrict employees to the authenticated user's access scope.
  const employees = bundle.employees.filter((employee) =>
    canAccessEmployee(appUser, employee)
  );

  const employeeIds = new Set(employees.map((employee) => employee.id));

  // Determine accessible pods.
  const visiblePodIds =
    appUser.role === AppRole.ADMIN
      ? null
      : appUser.role === AppRole.POD_LEAD
        ? new Set(
            appUser.employee?.ledPods.map((pod) => pod.id) ?? []
          )
        : new Set(
            appUser.employee?.podId
              ? [appUser.employee.podId]
              : []
          );

  const pods = bundle.pods.filter(
    (pod) => visiblePodIds === null || visiblePodIds.has(pod.id)
  );

  const podIds = new Set(pods.map((pod) => pod.id));

  // Restrict brand-process combinations to accessible assignments.
  const brandProcesses = bundle.brandProcesses.filter(
    (item) =>
      appUser.role === AppRole.ADMIN ||
      item.assignments.some((assignment) =>
        employeeIds.has(assignment.employee.id)
      )
  );

  const visibleBrandProcessIds = new Set(
    brandProcesses.map((item) => item.id)
  );

  const brands = bundle.brands.filter((brand) =>
    brandProcesses.some((item) => item.brandId === brand.id)
  );

  const processes = bundle.processes.filter((process) =>
    brandProcesses.some((item) => item.processId === process.id)
  );

  // Validate every URL filter against the accessible data.
  const paramsForView = {
    podId:
      params.podId && podIds.has(params.podId)
        ? params.podId
        : undefined,

    brandId:
      params.brandId &&
      brands.some((brand) => brand.id === params.brandId)
        ? params.brandId
        : undefined,

    processId:
      params.processId &&
      processes.some((process) => process.id === params.processId)
        ? params.processId
        : undefined,

    employeeId:
      appUser.role === AppRole.EMPLOYEE
        ? appUser.employeeId ?? undefined
        : params.employeeId && employeeIds.has(params.employeeId)
          ? params.employeeId
          : undefined,
  };

  // Employees must never select another employee or company-wide filters.
  if (appUser.role === AppRole.EMPLOYEE) {
    paramsForView.podId = undefined;
    paramsForView.brandId = undefined;
    paramsForView.processId = undefined;
  }

  // Load only leave requests belonging to accessible employees.
  const leaveRequests = await getLeaveRequestsForEmployees({
    workspaceId,
    employeeIds: [...employeeIds],
    year,
    month,
  });

  // Restrict roster days and conflicts to accessible employees.
  const roster = bundle.roster
    ? {
        ...bundle.roster,

        days: bundle.roster.days.filter((day) =>
          employeeIds.has(day.employeeId)
        ),

        conflicts: bundle.roster.conflicts.filter(
          (conflict) =>
            appUser.role === AppRole.ADMIN ||
            Boolean(
              conflict.brandProcessId &&
              visibleBrandProcessIds.has(conflict.brandProcessId)
            )
        ),
      }
    : null;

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
        params={paramsForView}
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
