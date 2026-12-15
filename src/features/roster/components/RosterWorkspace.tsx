
import Link from "next/link";
import type { ReactNode } from "react";
import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Clock3,
  LayoutGrid,
  UsersRound,
} from "lucide-react";
import { AppRole } from "@prisma/client";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

import { ConflictPanel } from "@/features/roster/components/ConflictPanel";
import { ChangeDemo } from "@/features/roster/components/ChangeDemo";
import { GenerateButton } from "@/features/roster/components/GenerateButton";
import { LeaveRequestsPanel } from "@/features/leaves/components/LeaveRequestsPanel";
import { MonthCalendar } from "@/features/roster/components/MonthCalendar";
import { Legend, RosterGrid } from "@/features/roster/components/RosterGrid";

import { publishRosterAction } from "@/features/roster/actions";
import { getRosterBundle } from "@/lib/services/roster";
import { monthLabel } from "@/lib/utils/dates";

// -----------------------------------------------------------------------------
// Types
// -----------------------------------------------------------------------------

export type RosterBundle = Awaited<ReturnType<typeof getRosterBundle>>;
export type RosterEmployee = RosterBundle["employees"][number];
export type VisibleRoster = NonNullable<RosterBundle["roster"]>;

type LeaveRequestWithEmployee = {
  id: string;
  startDate: string;
  endDate: string;
  kind: string;
  status: string;
  reason: string | null;
  decisionNote: string | null;
  employee: {
    name: string;
  };
};

type Workspace = "schedule" | "calendar" | "conflicts" | "changes";

type View =
  | "company"
  | "pod"
  | "brand"
  | "process"
  | "employee";

type RosterFilters = {
  podId?: string;
  brandId?: string;
  processId?: string;
  employeeId?: string;
};

export type RosterWorkspaceProps = {
  role: AppRole;
  employeeName: string | null;
  employeeId: string | null;
  employeePodId: string | null;

  year: number;
  month: number;

  workspace: Workspace;
  view: View;

  params: RosterFilters;

  roster: VisibleRoster | null;

  employees: RosterEmployee[];
  pods: RosterBundle["pods"];
  brands: RosterBundle["brands"];
  processes: RosterBundle["processes"];
  brandProcesses: RosterBundle["brandProcesses"];
  holidays: RosterBundle["holidays"];

  leaveRequests: LeaveRequestWithEmployee[];
};

// -----------------------------------------------------------------------------
// Main workspace
// -----------------------------------------------------------------------------

