import Link from "next/link";
import {
    AlertTriangle,
    ArrowDownRight,
    ArrowRight,
    ArrowUpRight,
    CalendarDays,
    Check,
    CircleHelp,
    Clock3,
    UsersRound,
    Workflow,
} from "lucide-react";
import { AppRole } from "@prisma/client";
import { Nav } from "@/components/Nav";
import { GenerateButton } from "@/components/GenerateButton";
import { prisma } from "@/lib/db";
import { monthDays, monthLabel } from "@/lib/dates";
import { requireAppUser } from "@/lib/access";

const DEMO_YEAR = 2026;
const DEMO_MONTH = 12;

export const instant = false;

type DashboardSearch = { year?: string; month?: string };

export default async function HomePage({
    searchParams,
}: {
    searchParams: Promise<DashboardSearch>;
}) {
    const appUser = await requireAppUser();
    const params = await searchParams;
    const requestedYear = Number(params.year);
    const requestedMonth = Number(params.month);
    const year = Number.isInteger(requestedYear) && requestedYear >= 2020 && requestedYear <= 2100
        ? requestedYear
        : DEMO_YEAR;
    const month = Number.isInteger(requestedMonth) && requestedMonth >= 1 && requestedMonth <= 12
        ? requestedMonth
        : DEMO_MONTH;

    const employeeWhere = appUser.role === AppRole.ADMIN
        ? {}
        : appUser.role === AppRole.POD_LEAD
            ? { podId: appUser.employee?.podId ?? "__no_pod__" }
            : { id: appUser.employeeId ?? "__no_employee__" };

    const visibleEmployees = await prisma.employee.findMany({
        where: employeeWhere,
        select: { id: true },
    });
    const visibleEmployeeIds = visibleEmployees.map((employee) => employee.id);
    const visibleBrandProcesses = await prisma.brandProcess.findMany({
        where: appUser.role === AppRole.ADMIN
            ? {}
            : { assignments: { some: { employeeId: { in: visibleEmployeeIds } } } },
        select: { id: true, brandId: true },
    });
    const visibleBrandProcessIds = new Set(visibleBrandProcesses.map((item) => item.id));

    const [employeeCount, podCount, roster, holidays] = await Promise.all([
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
            where: {
                date: {
                    gte: `${year}-${String(month).padStart(2, "0")}-01`,
                    lte: `${year}-${String(month).padStart(2, "0")}-31`,
                },
            },
            orderBy: { date: "asc" },
        }),
    ]);

    const brandCount = new Set(visibleBrandProcesses.map((item) => item.brandId)).size;
    const visibleConflicts = roster?.conflicts.filter(
        (conflict) => appUser.role === AppRole.ADMIN ||
            Boolean(conflict.brandProcessId && visibleBrandProcessIds.has(conflict.brandProcessId)),
    ) ?? [];
    const hardConflicts = visibleConflicts.filter((conflict) => conflict.severity === "HARD");
    const softConflicts = visibleConflicts.filter((conflict) => conflict.severity === "SOFT");
    const visibleDays = roster?.days.filter((day) => visibleEmployeeIds.includes(day.employeeId)) ?? [];
    const workingAssignments = visibleDays.filter((day) => day.status === "WORKING").length;
    const totalAssignments = employeeCount * monthDays(year, month).length;
    const completion = totalAssignments ? Math.round((visibleDays.length / totalAssignments) * 100) : 0;
    const roleLabel = appUser.role === AppRole.ADMIN
        ? "Company admin"
        : appUser.role === AppRole.POD_LEAD
            ? "Pod lead"
            : "Employee";
    const visibleHolidays = holidays.slice(0, 4);

    return (
        <div className="min-h-screen bg-[#f3efe7]">
            <Nav current="/" role={appUser.role} />
            <main className="mx-auto max-w-375 px-4 py-6 lg:ml-64 lg:px-7 lg:py-8">
                <header className="flex flex-wrap items-end justify-between gap-4">
                    <div>
                        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-teal-800">
                            <span className="h-1.5 w-1.5 rounded-full bg-teal-700" />
                            Operations workspace
                        </div>
                        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-stone-900">
                            Overview
                        </h1>
                        <p className="mt-1 text-sm text-stone-600">
                            {appUser.employee?.name ? `Welcome, ${appUser.employee.name}. ` : ""}{roleLabel} · {monthLabel(year, month)}
                        </p>
                    </div>
                    <Link
                        href={`/roster?year=${year}&month=${month}`}
                        className="inline-flex items-center gap-2 rounded-lg border border-stone-300 bg-white px-3.5 py-2.5 text-sm font-medium text-stone-800 transition hover:border-stone-400 hover:bg-stone-50"
                    >
                        Open roster <ArrowRight className="h-4 w-4" />
                    </Link>
                </header>

                <section aria-label="Workforce metrics" className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                    <Metric icon={<UsersRound className="h-4 w-4" />} label={appUser.role === AppRole.EMPLOYEE ? "My profile" : "Employees"} value={employeeCount} detail={appUser.role === AppRole.EMPLOYEE ? "Linked employee account" : "In your roster scope"} tone="teal" />
                    <Metric icon={<Workflow className="h-4 w-4" />} label="Brands" value={brandCount} detail="With assigned coverage" tone="blue" />
                    <Metric icon={<CalendarDays className="h-4 w-4" />} label="Pods" value={podCount} detail={appUser.role === AppRole.ADMIN ? "Operational teams" : "Your team scope"} tone="violet" />
                    <Metric icon={<AlertTriangle className="h-4 w-4" />} label="Hard coverage gaps" value={hardConflicts.length} detail={roster ? "Needs review this month" : "Generate a roster to check"} tone={hardConflicts.length ? "rose" : "green"} />
                </section>

                <section className="mt-5 grid gap-4 xl:grid-cols-[minmax(0,1.55fr)_minmax(320px,.85fr)]">
                    <div className="overflow-hidden rounded-xl border border-stone-200 bg-white shadow-sm">
                        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-stone-100 px-5 py-4">
                            <div>
                                <div className="flex items-center gap-2">
                                    <CalendarDays className="h-4 w-4 text-teal-800" />
                                    <h2 className="font-semibold text-stone-900">Monthly roster</h2>
                                </div>
                                <p className="mt-1 text-sm text-stone-500">{monthLabel(year, month)} · {employeeCount} people in scope</p>
                            </div>
                            {roster ? <RosterStatus status={roster.status} /> : <span className="rounded-full bg-stone-100 px-2.5 py-1 text-xs font-semibold text-stone-600">Not generated</span>}
                        </div>

                        <div className="grid gap-5 p-5 md:grid-cols-[minmax(0,1fr)_230px]">
                            <div>
                                <div className="flex items-end justify-between gap-3">
                                    <div>
                                        <p className="text-sm font-medium text-stone-700">Schedule readiness</p>
                                        <p className="mt-1 text-xs text-stone-500">
                                            {roster ? `${visibleDays.length.toLocaleString()} of ${totalAssignments.toLocaleString()} daily assignments generated` : "Generate the monthly schedule to calculate coverage."}
                                        </p>
                                    </div>
                                    {roster && <span className="text-lg font-semibold tabular-nums text-stone-900">{completion}%</span>}
                                </div>
                                <div className="mt-3 h-2 overflow-hidden rounded-full bg-stone-100">
                                    <div className="h-full rounded-full bg-teal-700 transition-all" style={{ width: `${completion}%` }} />
                                </div>
                                <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-xs text-stone-600">
                                    <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-emerald-500" />{workingAssignments.toLocaleString()} working assignments</span>
                                    <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-rose-500" />{hardConflicts.length} hard gaps</span>
                                    <span className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-amber-400" />{softConflicts.length} preference notes</span>
                                </div>
                            </div>

                            <div className="border-t border-stone-100 pt-4 md:border-l md:border-t-0 md:pl-5 md:pt-0">
                                <form action="/" className="grid grid-cols-[1fr_1.2fr_auto] items-end gap-2">
                                    <label className="text-[11px] font-medium text-stone-600">
                                        Year
                                        <input name="year" type="number" min="2020" max="2100" defaultValue={year} className="mt-1 block w-full rounded-md border border-stone-300 bg-white px-2 py-2 text-sm text-stone-900" />
                                    </label>
                                    <label className="text-[11px] font-medium text-stone-600">
                                        Month
                                        <select name="month" defaultValue={month} className="mt-1 block w-full rounded-md border border-stone-300 bg-white px-2 py-2 text-sm text-stone-900">
                                            {Array.from({ length: 12 }, (_, index) => index + 1).map((value) => <option key={value} value={value}>{monthLabel(year, value).split(" ")[0]}</option>)}
                                        </select>
                                    </label>
                                    <button className="rounded-md border border-stone-300 bg-white px-3 py-2 text-sm font-medium text-stone-700 hover:bg-stone-50" aria-label="Open selected month">
                                        Go
                                    </button>
                                </form>
                                {appUser.role === AppRole.ADMIN && (
                                    <div className="mt-3">
                                        <GenerateButton year={year} month={month} />
                                    </div>
                                )}
                                <Link href={`/roster?year=${year}&month=${month}&workspace=conflicts`} className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-teal-800 hover:underline">
                                    Review roster details <ArrowUpRight className="h-3.5 w-3.5" />
                                </Link>
                            </div>
                        </div>
                    </div>

                    <section className="overflow-hidden rounded-xl border border-stone-200 bg-white shadow-sm">
                        <div className="flex items-center justify-between border-b border-stone-100 px-4 py-4">
                            <div>
                                <div className="flex items-center gap-2">
                                    <AlertTriangle className={`h-4 w-4 ${hardConflicts.length ? "text-rose-700" : "text-emerald-700"}`} />
                                    <h2 className="font-semibold text-stone-900">Coverage attention</h2>
                                </div>
                                <p className="mt-1 text-xs text-stone-500">{hardConflicts.length ? `${hardConflicts.length} unresolved hard gap${hardConflicts.length === 1 ? "" : "s"}` : "No hard gaps detected"}</p>
                            </div>
                            <span className={`grid h-8 w-8 place-items-center rounded-lg ${hardConflicts.length ? "bg-rose-50 text-rose-700" : "bg-emerald-50 text-emerald-700"}`}>
                                {hardConflicts.length ? <AlertTriangle className="h-4 w-4" /> : <Check className="h-4 w-4" />}
                            </span>
                        </div>
                        {!roster ? (
                            <div className="px-4 py-8 text-center">
                                <p className="text-sm font-medium text-stone-700">No roster to review</p>
                                <p className="mt-1 text-xs text-stone-500">Generate this month to find coverage gaps.</p>
                            </div>
                        ) : hardConflicts.length === 0 ? (
                            <div className="flex items-center gap-3 px-4 py-6 text-sm text-emerald-800">
                                <span className="grid h-8 w-8 place-items-center rounded-full bg-emerald-50"><Check className="h-4 w-4" /></span>
                                Required coverage is met for this scope.
                            </div>
                        ) : (
                            <ul className="divide-y divide-stone-100">
                                {hardConflicts.slice(0, 3).map((conflict) => (
                                    <li key={conflict.id} className="px-4 py-3">
                                        <p className="text-[11px] font-semibold uppercase tracking-wide text-rose-700">{conflict.date}</p>
                                        <p className="mt-1 text-sm font-medium text-stone-900">{conflict.brandName} · {conflict.processName}</p>
                                        <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-stone-600">{conflict.message}</p>
                                    </li>
                                ))}
                            </ul>
                        )}
                        {roster && hardConflicts.length > 0 && (
                            <Link href={`/roster?year=${year}&month=${month}&workspace=conflicts`} className="flex items-center justify-between border-t border-stone-100 px-4 py-3 text-xs font-semibold text-teal-800 hover:bg-stone-50">
                                View all coverage gaps <ArrowRight className="h-3.5 w-3.5" />
                            </Link>
                        )}
                    </section>
                </section>

                <section className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(300px,.8fr)]">
                    <div className="rounded-xl border border-stone-200 bg-white shadow-sm">
                        <div className="flex items-center justify-between border-b border-stone-100 px-5 py-4">
                            <div>
                                <div className="flex items-center gap-2"><Clock3 className="h-4 w-4 text-amber-700" /><h2 className="font-semibold text-stone-900">Public holidays</h2></div>
                                <p className="mt-1 text-xs text-stone-500">Dates that may affect operating coverage</p>
                            </div>
                            {appUser.role === AppRole.ADMIN && <Link href="/setup?tab=availability&section=holidays" className="text-xs font-semibold text-teal-800 hover:underline">Manage</Link>}
                        </div>
                        {visibleHolidays.length ? (
                            <ul className="divide-y divide-stone-100">
                                {visibleHolidays.map((holiday) => (
                                    <li key={holiday.id} className="flex items-center gap-3 px-5 py-3">
                                        <div className="grid h-10 w-11 shrink-0 place-items-center rounded-lg bg-amber-50 text-amber-900">
                                            <span className="text-[10px] font-semibold uppercase">{new Date(`${holiday.date}T00:00:00`).toLocaleDateString("en", { month: "short" })}</span>
                                            <span className="text-sm font-bold leading-4">{Number(holiday.date.slice(-2))}</span>
                                        </div>
                                        <span className="text-sm font-medium text-stone-800">{holiday.name}</span>
                                    </li>
                                ))}
                            </ul>
                        ) : (
                            <p className="px-5 py-6 text-sm text-stone-500">No holidays configured for {monthLabel(year, month)}.</p>
                        )}
                    </div>

                    <div className="rounded-xl border border-stone-200 bg-white shadow-sm">
                        <div className="border-b border-stone-100 px-5 py-4">
                            <div className="flex items-center gap-2"><CircleHelp className="h-4 w-4 text-stone-500" /><h2 className="font-semibold text-stone-900">Next actions</h2></div>
                            <p className="mt-1 text-xs text-stone-500">Continue the monthly planning workflow</p>
                        </div>
                        <div className="divide-y divide-stone-100">
                            {appUser.role === AppRole.ADMIN && (
                                <ActionLink href="/setup?tab=coverage&section=assignments" title="Review assignments" detail="Check process ownership and backup coverage" icon={<UsersRound className="h-4 w-4" />} />
                            )}
                            <ActionLink href={`/roster?year=${year}&month=${month}&workspace=calendar`} title="Inspect monthly calendar" detail="See holidays and daily coverage signals" icon={<CalendarDays className="h-4 w-4" />} />
                            <ActionLink href={`/roster?year=${year}&month=${month}&workspace=changes`} title={appUser.role === AppRole.EMPLOYEE ? "Request time off" : "Review availability changes"} detail="Handle leave and comp-off changes" icon={<ArrowDownRight className="h-4 w-4" />} />
                        </div>
                    </div>
                </section>
            </main>
        </div>
    );
}

