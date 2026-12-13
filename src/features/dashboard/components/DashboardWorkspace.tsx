
import Link from "next/link";
import type { ReactNode } from "react";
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

import { GenerateButton } from "@/features/roster/components/GenerateButton";
import { CoverageTrend } from "@/features/roster/components/CoverageTrend";
import { monthDays, monthLabel } from "@/lib/utils/dates";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";

type DashboardRoster = {
    status: string;
    days: Array<{
        employeeId: string;
        status: string;
        date: string;
    }>;
    conflicts: Array<{
        id: string;
        brandProcessId: string | null;
        severity: string;
        date: string;
        brandName: string;
        processName: string;
        message: string;
    }>;
} | null;

type Holiday = {
    id: string;
    date: string;
    name: string;
};

type Props = {
    appRole: AppRole;
    employeeId: string | null;
    employeeName: string | null;
    year: number;
    month: number;
    employeeCount: number;
    brandCount: number;
    podCount: number;
    roster: DashboardRoster;
    holidays: Holiday[];
    visibleEmployeeIds: string[];
    visibleBrandProcessIds: Set<string>;
};

export function DashboardWorkspace({
    appRole,
    employeeId,
    employeeName,
    year,
    month,
    employeeCount,
    brandCount,
    podCount,
    roster,
    holidays,
    visibleEmployeeIds,
    visibleBrandProcessIds,
}: Props) {
    const isAdmin = appRole === AppRole.ADMIN;
    const isPodLead = appRole === AppRole.POD_LEAD;
    const isEmployee = appRole === AppRole.EMPLOYEE;

    const roleLabel = isAdmin
        ? "Company admin"
        : isPodLead
          ? "Pod lead"
          : "Employee";

    const visibleDays =
        roster?.days.filter((day) =>
            visibleEmployeeIds.includes(day.employeeId),
        ) ?? [];

    const personalDays = employeeId
        ? visibleDays.filter((day) => day.employeeId === employeeId)
        : [];

    const hardConflicts =
        roster?.conflicts.filter(
            (conflict) =>
                conflict.severity === "HARD" &&
                (isAdmin ||
                    Boolean(
                        conflict.brandProcessId &&
                            visibleBrandProcessIds.has(
                                conflict.brandProcessId,
                            ),
                    )),
        ) ?? [];

    const softConflicts =
        roster?.conflicts.filter(
            (conflict) =>
                conflict.severity === "SOFT" &&
                (isAdmin ||
                    Boolean(
                        conflict.brandProcessId &&
                            visibleBrandProcessIds.has(
                                conflict.brandProcessId,
                            ),
                    )),
        ) ?? [];

    const workingDays = (isEmployee ? personalDays : visibleDays).filter(
        (day) => day.status === "WORKING",
    ).length;

    const personalStatusCounts = {
        working: personalDays.filter(
            (day) => day.status === "WORKING",
        ).length,
        leave: personalDays.filter((day) => day.status === "LEAVE").length,
        weeklyOff: personalDays.filter(
            (day) => day.status === "WEEKLY_OFF",
        ).length,
        other: personalDays.filter(
            (day) =>
                !["WORKING", "LEAVE", "WEEKLY_OFF"].includes(day.status),
        ).length,
    };

    const totalRosterDays = employeeCount * monthDays(year, month).length;

    const completion = totalRosterDays
        ? Math.min(
              100,
              Math.round((visibleDays.length / totalRosterDays) * 100),
          )
        : 0;

    const visibleHolidays = holidays.slice(0, 4);

    const coverageTrend = monthDays(year, month).map((date) => ({
        day: Number(date.slice(-2)),
        working: visibleDays.filter(
            (entry) => entry.date === date && entry.status === "WORKING",
        ).length,
        gaps: hardConflicts.filter(
            (conflict) => conflict.date === date,
        ).length,
    }));

    const personalStatusItems = [
        {
            label: "Working",
            value: personalStatusCounts.working,
            color: "bg-emerald-500",
        },
        {
            label: "Leave",
            value: personalStatusCounts.leave,
            color: "bg-rose-500",
        },
        {
            label: "Weekly off",
            value: personalStatusCounts.weeklyOff,
            color: "bg-amber-400",
        },
        {
            label: "Other",
            value: personalStatusCounts.other,
            color: "bg-stone-400",
        },
    ];

    return (
        <div className="min-h-screen bg-[#f3efe7]">
            <main className="mx-auto max-w-[1500px] px-4 py-6 lg:ml-64 lg:px-7 lg:py-8">
                {/* Page heading */}
                <header className="flex flex-wrap items-end justify-between gap-4">
                    <div>
                        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-teal-800">
                            <span className="h-1.5 w-1.5 rounded-full bg-teal-700" />
                            {isEmployee
                                ? "Personal workspace"
                                : "Operations workspace"}
                        </div>

                        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-stone-900">
                            {isEmployee ? "My Overview" : "Overview"}
                        </h1>

                        <p className="mt-1 text-sm text-stone-600">
                            {employeeName
                                ? `Welcome, ${employeeName}. `
                                : ""}
                            {roleLabel} · {monthLabel(year, month)}
                        </p>
                    </div>

                    <Link
                        href={`/roster?year=${year}&month=${month}`}
                        className="inline-flex items-center gap-2 rounded-lg border border-stone-300 bg-white px-3.5 py-2.5 text-sm font-medium text-stone-800 transition hover:border-stone-400 hover:bg-stone-50"
                    >
                        {isEmployee ? "View my roster" : "Open roster"}
                        <ArrowRight className="h-4 w-4" />
                    </Link>
                </header>

                {/* Role-specific metrics */}
                <section
                    aria-label="Dashboard metrics"
                    className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4"
                >
                    {isEmployee ? (
                        <>
                            <Metric
                                icon={<CalendarDays className="h-4 w-4" />}
                                label="Working days"
                                value={personalStatusCounts.working}
                                detail="Scheduled working days this month"
                                tone="teal"
                            />
                            <Metric
                                icon={<Clock3 className="h-4 w-4" />}
                                label="Weekly offs"
                                value={personalStatusCounts.weeklyOff}
                                detail="Scheduled weekly off days"
                                tone="violet"
                            />
                            <Metric
                                icon={<CalendarDays className="h-4 w-4" />}
                                label="Leave days"
                                value={personalStatusCounts.leave}
                                detail="Days marked as leave in the roster"
                                tone="rose"
                            />
                            <Metric
                                icon={<Workflow className="h-4 w-4" />}
                                label="Other statuses"
                                value={personalStatusCounts.other}
                                detail="Holidays, comp-off and other statuses"
                                tone="blue"
                            />
                        </>
                    ) : (
                        <>
                            <Metric
                                icon={<UsersRound className="h-4 w-4" />}
                                label="Employees"
                                value={employeeCount}
                                detail={
                                    isAdmin
                                        ? "Across your workspace"
                                        : "Across your assigned pods"
                                }
                                tone="teal"
                            />
                            <Metric
                                icon={<Workflow className="h-4 w-4" />}
                                label="Brands"
                                value={brandCount}
                                detail="With active assigned coverage"
                                tone="blue"
                            />
                            <Metric
                                icon={<UsersRound className="h-4 w-4" />}
                                label="Pods"
                                value={podCount}
                                detail={
                                    isAdmin
                                        ? "Operational teams"
                                        : "Your managed pods"
                                }
                                tone="violet"
                            />
                            <Metric
                                icon={<AlertTriangle className="h-4 w-4" />}
                                label="Hard coverage gaps"
                                value={hardConflicts.length}
                                detail={
                                    roster
                                        ? "Needs attention this month"
                                        : "Generate a roster to check"
                                }
                                tone="rose"
                            />
                        </>
                    )}
                </section>

                {/* Main roster panel */}
                <section className="mt-5 grid gap-4 xl:grid-cols-[minmax(0,1.55fr)_minmax(320px,.85fr)]">
                    <Card className="overflow-hidden gap-0 py-0">
                        <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-4 border-b border-stone-100 px-5 py-4">
                            <div>
                                <div className="flex items-center gap-2">
                                    <CalendarDays className="h-4 w-4 text-teal-800" />
                                    <CardTitle className="text-base">
                                        {isEmployee
                                            ? "My monthly roster"
                                            : "Monthly roster"}
                                    </CardTitle>
                                </div>

                                <CardDescription className="mt-1">
                                    {monthLabel(year, month)} ·{" "}
                                    {isEmployee
                                        ? "Your schedule"
                                        : `${employeeCount} people in scope`}
                                </CardDescription>
                            </div>

                            {roster ? (
                                <RosterStatus status={roster.status} />
                            ) : (
                                <Badge variant="secondary">
                                    Not generated
                                </Badge>
                            )}
                        </CardHeader>

                        {isEmployee ? (
                            <CardContent className="p-5">
                                {!roster ? (
                                    <EmptyState message="Your roster has not been generated for this month yet." />
                                ) : personalDays.length === 0 ? (
                                    <EmptyState message="No roster entries were found for your account this month." />
                                ) : (
                                    <>
                                        <div className="flex items-end justify-between gap-3">
                                            <div>
                                                <p className="text-sm font-medium text-stone-700">
                                                    Your scheduled days
                                                </p>
                                                <p className="mt-1 text-xs text-stone-500">
                                                    {personalDays.length} of{" "}
                                                    {
                                                        monthDays(year, month)
                                                            .length
                                                    }{" "}
                                                    calendar days have roster
                                                    entries.
                                                </p>
                                            </div>

                                            <span className="text-lg font-semibold tabular-nums text-stone-900">
                                                {Math.round(
                                                    (personalDays.length /
                                                        monthDays(year, month)
                                                            .length) *
                                                        100,
                                                )}
                                                %
                                            </span>
                                        </div>

                                        <div className="mt-3 h-2 overflow-hidden rounded-full bg-stone-100">
                                            <div
                                                className="h-full rounded-full bg-teal-700"
                                                style={{
                                                    width: `${Math.min(
                                                        100,
                                                        (personalDays.length /
                                                            monthDays(
                                                                year,
                                                                month,
                                                            ).length) *
                                                            100,
                                                    )}%`,
                                                }}
                                            />
                                        </div>

                                        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
                                            {personalStatusItems.map(
                                                (item) => (
                                                    <div
                                                        key={item.label}
                                                        className="rounded-lg bg-stone-50 p-3"
                                                    >
                                                        <div className="flex items-center gap-2">
                                                            <span
                                                                className={`h-2 w-2 rounded-full ${item.color}`}
                                                            />
                                                            <span className="text-xs text-stone-600">
                                                                {item.label}
                                                            </span>
                                                        </div>

                                                        <p className="mt-2 text-xl font-semibold tabular-nums text-stone-900">
                                                            {item.value}
                                                        </p>
                                                    </div>
                                                ),
                                            )}
                                        </div>
                                    </>
                                )}

                                <Link
                                    href={`/roster?year=${year}&month=${month}`}
                                    className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-teal-800 hover:underline"
                                >
                                    Open personal roster
                                    <ArrowUpRight className="h-3.5 w-3.5" />
                                </Link>
                            </CardContent>
                        ) : (
                            <>
                                <CardContent className="grid gap-5 p-5 md:grid-cols-[minmax(0,1fr)_230px]">
                                    <div>
                                        <p className="text-sm font-medium text-stone-700">
                                            Schedule readiness
                                        </p>

                                        <p className="mt-1 text-xs text-stone-500">
                                            {roster
                                                ? `${visibleDays.length.toLocaleString()} of ${totalRosterDays.toLocaleString()} employee-days generated`
                                                : "Generate the monthly schedule to calculate coverage."}
                                        </p>

                                        {roster && (
                                            <p className="mt-2 text-lg font-semibold tabular-nums text-stone-900">
                                                {completion}%
                                            </p>
                                        )}

                                        <div className="mt-3 h-2 overflow-hidden rounded-full bg-stone-100">
                                            <div
                                                className="h-full rounded-full bg-teal-700 transition-all"
                                                style={{
                                                    width: `${completion}%`,
                                                }}
                                            />
                                        </div>

                                        <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-xs text-stone-600">
                                            <span className="inline-flex items-center gap-1.5">
                                                <span className="h-2 w-2 rounded-full bg-emerald-500" />
                                                {workingDays.toLocaleString()}{" "}
                                                working days
                                            </span>

                                            <span className="inline-flex items-center gap-1.5">
                                                <span className="h-2 w-2 rounded-full bg-rose-500" />
                                                {hardConflicts.length} hard
                                                gaps
                                            </span>

                                            <span className="inline-flex items-center gap-1.5">
                                                <span className="h-2 w-2 rounded-full bg-amber-400" />
                                                {softConflicts.length}{" "}
                                                preference notes
                                            </span>
                                        </div>
                                    </div>

                                    <div className="border-t border-stone-100 pt-4 md:border-l md:border-t-0 md:pl-5 md:pt-0">
                                        <form
                                            action="/"
                                            className="grid grid-cols-[1fr_1.2fr_auto] items-end gap-2"
                                        >
                                            <div className="min-w-0 space-y-1">
                                                <Label
                                                    htmlFor="dashboard-year"
                                                    className="text-[11px] text-stone-600"
                                                >
                                                    Year
                                                </Label>
                                                <Input
                                                    id="dashboard-year"
                                                    name="year"
                                                    type="number"
                                                    min={2000}
                                                    max={2100}
                                                    defaultValue={year}
                                                    className="h-9 px-2 text-sm"
                                                />
                                            </div>

                                            <div className="min-w-0 space-y-1">
                                                <Label
                                                    htmlFor="dashboard-month"
                                                    className="text-[11px] text-stone-600"
                                                >
                                                    Month
                                                </Label>

                                                <Select
                                                    name="month"
                                                    defaultValue={String(month)}
                                                >
                                                    <SelectTrigger
                                                        id="dashboard-month"
                                                        className="h-9 w-full px-2 text-sm"
                                                    >
                                                        <SelectValue placeholder="Month" />
                                                    </SelectTrigger>

                                                    <SelectContent>
                                                        {Array.from(
                                                            { length: 12 },
                                                            (_, index) =>
                                                                index + 1,
                                                        ).map((value) => (
                                                            <SelectItem
                                                                key={value}
                                                                value={String(
                                                                    value,
                                                                )}
                                                            >
                                                                {
                                                                    monthLabel(
                                                                        year,
                                                                        value,
                                                                    ).split(
                                                                        " ",
                                                                    )[0]
                                                                }
                                                            </SelectItem>
                                                        ))}
                                                    </SelectContent>
                                                </Select>
                                            </div>

                                            <Button
                                                type="submit"
                                                variant="outline"
                                                size="sm"
                                                className="h-9"
                                            >
                                                Go
                                            </Button>
                                        </form>

                                        {isAdmin && (
                                            <div className="mt-3">
                                                <GenerateButton
                                                    year={year}
                                                    month={month}
                                                />
                                            </div>
                                        )}

                                        <Link
                                            href={`/roster?year=${year}&month=${month}&workspace=conflicts`}
                                            className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-teal-800 hover:underline"
                                        >
                                            Review roster details
                                            <ArrowUpRight className="h-3.5 w-3.5" />
                                        </Link>
                                    </div>
                                </CardContent>

                                <div className="border-t border-stone-100 px-5 pb-4 pt-3">
                                    <div className="mb-1 flex flex-wrap items-center justify-between gap-3">
                                        <div>
                                            <p className="text-xs font-semibold text-stone-700">
                                                Daily staffing trend
                                            </p>
                                            <p className="mt-0.5 text-[10px] text-stone-500">
                                                Working employees and hard gaps
                                                by calendar day
                                            </p>
                                        </div>

                                        <div className="flex gap-3 text-[10px] text-stone-500">
                                            <span>Working</span>
                                            <span>Gaps</span>
                                        </div>
                                    </div>

                                    <CoverageTrend data={coverageTrend} />
                                </div>
                            </>
                        )}
                    </Card>

                    {/* Coverage panel: not shown to employees */}
                    {!isEmployee && (
                        <Card className="gap-0 overflow-hidden py-0">
                            <CardHeader className="flex flex-row items-center justify-between border-b border-stone-100 px-4 py-4">
                                <div>
                                    <div className="flex items-center gap-2">
                                        <AlertTriangle
                                            className={`h-4 w-4 ${
                                                hardConflicts.length
                                                    ? "text-rose-700"
                                                    : "text-emerald-700"
                                            }`}
                                        />
                                        <CardTitle className="text-base">
                                            Coverage attention
                                        </CardTitle>
                                    </div>

                                    <CardDescription className="mt-1">
                                        {hardConflicts.length
                                            ? `${hardConflicts.length} unresolved hard gaps`
                                            : "No hard gaps detected"}
                                    </CardDescription>
                                </div>

                                <span className="grid h-8 w-8 place-items-center rounded-lg bg-stone-50">
                                    {hardConflicts.length ? (
                                        <AlertTriangle className="h-4 w-4 text-rose-700" />
                                    ) : (
                                        <Check className="h-4 w-4 text-emerald-700" />
                                    )}
                                </span>
                            </CardHeader>

                            <CardContent className="p-0">
                                {!roster ? (
                                    <div className="px-4 py-8 text-center">
                                        <p className="text-sm font-medium text-stone-700">
                                            No roster to review
                                        </p>
                                        <p className="mt-1 text-xs text-stone-500">
                                            {isAdmin
                                                ? "Generate this month to find coverage gaps."
                                                : "There is no roster for this month yet."}
                                        </p>
                                    </div>
                                ) : hardConflicts.length === 0 ? (
                                    <div className="flex items-center gap-3 px-4 py-6 text-sm text-emerald-800">
                                        <Check className="h-4 w-4" />
                                        Required coverage is met for this scope.
                                    </div>
                                ) : (
                                    <ul className="divide-y divide-stone-100">
                                        {hardConflicts
                                            .slice(0, 3)
                                            .map((conflict) => (
                                                <li
                                                    key={conflict.id}
                                                    className="px-4 py-3"
                                                >
                                                    <p className="text-[11px] font-semibold uppercase tracking-wide text-rose-700">
                                                        {conflict.date}
                                                    </p>
                                                    <p className="mt-1 text-sm font-medium text-stone-900">
                                                        {conflict.brandName} ·{" "}
                                                        {conflict.processName}
                                                    </p>
                                                    <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-stone-600">
                                                        {conflict.message}
                                                    </p>
                                                </li>
                                            ))}
                                    </ul>
                                )}

                                {roster && hardConflicts.length > 0 && (
                                    <Link
                                        href={`/roster?year=${year}&month=${month}&workspace=conflicts`}
                                        className="flex items-center justify-between border-t border-stone-100 px-4 py-3 text-xs font-semibold text-teal-800 hover:bg-stone-50"
                                    >
                                        View all coverage gaps
                                        <ArrowRight className="h-3.5 w-3.5" />
                                    </Link>
                                )}
                            </CardContent>
                        </Card>
                    )}
                </section>

                {/* Holidays and role-specific next actions */}
                <section className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(300px,.8fr)]">
                    <Card className="gap-0 overflow-hidden py-0">
                        <CardHeader className="flex flex-row items-center justify-between border-b border-stone-100 px-5 py-4">
                            <div>
                                <div className="flex items-center gap-2">
                                    <Clock3 className="h-4 w-4 text-amber-700" />
                                    <CardTitle className="text-base">
                                        Public holidays
                                    </CardTitle>
                                </div>
                                <CardDescription className="mt-1">
                                    Dates that may affect operating coverage
                                </CardDescription>
                            </div>

                            {isAdmin && (
                                <Link
                                    href="/setup?tab=availability&section=holidays"
                                    className="text-xs font-semibold text-teal-800 hover:underline"
                                >
                                    Manage
                                </Link>
                            )}
                        </CardHeader>

                        <CardContent className="p-0">
                            {visibleHolidays.length ? (
                                <ul className="divide-y divide-stone-100">
                                    {visibleHolidays.map((holiday) => (
                                        <li
                                            key={holiday.id}
                                            className="flex items-center gap-3 px-5 py-3"
                                        >
                                            <div className="grid h-10 w-11 shrink-0 place-items-center rounded-lg bg-amber-50 text-amber-900">
                                                <span className="text-[10px] font-semibold uppercase">
                                                    {new Date(
                                                        `${holiday.date}T00:00:00`,
                                                    ).toLocaleDateString(
                                                        "en",
                                                        {
                                                            month: "short",
                                                            timeZone: "UTC",
                                                        },
                                                    )}
                                                </span>
                                                <span className="text-sm font-bold leading-4">
                                                    {Number(
                                                        holiday.date.slice(-2),
                                                    )}
                                                </span>
                                            </div>

                                            <span className="text-sm font-medium text-stone-800">
                                                {holiday.name}
                                            </span>
                                        </li>
                                    ))}
                                </ul>
                            ) : (
                                <p className="px-5 py-6 text-sm text-stone-500">
                                    No holidays configured for{" "}
                                    {monthLabel(year, month)}.
                                </p>
                            )}
                        </CardContent>
                    </Card>

                    <Card className="gap-0 overflow-hidden py-0">
                        <CardHeader className="border-b border-stone-100 px-5 py-4">
                            <div className="flex items-center gap-2">
                                <CircleHelp className="h-4 w-4 text-stone-500" />
                                <CardTitle className="text-base">
                                    Next actions
                                </CardTitle>
                            </div>

                            <CardDescription className="mt-1">
                                {isEmployee
                                    ? "Manage your personal schedule"
                                    : "Continue your monthly planning workflow"}
                            </CardDescription>
                        </CardHeader>

                        <CardContent className="divide-y divide-stone-100 p-0">
                            {isAdmin && (
                                <>
                                    <ActionLink
                                        href="/setup?tab=coverage&section=assignments"
                                        title="Review assignments"
                                        detail="Check process ownership and backup coverage"
                                        icon={<UsersRound className="h-4 w-4" />}
                                    />
                                    <ActionLink
                                        href="/setup?tab=workforce"
                                        title="Manage workforce"
                                        detail="Review employees and operational teams"
                                        icon={<UsersRound className="h-4 w-4" />}
                                    />
                                </>
                            )}

                            {isPodLead && (
                                <ActionLink
                                    href="/roster"
                                    title="Review team roster"
                                    detail="Inspect schedules and coverage for your pods"
                                    icon={<CalendarDays className="h-4 w-4" />}
                                />
                            )}

                            <ActionLink
                                href={`/roster?year=${year}&month=${month}`}
                                title={
                                    isEmployee
                                        ? "View my schedule"
                                        : "Inspect monthly calendar"
                                }
                                detail={
                                    isEmployee
                                        ? "Check your scheduled days and status"
                                        : "See holidays and daily coverage signals"
                                }
                                icon={<CalendarDays className="h-4 w-4" />}
                            />

                            <ActionLink
                                href={`/roster?year=${year}&month=${month}&workspace=changes`}
                                title={
                                    isEmployee
                                        ? "Request time off"
                                        : "Review availability changes"
                                }
                                detail={
                                    isEmployee
                                        ? "View the available leave workflow"
                                        : "Review leave and availability changes"
                                }
                                icon={<ArrowDownRight className="h-4 w-4" />}
                            />
                        </CardContent>
                    </Card>
                </section>
            </main>
        </div>
    );
}

