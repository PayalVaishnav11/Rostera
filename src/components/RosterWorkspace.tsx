import Link from "next/link";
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
import { ConflictPanel } from "@/components/ConflictPanel";
import { ChangeDemo } from "@/components/ChangeDemo";
import { GenerateButton } from "@/components/GenerateButton";
import { LeaveRequestsPanel } from "@/components/LeaveRequestsPanel";
import { MonthCalendar } from "@/components/MonthCalendar";
import { Legend, RosterGrid } from "@/components/RosterGrid";
import { publishRosterAction } from "@/app/actions";
import { monthLabel } from "@/lib/dates";
import { getRosterBundle } from "@/lib/roster-service";
import { isOperatingDay } from "@/lib/scheduler";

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
    employee: { name: string };
};

type Workspace = "schedule" | "calendar" | "conflicts" | "changes";
type View = "company" | "pod" | "brand" | "process" | "employee";

export type RosterWorkspaceProps = {
    role: AppRole;
    employeeName: string | null;
    employeeId: string | null;
    employeePodId: string | null;
    year: number;
    month: number;
    workspace: Workspace;
    view: View;
    params: { podId?: string; brandId?: string; processId?: string; employeeId?: string };
    roster: VisibleRoster | null;
    employees: RosterEmployee[];
    pods: RosterBundle["pods"];
    brands: RosterBundle["brands"];
    processes: RosterBundle["processes"];
    brandProcesses: RosterBundle["brandProcesses"];
    holidays: RosterBundle["holidays"];
    leaveRequests: LeaveRequestWithEmployee[];
};

export function RosterWorkspace(props: RosterWorkspaceProps) {
    const {
        role, employeeName, employeePodId, year, month, workspace, view,
        params, roster, employees, pods, holidays, leaveRequests,
    } = props;
    const admin = role === AppRole.ADMIN;
    const isEmployee = role === AppRole.EMPLOYEE;
    const allowedViews = admin
        ? [["company", "Company", LayoutGrid], ["pod", "Pod", UsersRound], ["brand", "Brand", ClipboardList], ["process", "Process", Clock3], ["employee", "Employee", UsersRound]] as const
        : role === AppRole.POD_LEAD
            ? [["pod", "My pod", UsersRound], ["employee", "Employee", ClipboardList], ["brand", "Brand", LayoutGrid], ["process", "Process", Clock3]] as const
            : [["employee", "My schedule", UsersRound]] as const;
    const effectiveView = allowedViews.some(([key]) => key === view) ? view : isEmployee ? "employee" : role === AppRole.POD_LEAD ? "pod" : "company";
    const hardCount = roster?.conflicts.filter((conflict) => conflict.severity === "HARD").length ?? 0;
    const softCount = roster?.conflicts.filter((conflict) => conflict.severity === "SOFT").length ?? 0;
    const roleTitle = admin ? "Company roster" : role === AppRole.POD_LEAD ? `${pods.find((pod) => pod.id === employeePodId)?.name ?? "Pod"} roster` : "My roster";
    const query = new URLSearchParams({ year: String(year), month: String(month) });
    for (const [key, value] of Object.entries(params)) if (value) query.set(key, value);

    return (
        <main className="mx-auto max-w-[1600px] px-4 py-6 lg:ml-64 lg:px-6 lg:py-7">
            <RosterHeader roleTitle={roleTitle} year={year} month={month} role={role} workspace={workspace} view={effectiveView} params={params} roster={roster} employeeCount={employees.length} />
            <RosterMetrics roster={roster} employeeCount={employees.length} hardCount={hardCount} softCount={softCount} />

            <nav aria-label="Roster sections" className="mt-5 flex gap-1 overflow-x-auto rounded-xl border border-stone-200 bg-white p-1 shadow-sm">
                {([
                    ["schedule", "Schedule", LayoutGrid],
                    ["calendar", "Calendar", CalendarDays],
                    ["conflicts", "Conflicts", AlertTriangle],
                    ["changes", isEmployee ? "My requests" : "Changes", Clock3],
                ] as const).filter(([key]) => !isEmployee || key !== "conflicts").map(([key, label, Icon]) => (
                    <Link key={key} href={`/roster?${query.toString()}&workspace=${key}&view=${effectiveView}`} className={`inline-flex shrink-0 items-center gap-2 rounded-lg px-3.5 py-2.5 text-sm font-medium transition ${workspace === key ? "bg-teal-800 text-white shadow-sm" : "text-stone-600 hover:bg-stone-100 hover:text-stone-900"}`}>
                        <Icon className="h-4 w-4" />{label}
                        {key === "conflicts" && hardCount > 0 && <span className={`rounded-full px-1.5 py-0.5 text-[10px] ${workspace === key ? "bg-white/20 text-white" : "bg-rose-100 text-rose-800"}`}>{hardCount}</span>}
                    </Link>
                ))}
            </nav>

            {workspace === "schedule" && (
                <ScheduleWorkspace {...props} view={effectiveView} query={query} />
            )}
            {workspace === "calendar" && (
                <CalendarWorkspace year={year} month={month} holidays={holidays} roster={roster} admin={admin} />
            )}
            {workspace === "conflicts" && !isEmployee && (
                <ConflictWorkspace year={year} month={month} roster={roster} admin={admin} />
            )}
            {workspace === "changes" && (
                <ChangesWorkspace year={year} month={month} role={role} employeeId={props.employeeId} employeeName={employeeName} employees={employees} requests={leaveRequests} />
            )}
        </main>
    );
}

