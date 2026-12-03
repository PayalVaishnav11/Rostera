import Link from "next/link";
import { Nav } from "@/components/Nav";
import { RosterGrid, Legend } from "@/components/RosterGrid";
import { ConflictPanel } from "@/components/ConflictPanel";
import { ChangeDemo } from "@/components/ChangeDemo";
import { GenerateButton } from "@/components/GenerateButton";
import { getRosterBundle } from "@/lib/roster-service";
import { monthLabel } from "@/lib/dates";
import { isOperatingDay } from "@/lib/scheduler";
import { publishRosterAction } from "@/app/actions";
import { MonthCalendar } from "@/components/MonthCalendar";
import { AppRole } from "@prisma/client";
import { canAccessEmployee, requireAppUser } from "@/lib/access";
import { LeaveRequestsPanel } from "@/components/LeaveRequestsPanel";
import { prisma } from "@/lib/db";
import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Clock3,
  LayoutGrid,
  UsersRound,
} from "lucide-react";

export const instant = false;

type Search = {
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
  searchParams: Promise<Search>;
}) {
  const appUser = await requireAppUser();
  const params = await searchParams;
  const year = Number(params.year || 2026);
  const month = Number(params.month || 12);
  const workspace = appUser.role === AppRole.EMPLOYEE && params.workspace === "conflicts"
    ? "schedule"
    : params.workspace || "schedule";
  const defaultView = appUser.role === AppRole.EMPLOYEE
    ? "employee"
    : appUser.role === AppRole.POD_LEAD
      ? "pod"
      : "company";
  const view = (params.view || defaultView) as
    | "company"
    | "pod"
    | "brand"
    | "process"
    | "employee";
  const allowedViews = appUser.role === AppRole.ADMIN
    ? [
      ["company", "Company", LayoutGrid],
      ["pod", "Pod", UsersRound],
      ["brand", "Brand", ClipboardList],
      ["process", "Process", Clock3],
      ["employee", "Employee", UsersRound],
    ] as const
    : appUser.role === AppRole.POD_LEAD
      ? [
        ["pod", "My pod", UsersRound],
        ["employee", "Employee", ClipboardList],
        ["brand", "Brand", LayoutGrid],
        ["process", "Process", Clock3],
      ] as const
      : [["employee", "My schedule", UsersRound]] as const;
  const effectiveView = allowedViews.some(([key]) => key === view) ? view : defaultView;

  const bundle = await getRosterBundle(year, month);
  const employees = bundle.employees.filter((employee) =>
    canAccessEmployee(appUser, employee),
  );
  const employeeIds = new Set(employees.map((employee) => employee.id));
  const leaveRequests = await prisma.leaveRequest.findMany({
    where: { employeeId: { in: [...employeeIds] } },
    include: { employee: { select: { name: true } } },
    orderBy: [{ status: "asc" }, { startDate: "asc" }],
  });
  const brandProcesses = bundle.brandProcesses.filter(
    (brandProcess) =>
      appUser.role === AppRole.ADMIN ||
      brandProcess.assignments.some((assignment) =>
        employeeIds.has(assignment.employee.id),
      ),
  );
  const brandProcessIds = new Set(brandProcesses.map((item) => item.id));
  const roster = bundle.roster
    ? {
      ...bundle.roster,
      days: bundle.roster.days.filter((day) => employeeIds.has(day.employeeId)),
      conflicts: bundle.roster.conflicts.filter(
        (conflict) =>
          appUser.role === AppRole.ADMIN ||
          Boolean(conflict.brandProcessId && brandProcessIds.has(conflict.brandProcessId)),
      ),
    }
    : null;
  const pods = bundle.pods.filter(
    (pod) => appUser.role === AppRole.ADMIN || employees.some((employee) => employee.podId === pod.id),
  );
  const brands = bundle.brands.filter((brand) =>
    brandProcesses.some((brandProcess) => brandProcess.brandId === brand.id),
  );
  const processes = bundle.processes.filter((process) =>
    brandProcesses.some((brandProcess) => brandProcess.processId === process.id),
  );
  const holidays = bundle.holidays;
  const hardConflictCount = roster?.conflicts.filter((conflict) => conflict.severity === "HARD").length ?? 0;
  const softConflictCount = roster?.conflicts.filter((conflict) => conflict.severity === "SOFT").length ?? 0;
  const roleTitle = appUser.role === AppRole.ADMIN
    ? "Company roster"
    : appUser.role === AppRole.POD_LEAD
      ? `${appUser.employee?.podId ? pods.find((pod) => pod.id === appUser.employee?.podId)?.name ?? "Pod" : "Pod"} roster`
      : "My roster";

  const holidaySet = new Set(holidays.map((h) => h.date));
  const q = new URLSearchParams({
    year: String(year),
    month: String(month),
  });

  return (
    <div className="min-h-screen bg-[#f3efe7]">
      <Nav current="/roster" role={appUser.role} />
      <main className="mx-auto max-w-[1600px] px-4 py-6 lg:ml-64 lg:px-6 lg:py-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-teal-800">
              <form action="/roster" className="flex items-end gap-2 rounded-lg border border-stone-200 bg-white p-2">
                <input type="hidden" name="workspace" value={workspace} />
                <input type="hidden" name="view" value={effectiveView} />
                {params.podId && <input type="hidden" name="podId" value={params.podId} />}
                {params.brandId && <input type="hidden" name="brandId" value={params.brandId} />}
                {params.processId && <input type="hidden" name="processId" value={params.processId} />}
                {params.employeeId && <input type="hidden" name="employeeId" value={params.employeeId} />}
                <label className="text-[10px] font-medium text-stone-500">
                  Year
                  <input name="year" type="number" min="2020" max="2100" defaultValue={year} className="mt-0.5 block w-20 rounded-md border border-stone-300 px-2 py-1.5 text-xs text-stone-900" />
                </label>
                <label className="text-[10px] font-medium text-stone-500">
                  Month
                  <select name="month" defaultValue={month} className="mt-0.5 block rounded-md border border-stone-300 px-2 py-1.5 text-xs text-stone-900">
                    {Array.from({ length: 12 }, (_, index) => index + 1).map((value) => (
                      <option key={value} value={value}>{monthLabel(year, value).split(" ")[0]}</option>
                    ))}
                  </select>
                </label>
                <button className="rounded-md bg-stone-100 px-2.5 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-200">Go</button>
              </form>
              <CalendarDays className="h-4 w-4" />
              {roleTitle}
            </div>
            <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-stone-900">
              {monthLabel(year, month)}
            </h1>
            <p className="mt-1 text-sm text-stone-600">
              {roster
                ? `${roster.status.toLowerCase()} roster · ${employees.length} ${employees.length === 1 ? "employee" : "employees"} in view`
                : "No roster generated for this month yet."}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {appUser.role === AppRole.ADMIN && (
              <GenerateButton year={year} month={month} />
            )}
            {roster && appUser.role === AppRole.ADMIN && (
              <a
                href={`/api/export?year=${year}&month=${month}`}
                className="rounded border border-stone-300 bg-white px-3 py-2 text-sm text-stone-800 hover:bg-stone-50"
              >
                Export CSV
              </a>
            )}
          </div>
        </div>

        <div className="mt-5 grid gap-2 sm:grid-cols-3">
          <RosterSummary
            icon={roster ? <CheckCircle2 className="h-4 w-4" /> : <CalendarDays className="h-4 w-4" />}
            label="Roster status"
            value={roster ? roster.status : "Not generated"}
            detail={roster ? `${roster.days.length} daily entries` : "Generate the month to begin review"}
            tone={roster ? "teal" : "stone"}
          />
          <RosterSummary
            icon={<AlertTriangle className="h-4 w-4" />}
            label="Hard coverage gaps"
            value={String(hardConflictCount)}
            detail={hardConflictCount ? "Action required before publishing" : "No required coverage gaps"}
            tone={hardConflictCount ? "rose" : "green"}
          />
          <RosterSummary
            icon={<Clock3 className="h-4 w-4" />}
            label="Preference notes"
            value={String(softConflictCount)}
            detail="Weekly-off preferences deferred for coverage"
            tone={softConflictCount ? "amber" : "stone"}
          />
        </div>

        <nav aria-label="Roster sections" className="mt-5 flex gap-1 overflow-x-auto rounded-xl border border-stone-200 bg-white p-1 shadow-sm">
          {([
            ["schedule", "Schedule", LayoutGrid],
            ["calendar", "Calendar", CalendarDays],
            ["conflicts", "Conflicts", AlertTriangle],
            ["changes", appUser.role === AppRole.EMPLOYEE ? "My requests" : "Changes", Clock3],
          ] as const)
            .filter(([key]) => appUser.role !== AppRole.EMPLOYEE || key !== "conflicts")
            .map(([key, label, Icon]) => (
              <Link
                key={key}
                href={`/roster?${q.toString()}&workspace=${key}&view=${effectiveView}`}
                className={`inline-flex shrink-0 items-center gap-2 rounded-lg px-3.5 py-2.5 text-sm font-medium transition ${workspace === key
                  ? "bg-teal-800 text-white shadow-sm"
                  : "text-stone-600 hover:bg-stone-100 hover:text-stone-900"}`}
              >
                <Icon className="h-4 w-4" />
                {label}
                {key === "conflicts" && hardConflictCount > 0 && (
                  <span className={`rounded-full px-1.5 py-0.5 text-[10px] ${workspace === key ? "bg-white/20 text-white" : "bg-rose-100 text-rose-800"}`}>
                    {hardConflictCount}
                  </span>
                )}
              </Link>
            ))}
        </nav>

        {workspace === "schedule" && (
          <>
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-2">
                {allowedViews.map(([key, label, Icon]) => (
                  <Link
                    key={key}
                    href={`/roster?${q.toString()}&workspace=schedule&view=${key}`}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold ${effectiveView === key
                      ? "bg-stone-900 text-white"
                      : "border border-stone-200 bg-white text-stone-600 hover:bg-stone-50"}`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    {label}
                  </Link>
                ))}
              </div>
              {roster && appUser.role !== AppRole.EMPLOYEE && (
                <span className="text-xs text-stone-500">Select a day cell to edit availability{appUser.role === AppRole.POD_LEAD ? " for your pod" : ""}.</span>
              )}
            </div>

            {effectiveView !== "company" && !(appUser.role === AppRole.EMPLOYEE && effectiveView === "employee") && (
              <RosterFilter
                year={year}
                month={month}
                workspace={workspace}
                view={effectiveView}
                pods={pods}
                brands={brands}
                processes={processes}
                employees={employees}
                selectedPodId={appUser.role === AppRole.POD_LEAD ? appUser.employee?.podId ?? undefined : params.podId}
                selectedBrandId={params.brandId}
                selectedProcessId={params.processId}
                selectedEmployeeId={appUser.role === AppRole.EMPLOYEE ? appUser.employeeId ?? undefined : params.employeeId}
                podLocked={appUser.role === AppRole.POD_LEAD}
              />
            )}

            <div className="mt-4">
              <Legend />
            </div>

            {holidays.length > 0 && (
              <p className="mt-2 text-xs text-stone-500">
                Public holidays:{" "}
                {holidays.map((h) => `${h.date} (${h.name})`).join(", ")}
              </p>
            )}

            <div className="mt-4">
              {roster ? (
                <RosterGrid
                  year={year}
                  month={month}
                  employees={employees}
                  days={roster.days}
                  conflicts={roster.conflicts}
                  brandProcesses={brandProcesses}
                  view={effectiveView}
                  podId={appUser.role === AppRole.POD_LEAD ? appUser.employee?.podId ?? undefined : params.podId || pods[0]?.id}
                  brandId={params.brandId || brands[0]?.id}
                  processId={params.processId || processes[0]?.id}
                  employeeId={appUser.role === AppRole.EMPLOYEE ? appUser.employeeId ?? undefined : params.employeeId || employees[0]?.id}
                  holidays={holidays.map((h) => h.date)}
                  canEdit={appUser.role !== AppRole.EMPLOYEE}
                />
              ) : (
                <EmptyRosterState
                  title="No schedule generated for this month"
                  detail={appUser.role === AppRole.ADMIN
                    ? "Generate a draft roster to inspect daily assignments and coverage."
                    : "Ask your company admin to generate this month’s roster. It will appear here when ready."}
                  admin={appUser.role === AppRole.ADMIN}
                  year={year}
                  month={month}
                />
              )}
            </div>

            {view === "brand" && (params.brandId || brands[0]) && (
              <BrandRuleSummary
                brandId={params.brandId || brands[0].id}
                brandProcesses={brandProcesses}
                holidaySet={holidaySet}
              />
            )}
          </>
        )}

        {workspace === "calendar" && roster && (
          <section className="mt-6">
            <div className="mb-4">
              <h2 className="text-lg font-semibold text-stone-900">Monthly calendar</h2>
              <p className="mt-1 text-sm text-stone-500">Holiday and coverage summary for {monthLabel(year, month)}.</p>
            </div>
            <MonthCalendar
              year={year}
              month={month}
              holidays={holidays.map((holiday) => ({ date: holiday.date, name: holiday.name }))}
              conflicts={roster.conflicts.map((conflict) => ({ date: conflict.date, severity: conflict.severity }))}
            />
          </section>
        )}

        {workspace === "calendar" && !roster && (
          <EmptyRosterState title="No monthly roster yet" detail="Generate this month’s roster to see holidays alongside daily staffing and coverage signals." admin={appUser.role === AppRole.ADMIN} year={year} month={month} />
        )}

        {workspace === "conflicts" && (
          <section className="mt-6">
            <div className="mb-4">
              <h2 className="text-lg font-semibold text-stone-900">Conflict review</h2>
              <p className="mt-1 text-sm text-stone-500">Review coverage gaps and preference notes separately from the detailed schedule.</p>
            </div>
            {roster ? (
              <ConflictPanel conflicts={roster.conflicts} />
            ) : (
              <EmptyRosterState title="Nothing to review yet" detail="Conflict checks appear after a roster has been generated for this month." admin={appUser.role === AppRole.ADMIN} year={year} month={month} />
            )}
            {appUser.role === AppRole.ADMIN && roster && roster.status === "DRAFT" && (
              <form
                className="mt-5"
                action={async () => {
                  "use server";
                  await publishRosterAction(year, month);
                }}
              >
                <button className="rounded-lg bg-teal-800 px-4 py-2.5 text-sm font-medium text-white hover:bg-teal-900">
                  Publish roster
                </button>
              </form>
            )}
          </section>
        )}

        {workspace === "changes" && (
          <section className="mt-6 max-w-3xl">
            <div className="mb-4">
              <h2 className="text-lg font-semibold text-stone-900">Apply a change</h2>
              <p className="mt-1 text-sm text-stone-500">Update availability and revalidate the roster without leaving the schedule workspace.</p>
            </div>
            <LeaveRequestsPanel
              requests={leaveRequests}
              role={appUser.role}
              year={year}
              month={month}
            />
            {appUser.role === AppRole.EMPLOYEE ? (
              null
            ) : (
              <ChangeDemo
                year={year}
                month={month}
                employees={employees.map((e) => ({ id: e.id, name: e.name }))}
              />
            )}
          </section>
        )}
      </main>
    </div>
  );
}

function RosterSummary({
  icon,
  label,
  value,
  detail,
  tone,
}: {
  icon: React.ReactNode;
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
    <article className="flex items-center gap-3 rounded-xl border border-stone-200 bg-white px-4 py-3 shadow-sm">
      <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg ${tones[tone]}`}>
        {icon}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-medium text-stone-500">{label}</p>
        <p className="mt-0.5 truncate text-sm font-semibold text-stone-900">{value}</p>
        <p className="mt-0.5 truncate text-[10px] text-stone-500">{detail}</p>
      </div>
    </article>
  );
}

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
  podLocked,
}: {
  year: number;
  month: number;
  workspace: string;
  view: "company" | "pod" | "brand" | "process" | "employee";
  pods: Array<{ id: string; name: string }>;
  brands: Array<{ id: string; name: string }>;
  processes: Array<{ id: string; name: string; code: string }>;
  employees: Array<{ id: string; name: string }>;
  selectedPodId?: string;
  selectedBrandId?: string;
  selectedProcessId?: string;
  selectedEmployeeId?: string;
  podLocked: boolean;
}) {
  const options = view === "pod"
    ? pods.map((item) => ({ id: item.id, label: item.name }))
    : view === "brand"
      ? brands.map((item) => ({ id: item.id, label: item.name }))
      : view === "process"
        ? processes.map((item) => ({ id: item.id, label: `${item.code} · ${item.name}` }))
        : employees.map((item) => ({ id: item.id, label: item.name }));
  const name = view === "pod"
    ? "podId"
    : view === "brand"
      ? "brandId"
      : view === "process"
        ? "processId"
        : "employeeId";
  const selected = view === "pod"
    ? selectedPodId
    : view === "brand"
      ? selectedBrandId
      : view === "process"
        ? selectedProcessId
        : selectedEmployeeId;
  const label = view === "pod"
    ? "Pod"
    : view === "brand"
      ? "Brand"
      : view === "process"
        ? "Process"
        : "Employee";

  return (
    <form action="/roster" className="mt-3 flex flex-wrap items-end gap-2 rounded-lg border border-stone-200 bg-white px-3 py-2.5">
      <input type="hidden" name="year" value={year} />
      <input type="hidden" name="month" value={month} />
      <input type="hidden" name="workspace" value={workspace} />
      <input type="hidden" name="view" value={view} />
      {view === "pod" && podLocked ? (
        <>
          <input type="hidden" name="podId" value={selectedPodId ?? ""} />
          <div className="pb-1">
            <p className="text-[10px] font-medium uppercase tracking-wide text-stone-500">Pod scope</p>
            <p className="mt-0.5 text-sm font-semibold text-stone-800">{pods.find((item) => item.id === selectedPodId)?.name ?? "Your pod"}</p>
          </div>
        </>
      ) : (
        <label className="text-[10px] font-medium uppercase tracking-wide text-stone-500">
          {label}
          <select name={name} defaultValue={selected || options[0]?.id} className="mt-1 block min-w-48 rounded-md border border-stone-300 bg-white px-3 py-2 text-sm normal-case tracking-normal text-stone-800">
            {options.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
          </select>
        </label>
      )}
      <button className="rounded-md bg-stone-900 px-3.5 py-2 text-sm font-medium text-white hover:bg-stone-800">Apply view</button>
    </form>
  );
}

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
    <div className="mt-6 rounded-xl border border-dashed border-stone-300 bg-white px-5 py-12 text-center">
      <span className="mx-auto grid h-11 w-11 place-items-center rounded-xl bg-stone-100 text-stone-600">
        <CalendarDays className="h-5 w-5" />
      </span>
      <h3 className="mt-3 font-semibold text-stone-900">{title}</h3>
      <p className="mx-auto mt-1 max-w-md text-sm text-stone-600">{detail}</p>
      {admin && <div className="mt-4 flex justify-center"><GenerateButton year={year} month={month} /></div>}
    </div>
  );
}

function BrandRuleSummary({
  brandId,
  brandProcesses,
  holidaySet,
}: {
  brandId: string;
  brandProcesses: Awaited<ReturnType<typeof getRosterBundle>>["brandProcesses"];
  holidaySet: Set<string>;
}) {
  const rows = brandProcesses.filter((bp) => bp.brandId === brandId);
  if (rows.length === 0) return null;
  return (
    <div className="mt-4 rounded-lg border border-stone-200 bg-white p-4 text-sm shadow-sm">
      <h3 className="font-semibold text-stone-900">
        Operating rules · {rows[0].brand.name}
      </h3>
      <ul className="mt-2 space-y-1 text-stone-700">
        {rows.map((bp) => (
          <li key={bp.id}>
            <strong>{bp.process.name}</strong>:{" "}
            {bp.calendarType.replaceAll("_", " ").toLowerCase()}, min staff{" "}
            {bp.minStaff}, assignees:{" "}
            {bp.assignments.map((a) => a.employee.name).join(", ") || "none"}
            {bp.calendarType === "ALWAYS_ON" &&
              holidaySet.size > 0 &&
              ` · still requires coverage on holidays (${[...holidaySet].join(", ")})`}
            {bp.calendarType !== "ALWAYS_ON" &&
              holidaySet.size > 0 &&
              ` · no coverage required on holidays`}
            {bp.calendarType === "SUNDAY_AND_HOLIDAYS_OFF" &&
              ` · Sundays off (e.g. ${isOperatingDay("2026-12-06", bp.calendarType, holidaySet) ? "open" : "closed"} on 2026-12-06)`}
          </li>
        ))}
      </ul>
    </div>
  );
}