export function RosterWorkspace(props: RosterWorkspaceProps) {
  const {
    role,
    employeeName,
    employeeId,
    employeePodId,
    year,
    month,
    workspace,
    view,
    params,
    roster,
    employees,
    pods,
    brands,
    processes,
    holidays,
    leaveRequests,
  } = props;

  const isAdmin = role === AppRole.ADMIN;
  const isPodLead = role === AppRole.POD_LEAD;
  const isEmployee = role === AppRole.EMPLOYEE;

  // Resolve filters against data already authorized by the server.
  const selectedPodId = resolveSelectedId(
    params.podId,
    pods,
    isPodLead ? employeePodId : undefined
  );

  const selectedBrandId = resolveSelectedId(params.brandId, brands);

  const selectedProcessId = resolveSelectedId(
    params.processId,
    processes
  );

  const selectedEmployeeId = isEmployee
    ? employeeId ?? undefined
    : resolveSelectedId(params.employeeId, employees);

  const safeParams: RosterFilters = {
    ...(selectedPodId ? { podId: selectedPodId } : {}),
    ...(selectedBrandId ? { brandId: selectedBrandId } : {}),
    ...(selectedProcessId ? { processId: selectedProcessId } : {}),
    ...(selectedEmployeeId ? { employeeId: selectedEmployeeId } : {}),
  };

  const allowedViews: readonly View[] = isAdmin
    ? ["company", "pod", "brand", "process", "employee"]
    : isPodLead
      ? ["pod", "employee", "brand", "process"]
      : ["employee"];

  const defaultView: View = isAdmin
    ? "company"
    : isPodLead
      ? "pod"
      : "employee";

  const effectiveView = allowedViews.includes(view)
    ? view
    : defaultView;

  const selectedPodName = pods.find(
    (pod) => pod.id === selectedPodId
  )?.name;

  const roleTitle = isAdmin
    ? "Company roster"
    : isPodLead
      ? `${selectedPodName ?? "Managed pods"} roster`
      : "My roster";

  const hardCount =
    roster?.conflicts.filter(
      (conflict) => conflict.severity === "HARD"
    ).length ?? 0;

  const softCount =
    roster?.conflicts.filter(
      (conflict) => conflict.severity === "SOFT"
    ).length ?? 0;

  // Preserve validated filters when navigating between sections.
  const query = new URLSearchParams({
    year: String(year),
    month: String(month),
  });

  for (const [key, value] of Object.entries(safeParams)) {
    if (value) query.set(key, value);
  }

  const roleViews = getRoleViews(role);

  return (
    <main className="mx-auto max-w-[1600px] px-4 py-6 lg:ml-64 lg:px-6 lg:py-7">
      <RosterHeader
        roleTitle={roleTitle}
        year={year}
        month={month}
        role={role}
        workspace={workspace}
        view={effectiveView}
        params={safeParams}
        roster={roster}
        employeeCount={employees.length}
      />

      <RosterMetrics
        roster={roster}
        employeeCount={employees.length}
        hardCount={hardCount}
        softCount={softCount}
        role={role}
        employeeId={employeeId}
      />

      <RosterSectionNavigation
        workspace={workspace}
        view={effectiveView}
        query={query}
        isEmployee={isEmployee}
        hardCount={hardCount}
      />

      {workspace === "schedule" && (
        <ScheduleWorkspace
          {...props}
          view={effectiveView}
          query={query}
          selectedPodId={selectedPodId}
          selectedBrandId={selectedBrandId}
          selectedProcessId={selectedProcessId}
          selectedEmployeeId={selectedEmployeeId}
          roleViews={roleViews}
        />
      )}

      {workspace === "calendar" && (
        <CalendarWorkspace
          year={year}
          month={month}
          holidays={holidays}
          roster={roster}
          admin={isAdmin}
        />
      )}

      {workspace === "conflicts" && !isEmployee && (
        <ConflictWorkspace
          year={year}
          month={month}
          roster={roster}
          admin={isAdmin}
        />
      )}

      {workspace === "changes" && (
        <ChangesWorkspace
          year={year}
          month={month}
          role={role}
          employeeId={employeeId}
          employeeName={employeeName}
          employees={employees}
          requests={leaveRequests}
        />
      )}
    </main>
  );
}

// -----------------------------------------------------------------------------
// Helpers
// -----------------------------------------------------------------------------

function resolveSelectedId<T extends { id: string }>(
  requestedId: string | undefined,
  allowedItems: T[],
  preferredId?: string | null
): string | undefined {
  if (
    requestedId &&
    allowedItems.some((item) => item.id === requestedId)
  ) {
    return requestedId;
  }

  if (
    preferredId &&
    allowedItems.some((item) => item.id === preferredId)
  ) {
    return preferredId;
  }

  return allowedItems[0]?.id;
}

function getRoleViews(role: AppRole) {
  if (role === AppRole.ADMIN) {
    return [
      ["company", "Company", LayoutGrid],
      ["pod", "Pod", UsersRound],
      ["brand", "Brand", ClipboardList],
      ["process", "Process", Clock3],
      ["employee", "Employee", UsersRound],
    ] as const;
  }

  if (role === AppRole.POD_LEAD) {
    return [
      ["pod", "Managed pods", UsersRound],
      ["employee", "Employees", ClipboardList],
      ["brand", "Brand", LayoutGrid],
      ["process", "Process", Clock3],
    ] as const;
  }

  return [["employee", "My schedule", UsersRound]] as const;
}