function Metric({
    icon,
    label,
    value,
    detail,
    tone,
}: {
    icon: React.ReactNode;
    label: string;
    value: number;
    detail: string;
    tone: "teal" | "blue" | "violet" | "rose" | "green";
}) {
    const tones = {
        teal: "bg-teal-50 text-teal-800",
        blue: "bg-sky-50 text-sky-800",
        violet: "bg-violet-50 text-violet-800",
        rose: value ? "bg-rose-50 text-rose-800" : "bg-emerald-50 text-emerald-800",
        green: "bg-emerald-50 text-emerald-800",
    };

    return (
        <article className="rounded-xl border border-stone-200 bg-white p-4 shadow-sm">
            <div className="flex items-start justify-between gap-3">
                <div>
                    <p className="text-xs font-medium text-stone-500">{label}</p>
                    <p className="mt-2 text-3xl font-semibold tabular-nums tracking-tight text-stone-900">{value.toLocaleString()}</p>
                </div>
                <span className={`grid h-9 w-9 place-items-center rounded-lg ${tones[tone]}`}>{icon}</span>
            </div>
            <p className="mt-3 border-t border-stone-100 pt-2.5 text-[11px] text-stone-500">{detail}</p>
        </article>
    );
}

function RosterStatus({ status }: { status: string }) {
    const appearance = status === "PUBLISHED"
        ? "bg-emerald-50 text-emerald-800 ring-emerald-200"
        : "bg-amber-50 text-amber-900 ring-amber-200";
    return <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide ring-1 ${appearance}`}>{status.toLowerCase()}</span>;
}

function ActionLink({
    href,
    title,
    detail,
    icon,
}: {
    href: string;
    title: string;
    detail: string;
    icon: React.ReactNode;
}) {
    return (
        <Link href={href} className="group flex items-center gap-3 px-5 py-3.5 transition hover:bg-stone-50">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-stone-200 bg-stone-50 text-stone-600 group-hover:border-teal-200 group-hover:bg-teal-50 group-hover:text-teal-800">{icon}</span>
            <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium text-stone-800">{title}</span>
                <span className="mt-0.5 block text-xs text-stone-500">{detail}</span>
            </span>
            <ArrowRight className="h-4 w-4 shrink-0 text-stone-400 transition group-hover:translate-x-0.5 group-hover:text-teal-800" />
        </Link>
    );
}