function RosterHeader({ roleTitle, year, month, role, workspace, view, params, roster, employeeCount }: {
    roleTitle: string; year: number; month: number; role: AppRole; workspace: Workspace; view: View;
    params: RosterWorkspaceProps["params"]; roster: VisibleRoster | null; employeeCount: number;
}) {
    return (
        <header className="flex flex-wrap items-start justify-between gap-4">
            <div>
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-teal-800"><CalendarDays className="h-4 w-4" />{roleTitle}</div>
                <h1 className="mt-1.5 text-2xl font-semibold tracking-tight text-stone-900">{monthLabel(year, month)}</h1>
                <p className="mt-1 text-sm text-stone-600">{roster ? `${roster.status.toLowerCase()} roster · ${employeeCount} ${employeeCount === 1 ? "employee" : "employees"} in view` : "No roster generated for this month yet."}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
                <MonthForm year={year} month={month} workspace={workspace} view={view} params={params} />
                {role === AppRole.ADMIN && <GenerateButton year={year} month={month} />}
                {roster && role === AppRole.ADMIN && <a href={`/api/export?year=${year}&month=${month}`} className="rounded-lg border border-stone-300 bg-white px-3 py-2.5 text-sm font-medium text-stone-800 hover:bg-stone-50">Export CSV</a>}
            </div>
        </header>
    );
}

function MonthForm({ year, month, workspace, view, params }: { year: number; month: number; workspace: Workspace; view: View; params: RosterWorkspaceProps["params"] }) {
    return (
        <form action="/roster" className="flex items-end gap-2 rounded-lg border border-stone-200 bg-white p-2">
            <input type="hidden" name="workspace" value={workspace} /><input type="hidden" name="view" value={view} />
            {Object.entries(params).map(([key, value]) => value && <input key={key} type="hidden" name={key} value={value} />)}
            <label className="text-[10px] font-medium text-stone-500">Year<input name="year" type="number" min="2020" max="2100" defaultValue={year} className="mt-0.5 block w-20 rounded-md border border-stone-300 px-2 py-1.5 text-xs text-stone-900" /></label>
            <label className="text-[10px] font-medium text-stone-500">Month<select name="month" defaultValue={month} className="mt-0.5 block rounded-md border border-stone-300 px-2 py-1.5 text-xs text-stone-900">{Array.from({ length: 12 }, (_, index) => index + 1).map((value) => <option key={value} value={value}>{monthLabel(year, value).split(" ")[0]}</option>)}</select></label>
            <button className="rounded-md bg-stone-100 px-2.5 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-200">Go</button>
        </form>
    );
}