// -----------------------------------------------------------------------------
// Section navigation
// -----------------------------------------------------------------------------

function RosterSectionNavigation({
  workspace,
  view,
  query,
  isEmployee,
  hardCount,
}: {
  workspace: Workspace;
  view: View;
  query: URLSearchParams;
  isEmployee: boolean;
  hardCount: number;
}) {
  const sections = [
    ["schedule", "Schedule", LayoutGrid],
    ["calendar", "Calendar", CalendarDays],
    ["conflicts", "Conflicts", AlertTriangle],
    ["changes", isEmployee ? "My requests" : "Changes", Clock3],
  ] as const;

  return (
    <nav
      aria-label="Roster sections"
      className="mt-5 flex gap-1 overflow-x-auto rounded-xl border border-stone-200 bg-white p-1 shadow-sm"
    >
      {sections
        .filter(([key]) => !isEmployee || key !== "conflicts")
        .map(([key, label, Icon]) => {
          const nextQuery = new URLSearchParams(query.toString());
          nextQuery.set("workspace", key);
          nextQuery.set("view", view);

          const isActive = workspace === key;

          return (
            <Link
              key={key}
              href={`/roster?${nextQuery.toString()}`}
              aria-current={isActive ? "page" : undefined}
              className={`inline-flex shrink-0 items-center gap-2 rounded-lg px-3.5 py-2.5 text-sm font-medium transition ${
                isActive
                  ? "bg-teal-800 text-white shadow-sm"
                  : "text-stone-600 hover:bg-stone-100 hover:text-stone-900"
              }`}
            >
              <Icon className="size-4" />
              {label}

              {key === "conflicts" && hardCount > 0 && (
                <Badge
                  variant="secondary"
                  className={
                    isActive
                      ? "border-0 bg-white/20 text-white"
                      : "border-0 bg-rose-100 text-rose-800"
                  }
                >
                  {hardCount}
                </Badge>
              )}
            </Link>
          );
        })}
    </nav>
  );
}

// -----------------------------------------------------------------------------
// Header and month selection
// -----------------------------------------------------------------------------

