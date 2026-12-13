
import { Fragment } from "react";
import type {
  Brand,
  BrandProcess,
  DayStatus,
  Employee,
  Pod,
  Process,
  RosterConflict,
  RosterDay,
} from "@prisma/client";
import {
  AlertTriangle,
  CalendarDays,
  Users,
} from "lucide-react";

import { monthDays, weekdayOf } from "@/lib/utils/dates";
import { isOperatingDay } from "@/lib/scheduler/engine";
import { DayEditForm } from "./DayEditForm";
import { StatusBadge } from "@/components/shared/StatusBadge";

import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

type Emp = Employee & {
  designation: {
    id: string;
    name: string;
  };
  pod: Pod | null;
  assignments: Array<{
    brandProcess: BrandProcess & {
      brand: Brand;
      process: Process;
    };
  }>;
};

type Props = {
  year: number;
  month: number;
  employees: Emp[];
  days: RosterDay[];
  conflicts: RosterConflict[];
  brandProcesses: Array<
    BrandProcess & {
      brand: Brand;
      process: Process;
      assignments: Array<{ employee: Employee }>;
    }
  >;
  view: "company" | "pod" | "brand" | "process" | "employee";
  podId?: string;
  brandId?: string;
  processId?: string;
  employeeId?: string;
  holidays?: string[];
  canEdit?: boolean;
};

const WEEKDAYS = ["S", "M", "T", "W", "T", "F", "S"];