function RosterMetrics({ roster, employeeCount, hardCount, softCount }: { roster: VisibleRoster | null; employeeCount: number; hardCount: number; softCount: number }) {
    const count = roster?.days.length ?? 0;
    return (
        <div className="mt-5 grid gap-2 sm:grid-cols-3">
            <SummaryCard icon={roster ? <CheckCircle2 className="h-4 w-4" /> : <CalendarDays className="h-4 w-4" />} label="Roster status" value={roster ? roster.status : "Not generated"} detail={roster ? `${count} daily entries · ${employeeCount} people` : "Generate the month to begin review"} tone={roster ? "teal" : "stone"} />
            <SummaryCard icon={<AlertTriangle className="h-4 w-4" />} label="Hard coverage gaps" value={String(hardCount)} detail={hardCount ? "Action required before publishing" : "No required coverage gaps"} tone={hardCount ? "rose" : "green"} />
            <SummaryCard icon={<Clock3 className="h-4 w-4" />} label="Preference notes" value={String(softCount)} detail="Weekly-off preferences deferred for coverage" tone={softCount ? "amber" : "stone"} />
        </div>
    );
}

function SummaryCard({ icon, label, value, detail, tone }: { icon: React.ReactNode; label: string; value: string; detail: string; tone: "teal" | "rose" | "green" | "amber" | "stone" }) {
    const tones = { teal: "bg-teal-50 text-teal-800", rose: "bg-rose-50 text-rose-800", green: "bg-emerald-50 text-emerald-800", amber: "bg-amber-50 text-amber-900", stone: "bg-stone-100 text-stone-700" };
    return <article className="flex items-center gap-3 rounded-xl border border-stone-200 bg-white px-4 py-3 shadow-sm"><span className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg ${tones[tone]}`}>{icon}</span><div className="min-w-0 flex-1"><p className="text-[11px] font-medium text-stone-500">{label}</p><p className="mt-0.5 truncate text-sm font-semibold text-stone-900">{value}</p><p className="mt-0.5 truncate text-[10px] text-stone-500">{detail}</p></div></article>;
}

function ScheduleWorkspace(props: RosterWorkspaceProps & { view: View; query: URLSearchParams }) {
    const { role, year, month, workspace, view, query, roster, employees, pods, brands, processes, brandProcesses, holidays, params, employeePodId, employeeId } = props;
    const views = role === AppRole.ADMIN
        ? [["company", "Company", LayoutGrid], ["pod", "Pod", UsersRound], ["brand", "Brand", ClipboardList], ["process", "Process", Clock3], ["employee", "Employee", UsersRound]] as const
        : role === AppRole.POD_LEAD
            ? [["pod", "My pod", UsersRound], ["employee", "Employee", ClipboardList], ["brand", "Brand", LayoutGrid], ["process", "Process", Clock3]] as const
            : [["employee", "My schedule", UsersRound]] as const;
    const selectedPodId = role === AppRole.POD_LEAD ? employeePodId ?? undefined : params.podId;

    return (
        <>
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3"><div className="flex flex-wrap gap-2">{views.map(([key, label, Icon]) => <Link key={key} href={`/roster?${query.toString()}&workspace=schedule&view=${key}`} className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold ${view === key ? "bg-stone-900 text-white" : "border border-stone-200 bg-white text-stone-600 hover:bg-stone-50"}`}><Icon className="h-3.5 w-3.5" />{label}</Link>)}</div>{roster && role !== AppRole.EMPLOYEE && <span className="text-xs text-stone-500">Select a day cell to edit availability{role === AppRole.POD_LEAD ? " for your pod" : ""}.</span>}</div>
            {view !== "company" && !(role === AppRole.EMPLOYEE && view === "employee") && <RosterFilter year={year} month={month} workspace={workspace} view={view} pods={pods} brands={brands} processes={processes} employees={employees} selectedPodId={selectedPodId} selectedBrandId={params.brandId} selectedProcessId={params.processId} selectedEmployeeId={role === AppRole.EMPLOYEE ? employeeId ?? undefined : params.employeeId} podLocked={role === AppRole.POD_LEAD} />}
            <div className="mt-4"><Legend /></div>
            {holidays.length > 0 && <p className="mt-2 text-xs text-stone-500">Public holidays: {holidays.map((holiday) => `${holiday.date} (${holiday.name})`).join(", ")}</p>}
            <div className="mt-4">{roster ? <RosterGrid year={year} month={month} employees={employees} days={roster.days} conflicts={roster.conflicts} brandProcesses={brandProcesses} view={view} podId={selectedPodId || pods[0]?.id} brandId={params.brandId || brands[0]?.id} processId={params.processId || processes[0]?.id} employeeId={role === AppRole.EMPLOYEE ? employeeId ?? undefined : params.employeeId || employees[0]?.id} holidays={holidays.map((holiday) => holiday.date)} canEdit={role !== AppRole.EMPLOYEE} /> : <EmptyRosterState title="No schedule generated for this month" detail={role === AppRole.ADMIN ? "Generate a draft roster to inspect daily assignments and coverage." : "Ask your company admin to generate this month’s roster. It will appear here when ready."} admin={role === AppRole.ADMIN} year={year} month={month} />}</div>
            {view === "brand" && (params.brandId || brands[0]) && <BrandRuleSummary brandId={params.brandId || brands[0].id} brandProcesses={brandProcesses} holidaySet={new Set(holidays.map((holiday) => holiday.date))} />}
        </>
    );
}