function EmptyState({ message }: { message: string }) {
    return (
        <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-stone-200 bg-stone-50 px-4 py-8 text-center">
            <p className="text-sm text-stone-600">{message}</p>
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
    icon: ReactNode;
    label: string;
    value: number;
    detail: string;
    tone: "teal" | "blue" | "violet" | "rose";
}) {
    const tones = {
        teal: "bg-teal-50 text-teal-800",
        blue: "bg-sky-50 text-sky-800",
        violet: "bg-violet-50 text-violet-800",
        rose: value
            ? "bg-rose-50 text-rose-800"
            : "bg-emerald-50 text-emerald-800",
    };

    return (
        <Card className="gap-0 p-4">
            <CardContent className="p-0">
                <div className="flex items-start justify-between gap-3">
                    <div>
                        <p className="text-xs font-medium text-stone-500">
                            {label}
                        </p>
                        <p className="mt-2 text-3xl font-semibold tabular-nums tracking-tight text-stone-900">
                            {value.toLocaleString()}
                        </p>
                    </div>

                    <span
                        className={`grid h-9 w-9 place-items-center rounded-lg ${tones[tone]}`}
                    >
                        {icon}
                    </span>
                </div>

                <p className="mt-3 border-t border-stone-100 pt-2.5 text-[11px] text-stone-500">
                    {detail}
                </p>
            </CardContent>
        </Card>
    );
}

function RosterStatus({ status }: { status: string }) {
    return (
        <Badge
            variant={status === "PUBLISHED" ? "default" : "secondary"}
            className={
                status === "PUBLISHED"
                    ? "border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-50"
                    : "border-amber-200 bg-amber-50 text-amber-900 hover:bg-amber-50"
            }
        >
            {status.toLowerCase()}
        </Badge>
    );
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
    icon: ReactNode;
}) {
    return (
        <Link
            href={href}
            className="group flex items-center gap-3 px-5 py-3.5 transition hover:bg-stone-50"
        >
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-stone-200 bg-stone-50 text-stone-600 group-hover:border-teal-200 group-hover:bg-teal-50 group-hover:text-teal-800">
                {icon}
            </span>

            <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium text-stone-800">
                    {title}
                </span>
                <span className="mt-0.5 block text-xs text-stone-500">
                    {detail}
                </span>
            </span>

            <ArrowRight className="h-4 w-4 shrink-0 text-stone-400 transition group-hover:translate-x-0.5 group-hover:text-teal-800" />
        </Link>
    );
}