function RosterHeader({
  roleTitle,
  year,
  month,
  role,
  workspace,
  view,
  params,
  roster,
  employeeCount,
}: {
  roleTitle: string;
  year: number;
  month: number;
  role: AppRole;
  workspace: Workspace;
  view: View;
  params: RosterFilters;
  roster: VisibleRoster | null;
  employeeCount: number;
}) {
  return (
    <header className="flex flex-wrap items-start justify-between gap-4">
      <div>
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-teal-800">
          <CalendarDays className="size-4" />
          {roleTitle}
        </div>

        <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-stone-900">
          {monthLabel(year, month)}
        </h1>

        <div className="mt-2 flex flex-wrap items-center gap-2">
          {roster ? (
            <>
              <Badge
                variant="secondary"
                className={
                  roster.status === "PUBLISHED"
                    ? "border-0 bg-emerald-100 text-emerald-800"
                    : "border-0 bg-amber-100 text-amber-800"
                }
              >
                {roster.status}
              </Badge>

              <span className="text-sm text-muted-foreground">
                {employeeCount}{" "}
                {employeeCount === 1 ? "employee" : "employees"} in view
              </span>
            </>
          ) : (
            <Badge variant="outline">Not generated</Badge>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <MonthForm
          year={year}
          month={month}
          workspace={workspace}
          view={view}
          params={params}
        />

        {role === AppRole.ADMIN && (
          <GenerateButton year={year} month={month} />
        )}

        {roster && role === AppRole.ADMIN && (
          <Button
            variant="outline"
            nativeButton={false}
            render={
              <a href={`/api/export?year=${year}&month=${month}`} />
            }
          >
            <ClipboardList className="mr-2 size-4" />
            Export CSV
          </Button>
        )}
      </div>
    </header>
  );
}

function MonthForm({
  year,
  month,
  workspace,
  view,
  params,
}: {
  year: number;
  month: number;
  workspace: Workspace;
  view: View;
  params: RosterFilters;
}) {
  return (
    <form
      action="/roster"
      className="flex flex-wrap items-end gap-2 rounded-xl border border-stone-200 bg-white p-3 shadow-sm"
    >
      <input type="hidden" name="workspace" value={workspace} />
      <input type="hidden" name="view" value={view} />

      {Object.entries(params).map(([key, value]) =>
        value ? (
          <input key={key} type="hidden" name={key} value={value} />
        ) : null
      )}

      <label className="text-xs font-medium text-muted-foreground">
        Year
        <Input
          name="year"
          type="number"
          min={2020}
          max={2100}
          defaultValue={year}
          required
          className="mt-1 h-9 w-24"
        />
      </label>

      <label className="text-xs font-medium text-muted-foreground">
        Month
        <select
          name="month"
          defaultValue={month}
          required
          className="mt-1 block h-9 rounded-md border border-input bg-background px-3 text-sm text-foreground"
        >
          {Array.from({ length: 12 }, (_, index) => index + 1).map(
            (value) => (
              <option key={value} value={value}>
                {monthLabel(year, value).split(" ")[0]}
              </option>
            )
          )}
        </select>
      </label>

      <Button type="submit" size="sm">
        Apply
      </Button>
    </form>
  );
}

// -----------------------------------------------------------------------------
// Dashboard metrics
// -----------------------------------------------------------------------------

function RosterMetrics({
  roster,
  employeeCount,
  hardCount,
  softCount,
  role,
  employeeId,
}: {
  roster: VisibleRoster | null;
  employeeCount: number;
  hardCount: number;
  softCount: number;
  role: AppRole;
  employeeId: string | null;
}) {
  if (role === AppRole.EMPLOYEE) {
    const myDays =
      roster?.days.filter((day) => day.employeeId === employeeId) ?? [];

    const workingDays = myDays.filter(
      (day) => day.status === "WORKING"
    ).length;

    const weeklyOffs = myDays.filter(
      (day) => day.status === "WEEKLY_OFF"
    ).length;

    const leaveDays = myDays.filter(
      (day) =>
        day.status === "LEAVE" ||
        day.status === "COMP_OFF" ||
        day.status === "UNAVAILABLE"
    ).length;

    return (
      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        <SummaryCard
          icon={<CheckCircle2 className="size-4" />}
          label="Working days"
          value={String(workingDays)}
          detail="Your scheduled working days"
          tone="teal"
        />

        <SummaryCard
          icon={<CalendarDays className="size-4" />}
          label="Weekly offs"
          value={String(weeklyOffs)}
          detail="Your scheduled weekly offs"
          tone="stone"
        />

        <SummaryCard
          icon={<Clock3 className="size-4" />}
          label="Leave / unavailable"
          value={String(leaveDays)}
          detail="Leave, comp-off and unavailable days"
          tone="amber"
        />
      </div>
    );
  }

  const dayEntryCount = roster?.days.length ?? 0;

  return (
    <div className="mt-5 grid gap-3 sm:grid-cols-3">
      <SummaryCard
        icon={
          roster ? (
            <CheckCircle2 className="size-4" />
          ) : (
            <CalendarDays className="size-4" />
          )
        }
        label="Roster status"
        value={roster ? roster.status : "Not generated"}
        detail={
          roster
            ? `${dayEntryCount} daily entries · ${employeeCount} people`
            : "Generate the month to begin review"
        }
        tone={roster ? "teal" : "stone"}
      />

      <SummaryCard
        icon={<AlertTriangle className="size-4" />}
        label="Hard coverage gaps"
        value={String(hardCount)}
        detail={
          hardCount
            ? "Action required before publishing"
            : "No required coverage gaps"
        }
        tone={hardCount ? "rose" : "green"}
      />

      <SummaryCard
        icon={<Clock3 className="size-4" />}
        label="Preference notes"
        value={String(softCount)}
        detail="Weekly-off preferences deferred for coverage"
        tone={softCount ? "amber" : "stone"}
      />
    </div>
  );
}

function SummaryCard({
  icon,
  label,
  value,
  detail,
  tone,
}: {
  icon: ReactNode;
  label: string;
  value: string;
  detail: string;
  tone: "teal" | "rose" | "green" | "amber" | "stone";
}) {
  const tones = {
    teal: "bg-teal-50 text-teal-800",
    rose: "bg-rose-50 text-rose-800",
    green: "bg-emerald-50 text-emerald-800",
    amber: "bg-amber-50 text-amber-900",
    stone: "bg-stone-100 text-stone-700",
  };

  return (
    <Card className="rounded-xl border-stone-200 shadow-sm">
      <CardContent className="flex items-center gap-3 p-4">
        <span
          className={`grid size-10 shrink-0 place-items-center rounded-lg ${tones[tone]}`}
        >
          {icon}
        </span>

        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium text-muted-foreground">
            {label}
          </p>

          <p className="mt-0.5 truncate text-xl font-semibold tracking-tight text-foreground">
            {value}
          </p>

          <p className="mt-0.5 truncate text-xs text-muted-foreground">
            {detail}
          </p>
        </div>
      </CardContent>
    </Card>
  );
}

// -----------------------------------------------------------------------------
// Schedule workspace
// -----------------------------------------------------------------------------

function ScheduleWorkspace(
  props: RosterWorkspaceProps & {
    view: View;
    query: URLSearchParams;
    selectedPodId?: string;
    selectedBrandId?: string;
    selectedProcessId?: string;
    selectedEmployeeId?: string;
    roleViews: ReturnType<typeof getRoleViews>;
  }
) {
  const {
    role,
    year,
    month,
    workspace,
    view,
    query,
    roster,
    employees,
    pods,
    brands,
    processes,
    brandProcesses,
    holidays,
    employeeId,
    selectedPodId,
    selectedBrandId,
    selectedProcessId,
    selectedEmployeeId,
    roleViews,
  } = props;

  const isAdmin = role === AppRole.ADMIN;
  const isEmployee = role === AppRole.EMPLOYEE;

  const hasRequiredOptions =
    view === "company" ||
    (view === "pod" && pods.length > 0) ||
    (view === "brand" && brands.length > 0) ||
    (view === "process" && processes.length > 0) ||
    (view === "employee" && employees.length > 0);

  const noOptionsMessage =
    view === "pod"
      ? "No managed pods are available in your account."
      : view === "brand"
        ? "No brands are available in this workspace."
        : view === "process"
          ? "No processes are available in this workspace."
          : "No employees are available in this view.";

  return (
    <>
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {roleViews.map(([key, label, Icon]) => {
            const nextQuery = new URLSearchParams(query.toString());
            nextQuery.set("workspace", "schedule");
            nextQuery.set("view", key);

            return (
              <Link
                key={key}
                href={`/roster?${nextQuery.toString()}`}
                aria-current={view === key ? "page" : undefined}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition ${
                  view === key
                    ? "bg-stone-900 text-white"
                    : "border border-stone-200 bg-white text-stone-600 hover:bg-stone-50"
                }`}
              >
                <Icon className="size-3.5" />
                {label}
              </Link>
            );
          })}
        </div>

        {roster && !isEmployee && (
          <p className="text-xs text-muted-foreground">
            Select a day cell to edit availability.
            {role === AppRole.POD_LEAD ? " For your managed pods." : ""}
          </p>
        )}
      </div>

      {view !== "company" &&
        !(isEmployee && view === "employee") && (
          <RosterFilter
            year={year}
            month={month}
            workspace={workspace}
            view={view}
            pods={pods}
            brands={brands}
            processes={processes}
            employees={employees}
            selectedPodId={selectedPodId}
            selectedBrandId={selectedBrandId}
            selectedProcessId={selectedProcessId}
            selectedEmployeeId={
              isEmployee ? employeeId ?? undefined : selectedEmployeeId
            }
          />
        )}

      <div className="mt-4">
        <Legend />
      </div>

      {holidays.length > 0 && (
        <div className="mt-3 rounded-lg border border-amber-200 bg-amber-50/60 px-3 py-2">
          <p className="text-xs text-amber-900">
            <span className="font-semibold">Public holidays: </span>
            {holidays
              .map((holiday) => `${holiday.date} (${holiday.name})`)
              .join(", ")}
          </p>
        </div>
      )}

      <div className="mt-4">
        {!hasRequiredOptions ? (
          <Card className="border-dashed shadow-none">
            <CardContent className="px-5 py-12 text-center">
              <h3 className="font-semibold text-foreground">
                Nothing to display
              </h3>
              <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
                {noOptionsMessage}
              </p>
            </CardContent>
          </Card>
        ) : !roster ? (
          <EmptyRosterState
            title="No schedule generated for this month"
            detail={
              isAdmin
                ? "Generate a draft roster to inspect daily assignments and coverage."
                : "Ask your company admin to generate this month's roster. It will appear here when ready."
            }
            admin={isAdmin}
            year={year}
            month={month}
          />
        ) : (
          <RosterGrid
            year={year}
            month={month}
            employees={employees}
            days={roster.days}
            conflicts={roster.conflicts}
            brandProcesses={brandProcesses}
            view={view}
            podId={selectedPodId}
            brandId={selectedBrandId}
            processId={selectedProcessId}
            employeeId={selectedEmployeeId}
            holidays={holidays.map((holiday) => holiday.date)}
            canEdit={!isEmployee && roster.status === "DRAFT"}
          />
        )}
      </div>

      {view === "brand" &&
        selectedBrandId &&
        brandProcesses.length > 0 && (
          <BrandRuleSummary
            brandId={selectedBrandId}
            brandProcesses={brandProcesses}
            holidaySet={new Set(holidays.map((holiday) => holiday.date))}
          />
        )}

      {view === "pod" && role === AppRole.POD_LEAD && pods.length > 1 && (
        <p className="mt-3 text-xs text-muted-foreground">
          You can switch between {pods.length} managed pods using the pod
          selector above.
        </p>
      )}
    </>
  );
}

// -----------------------------------------------------------------------------
// Roster filters
// -----------------------------------------------------------------------------

function RosterFilter({
  year,
  month,
  workspace,
  view,
  pods,
  brands,
  processes,
  employees,
  selectedPodId,
  selectedBrandId,
  selectedProcessId,
  selectedEmployeeId,
}: {
  year: number;
  month: number;
  workspace: Workspace;
  view: View;
  pods: RosterBundle["pods"];
  brands: RosterBundle["brands"];
  processes: RosterBundle["processes"];
  employees: RosterBundle["employees"];
  selectedPodId?: string;
  selectedBrandId?: string;
  selectedProcessId?: string;
  selectedEmployeeId?: string;
}) {
  const options =
    view === "pod"
      ? pods.map((item) => ({ id: item.id, label: item.name }))
      : view === "brand"
        ? brands.map((item) => ({ id: item.id, label: item.name }))
        : view === "process"
          ? processes.map((item) => ({
              id: item.id,
              label: `${item.code} · ${item.name}`,
            }))
          : employees.map((item) => ({
              id: item.id,
              label: item.name,
            }));

  const name =
    view === "pod"
      ? "podId"
      : view === "brand"
        ? "brandId"
        : view === "process"
          ? "processId"
          : "employeeId";

  const selected =
    view === "pod"
      ? selectedPodId
      : view === "brand"
        ? selectedBrandId
        : view === "process"
          ? selectedProcessId
          : selectedEmployeeId;

  const label =
    view === "pod"
      ? "Pod"
      : view === "brand"
        ? "Brand"
        : view === "process"
          ? "Process"
          : "Employee";

  if (options.length === 0) {
    return (
      <Card className="mt-3 border-dashed shadow-none">
        <CardContent className="px-4 py-5">
          <p className="text-sm font-medium text-foreground">
            No {label.toLowerCase()}s available
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            There are currently no options available for this view.
          </p>
        </CardContent>
      </Card>
    );
  }

  const validSelected = options.some(
    (option) => option.id === selected
  );

  const defaultValue = validSelected ? selected : options[0].id;

  return (
    <form
      action="/roster"
      className="mt-3 flex flex-wrap items-end gap-3 rounded-xl border border-stone-200 bg-white px-4 py-3 shadow-sm"
    >
      <input type="hidden" name="year" value={year} />
      <input type="hidden" name="month" value={month} />
      <input type="hidden" name="workspace" value={workspace} />
      <input type="hidden" name="view" value={view} />

      <label className="text-xs font-medium text-muted-foreground">
        {label}
        <select
          key={`${view}-${defaultValue}`}
          name={name}
          defaultValue={defaultValue}
          required
          className="mt-1 block h-9 min-w-48 rounded-md border border-input bg-background px-3 text-sm text-foreground"
        >
          {options.map((option) => (
            <option key={option.id} value={option.id}>
              {option.label}
            </option>
          ))}
        </select>
      </label>

      <Button type="submit" size="sm">
        Apply view
      </Button>
    </form>
  );
}

// -----------------------------------------------------------------------------
// Calendar workspace
// -----------------------------------------------------------------------------

function CalendarWorkspace({
  year,
  month,
  holidays,
  roster,
  admin,
}: {
  year: number;
  month: number;
  holidays: RosterBundle["holidays"];
  roster: VisibleRoster | null;
  admin: boolean;
}) {
  if (!roster) {
    return (
      <EmptyRosterState
        title="No monthly roster yet"
        detail="Generate this month's roster to see holidays alongside daily staffing and coverage signals."
        admin={admin}
        year={year}
        month={month}
      />
    );
  }

  return (
    <section className="mt-6">
      <div className="mb-4">
        <h2 className="text-lg font-semibold text-foreground">
          Monthly calendar
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Holiday and coverage summary for {monthLabel(year, month)}.
        </p>
      </div>

      <MonthCalendar
        year={year}
        month={month}
        holidays={holidays.map((holiday) => ({
          date: holiday.date,
          name: holiday.name,
        }))}
        conflicts={roster.conflicts.map((conflict) => ({
          date: conflict.date,
          severity: conflict.severity,
        }))}
      />
    </section>
  );
}

// -----------------------------------------------------------------------------
// Conflict workspace
// -----------------------------------------------------------------------------

function ConflictWorkspace({
  year,
  month,
  roster,
  admin,
}: {
  year: number;
  month: number;
  roster: VisibleRoster | null;
  admin: boolean;
}) {
  return (
    <section className="mt-6">
      <div className="mb-4">
        <h2 className="text-lg font-semibold text-foreground">
          Conflict review
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Review coverage gaps and preference notes separately from the
          detailed schedule.
        </p>
      </div>

      {roster ? (
        <ConflictPanel conflicts={roster.conflicts} />
      ) : (
        <EmptyRosterState
          title="Nothing to review yet"
          detail="Conflict checks appear after a roster has been generated for this month."
          admin={admin}
          year={year}
          month={month}
        />
      )}

      {admin && roster?.status === "DRAFT" && (
        <form
          className="mt-5"
          action={publishRosterAction.bind(null, year, month)}
        >
          <Button type="submit">
            Publish roster
          </Button>
        </form>
      )}
    </section>
  );
}

// -----------------------------------------------------------------------------
// Availability changes workspace
// -----------------------------------------------------------------------------

function ChangesWorkspace({
  year,
  month,
  role,
  employeeId,
  employeeName,
  employees,
  requests,
}: {
  year: number;
  month: number;
  role: AppRole;
  employeeId: string | null;
  employeeName: string | null;
  employees: RosterEmployee[];
  requests: RosterWorkspaceProps["leaveRequests"];
}) {
  const isEmployee = role === AppRole.EMPLOYEE;

  return (
    <section className="mt-6 max-w-3xl">
      <div className="mb-4">
        <h2 className="text-lg font-semibold text-foreground">
          {isEmployee ? "My availability" : "Availability changes"}
        </h2>

        <p className="mt-1 text-sm text-muted-foreground">
          {isEmployee
            ? `Submit and track leave requests${employeeName ? ` for ${employeeName}` : ""}.`
            : "Review leave requests or record an operational availability change."}
        </p>
      </div>

      <LeaveRequestsPanel
        requests={requests}
        role={role}
        year={year}
        month={month}
        canRequest={Boolean(employeeId)}
      />

      {!isEmployee && (
        <div className="mt-5">
          <ChangeDemo
            year={year}
            month={month}
            employees={employees.map((employee) => ({
              id: employee.id,
              name: employee.name,
            }))}
          />
        </div>
      )}
    </section>
  );
}

// -----------------------------------------------------------------------------
// Empty state
// -----------------------------------------------------------------------------

function EmptyRosterState({
  title,
  detail,
  admin,
  year,
  month,
}: {
  title: string;
  detail: string;
  admin: boolean;
  year: number;
  month: number;
}) {
  return (
    <Card className="mt-6 rounded-xl border-dashed shadow-none">
      <CardContent className="px-5 py-12 text-center">
        <span className="mx-auto grid size-12 place-items-center rounded-xl bg-stone-100 text-stone-600">
          <CalendarDays className="size-5" />
        </span>

        <h3 className="mt-3 font-semibold text-foreground">
          {title}
        </h3>

        <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
          {detail}
        </p>

        {admin && (
          <div className="mt-4 flex justify-center">
            <GenerateButton year={year} month={month} />
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// -----------------------------------------------------------------------------
// Brand operating rules
// -----------------------------------------------------------------------------

function BrandRuleSummary({
  brandId,
  brandProcesses,
  holidaySet,
}: {
  brandId: string;
  brandProcesses: RosterBundle["brandProcesses"];
  holidaySet: Set<string>;
}) {
  const rows = brandProcesses.filter(
    (item) => item.brandId === brandId
  );

  if (rows.length === 0) return null;

  return (
    <Card className="mt-4 rounded-xl border-stone-200 shadow-sm">
      <CardContent className="p-4">
        <h3 className="font-semibold text-foreground">
          Operating rules · {rows[0].brand.name}
        </h3>

        <ul className="mt-3 space-y-3">
          {rows.map((row) => {
            const calendarDescription =
              row.calendarType === "ALWAYS_ON"
                ? "Operates every day"
                : row.calendarType === "HOLIDAYS_OFF"
                  ? "Closed on public holidays"
                  : "Closed on Sundays and public holidays";

            const assigneeNames = row.assignments
              .map((assignment) => assignment.employee.name)
              .filter(Boolean);

            return (
              <li
                key={row.id}
                className="border-b border-stone-100 pb-3 last:border-0 last:pb-0"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <strong className="text-sm text-foreground">
                    {row.process.name}
                  </strong>

                  <Badge
                    variant="secondary"
                    className={
                      row.isActive
                        ? "border-0 bg-emerald-100 text-emerald-700"
                        : "border-0 bg-stone-100 text-stone-600"
                    }
                  >
                    {row.isActive ? "Active" : "Inactive"}
                  </Badge>
                </div>

                <p className="mt-1 text-xs text-muted-foreground">
                  {calendarDescription}
                  {" · "}
                  Minimum staff: {row.minStaff}
                </p>

                <p className="mt-1 text-xs text-muted-foreground">
                  Assigned employees:{" "}
                  {assigneeNames.length > 0
                    ? assigneeNames.join(", ")
                    : "None"}
                </p>

                {holidaySet.size > 0 && (
                  <p className="mt-1 text-xs text-muted-foreground">
                    {row.calendarType === "ALWAYS_ON"
                      ? "Coverage is still required on public holidays."
                      : `${holidaySet.size} public holiday(s) in this month are excluded by this calendar policy.`}
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      </CardContent>
    </Card>
  );
}