function CalendarWorkspace({ year, month, holidays, roster, admin }: { year: number; month: number; holidays: RosterBundle["holidays"]; roster: VisibleRoster | null; admin: boolean }) {
    return roster ? <section className="mt-6"><div className="mb-4"><h2 className="text-lg font-semibold text-stone-900">Monthly calendar</h2><p className="mt-1 text-sm text-stone-500">Holiday and coverage summary for {monthLabel(year, month)}.</p></div><MonthCalendar year={year} month={month} holidays={holidays.map((holiday) => ({ date: holiday.date, name: holiday.name }))} conflicts={roster.conflicts.map((conflict) => ({ date: conflict.date, severity: conflict.severity }))} /></section> : <EmptyRosterState title="No monthly roster yet" detail="Generate this month’s roster to see holidays alongside daily staffing and coverage signals." admin={admin} year={year} month={month} />;
}

function ConflictWorkspace({ year, month, roster, admin }: { year: number; month: number; roster: VisibleRoster | null; admin: boolean }) {
    async function publish() {
        "use server";
        await publishRosterAction(year, month);
    }
    return <section className="mt-6"><div className="mb-4"><h2 className="text-lg font-semibold text-stone-900">Conflict review</h2><p className="mt-1 text-sm text-stone-500">Review coverage gaps and preference notes separately from the detailed schedule.</p></div>{roster ? <ConflictPanel conflicts={roster.conflicts} /> : <EmptyRosterState title="Nothing to review yet" detail="Conflict checks appear after a roster has been generated for this month." admin={admin} year={year} month={month} />}{admin && roster?.status === "DRAFT" && <form className="mt-5" action={publish}><button className="rounded-lg bg-teal-800 px-4 py-2.5 text-sm font-medium text-white hover:bg-teal-900">Publish roster</button></form>}</section>;
}

function ChangesWorkspace({ year, month, role, employeeId, employeeName, employees, requests }: { year: number; month: number; role: AppRole; employeeId: string | null; employeeName: string | null; employees: RosterEmployee[]; requests: RosterWorkspaceProps["leaveRequests"] }) {
    return <section className="mt-6 max-w-3xl"><div className="mb-4"><h2 className="text-lg font-semibold text-stone-900">{role === AppRole.EMPLOYEE ? "My availability" : "Availability changes"}</h2><p className="mt-1 text-sm text-stone-500">{role === AppRole.EMPLOYEE ? `Submit and track leave requests${employeeName ? ` for ${employeeName}` : ""}.` : "Review leave requests or record an operational availability change."}</p></div><LeaveRequestsPanel requests={requests} role={role} year={year} month={month} canRequest={Boolean(employeeId)} />{role !== AppRole.EMPLOYEE && <div className="mt-5"><ChangeDemo year={year} month={month} employees={employees.map((employee) => ({ id: employee.id, name: employee.name }))} /></div>}</section>;
}