export function RosterGrid({
  year,
  month,
  employees,
  days,
  conflicts,
  brandProcesses,
  view,
  podId,
  brandId,
  processId,
  employeeId,
  holidays = [],
  canEdit = false,
}: Props) {
  const dates = monthDays(year, month);
  const holidaySet = new Set(holidays);

  const dayLookup = new Map(
    days.map((day) => [
      `${day.employeeId}:${day.date}`,
      day,
    ]),
  );

  // Identify employees assigned to processes with hard coverage gaps.
  const brandProcessMap = new Map(
    brandProcesses.map((bp) => [bp.id, bp]),
  );

  const hardGapKeys = new Set<string>();

  for (const conflict of conflicts) {
    if (conflict.severity !== "HARD" || !conflict.brandProcessId) {
      continue;
    }

    const bp = brandProcessMap.get(conflict.brandProcessId);

    if (!bp) continue;

    for (const assignment of bp.assignments) {
      hardGapKeys.add(
        `${assignment.employee.id}:${conflict.date}`,
      );
    }
  }

  // Apply the selected roster view.
  let filtered = employees;

  if (view === "pod" && podId) {
    filtered = filtered.filter(
      (employee) => employee.podId === podId,
    );
  }

  if (view === "employee" && employeeId) {
    filtered = filtered.filter(
      (employee) => employee.id === employeeId,
    );
  }

  if (view === "brand" && brandId) {
    filtered = filtered.filter((employee) =>
      employee.assignments.some(
        (assignment) =>
          assignment.brandProcess.brandId === brandId,
      ),
    );
  }

  if (view === "process" && processId) {
    filtered = filtered.filter((employee) =>
      employee.assignments.some(
        (assignment) =>
          assignment.brandProcess.processId === processId,
      ),
    );
  }

  // Group employees by pod.
  const byPod = new Map<string, Emp[]>();

  for (const employee of filtered) {
    const podName = employee.pod?.name ?? "Unassigned";

    if (!byPod.has(podName)) {
      byPod.set(podName, []);
    }

    byPod.get(podName)!.push(employee);
  }

  // Coverage table is only relevant for brand/process views.
  const coverageRows =
    view === "brand" && brandId
      ? brandProcesses.filter((bp) => bp.brandId === brandId)
      : view === "process" && processId
        ? brandProcesses.filter(
            (bp) => bp.processId === processId,
          )
        : [];

  // Avoid repeatedly searching conflicts while rendering each cell.
  const coverageConflictMap = new Map<string, RosterConflict>();

  for (const conflict of conflicts) {
    if (
      conflict.severity === "HARD" &&
      conflict.brandProcessId
    ) {
      coverageConflictMap.set(
        `${conflict.brandProcessId}:${conflict.date}`,
        conflict,
      );
    }
  }

  const monthLabel = new Intl.DateTimeFormat("en-IN", {
    month: "long",
    year: "numeric",
  }).format(new Date(year, month - 1, 1));

  if (dates.length === 0) {
    return null;
  }

  if (filtered.length === 0) {
    return (
      <Card className="border-border/70 shadow-sm">
        <CardContent className="flex min-h-52 flex-col items-center justify-center px-6 text-center">
          <div className="mb-3 flex size-11 items-center justify-center rounded-full bg-muted">
            <Users className="size-5 text-muted-foreground" />
          </div>

          <h3 className="text-sm font-semibold text-foreground">
            No employees found
          </h3>

          <p className="mt-1 max-w-sm text-xs text-muted-foreground">
            There are no employees available for this roster view.
            Try changing the selected filters or check employee assignments.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-5">
      {/* Main employee roster */}
      <Card className="overflow-hidden border-border/70 shadow-sm">
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 space-y-0 border-b border-border/60 px-4 py-3">
          <div className="flex items-center gap-2.5">
            <div className="flex size-9 items-center justify-center rounded-lg bg-teal-50 text-teal-700">
              <CalendarDays className="size-4" />
            </div>

            <div>
              <CardTitle className="text-sm font-semibold">
                Employee roster
              </CardTitle>
              <p className="mt-0.5 text-xs text-muted-foreground">
                {monthLabel} · {filtered.length} employees
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {canEdit ? (
              <Badge
                variant="outline"
                className="border-teal-200 bg-teal-50 text-teal-800"
              >
                Editable
              </Badge>
            ) : (
              <Badge variant="secondary">Read only</Badge>
            )}
          </div>
        </CardHeader>

        <CardContent className="p-0">
          <div className="max-w-full overflow-auto">
            <table className="w-full min-w-max border-collapse text-xs">
              <thead className="sticky top-0 z-20">
                <tr className="bg-muted/50 text-left">
                  <th className="sticky left-0 z-30 min-w-48 border-b border-r border-border bg-muted/90 px-3 py-3 font-semibold text-foreground backdrop-blur">
                    Employee
                  </th>

                  {dates.map((date) => {
                    const day = Number(date.slice(-2));
                    const weekday = weekdayOf(date);
                    const isSunday = weekday === 0;
                    const isHoliday = holidaySet.has(date);

                    return (
                      <th
                        key={date}
                        className={`min-w-11 border-b border-border px-1 py-2 text-center ${
                          isSunday || isHoliday
                            ? "bg-muted/80 text-muted-foreground"
                            : "text-foreground"
                        }`}
                        title={date}
                      >
                        <div className="font-semibold">{day}</div>
                        <div className="mt-0.5 text-[10px] font-normal text-muted-foreground">
                          {WEEKDAYS[weekday]}
                        </div>

                        {isHoliday && (
                          <div className="mx-auto mt-1 size-1.5 rounded-full bg-amber-500" />
                        )}
                      </th>
                    );
                  })}
                </tr>
              </thead>

              <tbody>
                {[...byPod.entries()].map(([podName, podEmployees]) => (
                  <Fragment key={`pod-${podName}`}>
                    {/* Pod group heading */}
                    <tr>
                      <td
                        colSpan={dates.length + 1}
                        className="border-b border-border bg-muted/50 px-3 py-2"
                      >
                        <div className="flex items-center justify-between gap-3">
                          <span className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                            {podName === "Unassigned"
                              ? "Unassigned employees"
                              : `Pod · ${podName}`}
                          </span>

                          <span className="text-[10px] font-medium tabular-nums text-muted-foreground">
                            {podEmployees.length} members
                          </span>
                        </div>
                      </td>
                    </tr>

                    {podEmployees.map((employee) => (
                      <tr
                        key={employee.id}
                        className="group transition-colors hover:bg-muted/20"
                      >
                        <td className="sticky left-0 z-10 border-b border-r border-border/60 bg-card px-3 py-2 group-hover:bg-muted/30">
                          <div className="min-w-0">
                            <p className="max-w-48 truncate text-xs font-semibold text-foreground">
                              {employee.name}
                            </p>

                            <p className="mt-0.5 max-w-52 truncate text-[10px] text-muted-foreground">
                              {employee.designation.name}

                              {employee.assignments.length > 0 &&
                                ` · ${employee.assignments
                                  .slice(0, 2)
                                  .map(
                                    (assignment) =>
                                      `${assignment.brandProcess.brand.name}/${assignment.brandProcess.process.code}`,
                                  )
                                  .join(", ")}${
                                  employee.assignments.length > 2
                                    ? "…"
                                    : ""
                                }`}
                            </p>
                          </div>
                        </td>

                        {dates.map((date) => {
                          const rosterDay = dayLookup.get(`${employee.id}:${date}`);

                          const status: DayStatus = rosterDay?.status ?? "WORKING";
                          const isLocked = rosterDay?.isLocked ?? false;

                          const hasGap = hardGapKeys.has(`${employee.id}:${date}`);

                          return (
                            <td
                              key={`${employee.id}-${date}`}
                              className={`border-b border-border/50 px-0.5 py-1.5 text-center ${
                                weekdayOf(date) === 0
                                  ? "bg-muted/20"
                                  : ""
                              }`}
                            >
                              {canEdit ? (
                                <DayEditForm
                                  year={year}
                                  month={month}
                                  employeeId={employee.id}
                                  date={date}
                                  status={status}
                                  hasGap={hasGap}
                                  isLocked={isLocked}
                                />
                              ) : (
                                <StatusBadge
                                  status={status}
                                  hasGap={hasGap}
                                  title={`${date}: ${status}`}
                                />
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>

          <div className="border-t border-border/60 bg-muted/20 px-4 py-2">
            <p className="text-[10px] text-muted-foreground">
              Scroll horizontally to view the complete month.
              {canEdit &&
                " Select a day status to make an authorized change."}
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Brand/process coverage matrix */}
      {coverageRows.length > 0 && (
        <Card className="overflow-hidden border-border/70 shadow-sm">
          <CardHeader className="flex flex-row items-center gap-2.5 border-b border-border/60 px-4 py-3">
            <div className="flex size-9 items-center justify-center rounded-lg bg-teal-50 text-teal-700">
              <Users className="size-4" />
            </div>

            <div>
              <CardTitle className="text-sm font-semibold">
                Coverage by process
              </CardTitle>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Daily staffing against minimum requirements
              </p>
            </div>
          </CardHeader>

          <CardContent className="p-0">
            <div className="max-w-full overflow-auto">
              <table className="w-full min-w-max border-collapse text-xs">
                <thead className="sticky top-0 z-20 bg-muted/50">
                  <tr>
                    <th className="sticky left-0 z-30 min-w-48 border-b border-r border-border bg-muted/90 px-3 py-3 text-left font-semibold text-foreground">
                      Brand / Process
                    </th>

                    {dates.map((date) => (
                      <th
                        key={date}
                        className="min-w-11 border-b border-border px-1 py-2 text-center font-medium text-muted-foreground"
                        title={date}
                      >
                        {Number(date.slice(-2))}
                      </th>
                    ))}
                  </tr>
                </thead>

                <tbody>
                  {coverageRows.map((bp) => (
                    <tr key={bp.id} className="hover:bg-muted/20">
                      <td className="sticky left-0 z-10 border-b border-r border-border/60 bg-card px-3 py-2">
                        <p className="text-xs font-semibold text-foreground">
                          {bp.brand.name} / {bp.process.code}
                        </p>

                        <p className="mt-0.5 text-[10px] text-muted-foreground">
                          Minimum {bp.minStaff} ·{" "}
                          {bp.calendarType.replaceAll("_", " ")}
                        </p>
                      </td>

                      {dates.map((date) => {
                        const operating = isOperatingDay(
                          date,
                          bp.calendarType,
                          holidaySet,
                        );

                        const gap = coverageConflictMap.get(
                          `${bp.id}:${date}`,
                        );

                        const assigneeWorking = bp.assignments.filter(
                          (assignment) => {
                            const rosterDay = dayLookup.get(`${assignment.employee.id}:${date}`);

                            return rosterDay?.status === "WORKING";
                          },
                        ).length;

                        let label = "Off";  
                        let tone =
                          "bg-muted text-muted-foreground";

                        if (operating) {
                          if (gap) {
                            label = `${gap.availableStaff}/${gap.requiredStaff}`;
                            tone =
                              "bg-rose-100 text-rose-800";
                          } else if (assigneeWorking >= bp.minStaff) {
                            label = "OK";
                            tone =
                              "bg-teal-50 text-teal-800";
                          } else {
                            label = `${assigneeWorking}/${bp.minStaff}`;
                            tone =
                              "bg-amber-100 text-amber-800";
                          }
                        }

                        return (
                          <td
                            key={`${bp.id}-${date}`}
                            className="border-b border-border/50 px-0.5 py-1.5 text-center"
                            title={
                              gap?.message ??
                              (operating
                                ? `${assigneeWorking} of ${bp.minStaff} required employees working`
                                : "Non-operating day")
                            }
                          >
                            <span
                              className={`inline-flex min-w-9 items-center justify-center rounded-md px-1 py-1 text-[10px] font-semibold tabular-nums ${tone}`}
                            >
                              {label}
                            </span>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

export function Legend() {
  const items: Array<{
    status: DayStatus;
    label: string;
  }> = [
    { status: "WORKING", label: "Working" },
    { status: "WEEKLY_OFF", label: "Weekly off" },
    { status: "LEAVE", label: "Leave" },
    { status: "COMP_OFF", label: "Comp-off" },
    { status: "HOLIDAY", label: "Holiday" },
    { status: "UNAVAILABLE", label: "Unavailable" },
  ];

  return (
    <Card className="border-border/70 shadow-sm">
      <CardContent className="flex flex-wrap items-center gap-x-4 gap-y-3 p-3">
        {items.map((item) => (
          <div
            key={item.status}
            className="inline-flex items-center gap-1.5"
          >
            <StatusBadge status={item.status} />
            <span className="text-[11px] text-muted-foreground">
              {item.label}
            </span>
          </div>
        ))}

        <div className="inline-flex items-center gap-1.5">
          <span className="flex size-5 items-center justify-center rounded border border-rose-200 bg-rose-100 text-[10px] font-bold text-rose-800">
            <AlertTriangle className="size-3" />
          </span>
          <span className="text-[11px] text-muted-foreground">
            Linked to coverage gap
          </span>
        </div>
      </CardContent>
    </Card>
  );
}