function RosterFilter({ year, month, workspace, view, pods, brands, processes, employees, selectedPodId, selectedBrandId, selectedProcessId, selectedEmployeeId, podLocked }: { year: number; month: number; workspace: string; view: View; pods: RosterBundle["pods"]; brands: RosterBundle["brands"]; processes: RosterBundle["processes"]; employees: RosterBundle["employees"]; selectedPodId?: string; selectedBrandId?: string; selectedProcessId?: string; selectedEmployeeId?: string; podLocked: boolean }) {
    const options = view === "pod" ? pods.map((item) => ({ id: item.id, label: item.name })) : view === "brand" ? brands.map((item) => ({ id: item.id, label: item.name })) : view === "process" ? processes.map((item) => ({ id: item.id, label: `${item.code} · ${item.name}` })) : employees.map((item) => ({ id: item.id, label: item.name }));
    const name = view === "pod" ? "podId" : view === "brand" ? "brandId" : view === "process" ? "processId" : "employeeId";
    const selected = view === "pod" ? selectedPodId : view === "brand" ? selectedBrandId : view === "process" ? selectedProcessId : selectedEmployeeId;
    const label = view === "pod" ? "Pod" : view === "brand" ? "Brand" : view === "process" ? "Process" : "Employee";
    return <form action="/roster" className="mt-3 flex flex-wrap items-end gap-2 rounded-lg border border-stone-200 bg-white px-3 py-2.5"><input type="hidden" name="year" value={year} /><input type="hidden" name="month" value={month} /><input type="hidden" name="workspace" value={workspace} /><input type="hidden" name="view" value={view} />{view === "pod" && podLocked ? <><input type="hidden" name="podId" value={selectedPodId ?? ""} /><div className="pb-1"><p className="text-[10px] font-medium uppercase tracking-wide text-stone-500">Pod scope</p><p className="mt-0.5 text-sm font-semibold text-stone-800">{pods.find((item) => item.id === selectedPodId)?.name ?? "Your pod"}</p></div></> : <label className="text-[10px] font-medium uppercase tracking-wide text-stone-500">{label}<select name={name} defaultValue={selected || options[0]?.id} className="mt-1 block min-w-48 rounded-md border border-stone-300 bg-white px-3 py-2 text-sm normal-case tracking-normal text-stone-800">{options.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}</select></label>}<button className="rounded-md bg-stone-900 px-3.5 py-2 text-sm font-medium text-white hover:bg-stone-800">Apply view</button></form>;
}

function EmptyRosterState({ title, detail, admin, year, month }: { title: string; detail: string; admin: boolean; year: number; month: number }) {
    return <div className="mt-6 rounded-xl border border-dashed border-stone-300 bg-white px-5 py-12 text-center"><span className="mx-auto grid h-11 w-11 place-items-center rounded-xl bg-stone-100 text-stone-600"><CalendarDays className="h-5 w-5" /></span><h3 className="mt-3 font-semibold text-stone-900">{title}</h3><p className="mx-auto mt-1 max-w-md text-sm text-stone-600">{detail}</p>{admin && <div className="mt-4 flex justify-center"><GenerateButton year={year} month={month} /></div>}</div>;
}

function BrandRuleSummary({ brandId, brandProcesses, holidaySet }: { brandId: string; brandProcesses: RosterBundle["brandProcesses"]; holidaySet: Set<string> }) {
    const rows = brandProcesses.filter((item) => item.brandId === brandId);
    if (!rows.length) return null;
    return <div className="mt-4 rounded-lg border border-stone-200 bg-white p-4 text-sm shadow-sm"><h3 className="font-semibold text-stone-900">Operating rules · {rows[0].brand.name}</h3><ul className="mt-2 space-y-1 text-stone-700">{rows.map((row) => <li key={row.id}><strong>{row.process.name}</strong>: {row.calendarType.replaceAll("_", " ").toLowerCase()}, min staff {row.minStaff}, assignees: {row.assignments.map((assignment) => assignment.employee.name).join(", ") || "none"}{row.calendarType === "ALWAYS_ON" && holidaySet.size > 0 && ` · still requires coverage on holidays (${[...holidaySet].join(", ")})`}{row.calendarType !== "ALWAYS_ON" && holidaySet.size > 0 && " · no coverage required on holidays"}{row.calendarType === "SUNDAY_AND_HOLIDAYS_OFF" && ` · Sundays off (e.g. ${isOperatingDay("2026-12-06", row.calendarType, holidaySet) ? "open" : "closed"} on 2026-12-06)`}</li>)}</ul></div>;
}
