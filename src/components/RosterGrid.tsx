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
import { monthDays, weekdayOf } from "@/lib/dates";
import { isOperatingDay } from "@/lib/scheduler";
import { DayEditForm } from "./DayEditForm";
import { StatusBadge } from "./StatusBadge";

type Emp = Employee & {
  pod: Pod | null;
  assignments: Array<{
    brandProcess: BrandProcess & { brand: Brand; process: Process };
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
  canEdit = true,
}: Props) {
  const dates = monthDays(year, month);
  const holidaySet = new Set(holidays);
  const dayLookup = new Map(
    days.map((d) => [`${d.employeeId}:${d.date}`, d.status]),
  );

  const hardGapKeys = new Set(
    conflicts
      .filter((c) => c.severity === "HARD")
      .flatMap((c) => {
        const bp = brandProcesses.find((b) => b.id === c.brandProcessId);
        if (!bp) return [] as string[];
        return bp.assignments.map(
          (a) => `${a.employee.id}:${c.date}`,
        );
      }),
  );

  let filtered = employees;
  if (view === "pod" && podId) {
    filtered = employees.filter((e) => e.podId === podId);
  }
  if (view === "employee" && employeeId) {
    filtered = employees.filter((e) => e.id === employeeId);
  }
  if (view === "brand" && brandId) {
    filtered = employees.filter((e) =>
      e.assignments.some((a) => a.brandProcess.brandId === brandId),
    );
  }
  if (view === "process" && processId) {
    filtered = employees.filter((e) =>
      e.assignments.some((a) => a.brandProcess.processId === processId),
    );
  }

  const byPod = new Map<string, Emp[]>();
  for (const emp of filtered) {
    const key = emp.pod?.name ?? "Unassigned";
    if (!byPod.has(key)) byPod.set(key, []);
    byPod.get(key)!.push(emp);
  }

  const coverageRows =
    view === "brand" && brandId
      ? brandProcesses.filter((bp) => bp.brandId === brandId)
      : view === "process" && processId
        ? brandProcesses.filter((bp) => bp.processId === processId)
        : [];

  return (
    <div className="space-y-6">
      <div className="overflow-auto rounded-lg border border-stone-200 bg-white shadow-sm">
        <table className="min-w-full border-collapse text-xs">
          <thead>
            <tr className="bg-stone-50 text-left">
              <th className="sticky left-0 z-10 min-w-44 border-b border-r border-stone-200 bg-stone-50 px-3 py-2 font-semibold text-stone-700">
                Employee
              </th>
              {dates.map((date) => {
                const day = Number(date.slice(-2));
                const wd = weekdayOf(date);
                const isSun = wd === 0;
                return (
                  <th
                    key={date}
                    className={`min-w-10 border-b border-stone-200 px-1 py-2 text-center font-medium ${isSun ? "bg-stone-100 text-stone-500" : "text-stone-700"
                      }`}
                    title={date}
                  >
                    <div>{day}</div>
                    <div className="text-[10px] font-normal">
                      {"SMTWTFS"[wd]}
                    </div>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {[...byPod.entries()].map(([podName, emps]) => (
              <Fragment key={`pod-${podName}`}>
                <tr>
                  <td
                    colSpan={dates.length + 1}
                    className="bg-[#efe8dc] px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-stone-700"
                  >
                    Pod {podName}
                  </td>
                </tr>
                {emps.map((emp) => (
                  <tr key={emp.id} className="hover:bg-stone-50/80">
                    <td className="sticky left-0 z-10 border-b border-r border-stone-100 bg-white px-3 py-1.5">
                      <div className="font-medium text-stone-900">{emp.name}</div>
                      <div className="text-[10px] text-stone-500">
                        {emp.role}
                        {emp.assignments.length > 0 &&
                          ` · ${emp.assignments
                            .slice(0, 2)
                            .map(
                              (a) =>
                                `${a.brandProcess.brand.name}/${a.brandProcess.process.code}`,
                            )
                            .join(", ")}${emp.assignments.length > 2 ? "…" : ""
                          }`}
                      </div>
                    </td>
                    {dates.map((date) => {
                      const status =
                        (dayLookup.get(`${emp.id}:${date}`) as DayStatus) ??
                        "WORKING";
                      const hasGap = hardGapKeys.has(`${emp.id}:${date}`);
                      return (
                        <td
                          key={`${emp.id}-${date}`}
                          className="border-b border-stone-100 px-0.5 py-1 text-center"
                        >
                          {canEdit ? (
                            <DayEditForm
                              year={year}
                              month={month}
                              employeeId={emp.id}
                              date={date}
                              status={status}
                              hasGap={hasGap}
                            />
                          ) : (
                            <StatusBadge status={status} hasGap={hasGap} title={`${date}: ${status}`} />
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

      {coverageRows.length > 0 && (
        <div className="overflow-auto rounded-lg border border-stone-200 bg-white shadow-sm">
          <div className="border-b border-stone-200 bg-stone-50 px-3 py-2 text-sm font-semibold text-stone-800">
            Coverage by process
          </div>
          <table className="min-w-full border-collapse text-xs">
            <thead>
              <tr>
                <th className="sticky left-0 min-w-44 border-b border-r bg-white px-3 py-2 text-left">
                  Brand / Process
                </th>
                {dates.map((date) => (
                  <th
                    key={date}
                    className="min-w-10 border-b px-1 py-2 text-center text-stone-600"
                  >
                    {Number(date.slice(-2))}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {coverageRows.map((bp) => (
                <tr key={bp.id}>
                  <td className="sticky left-0 border-b border-r bg-white px-3 py-1.5">
                    <div className="font-medium">
                      {bp.brand.name} / {bp.process.code}
                    </div>
                    <div className="text-[10px] text-stone-500">
                      min {bp.minStaff} · {bp.calendarType.replaceAll("_", " ")}
                    </div>
                  </td>
                  {dates.map((date) => {
                    const operating = isOperatingDay(
                      date,
                      bp.calendarType,
                      holidaySet,
                    );
                    const gap = conflicts.find(
                      (c) =>
                        c.severity === "HARD" &&
                        c.date === date &&
                        c.brandProcessId === bp.id,
                    );
                    const assigneeWorking = bp.assignments.filter((a) => {
                      const s = dayLookup.get(`${a.employee.id}:${date}`);
                      return s === "WORKING";
                    }).length;

                    let label = "off";
                    let cls = "bg-stone-100 text-stone-500";
                    if (operating) {
                      if (gap) {
                        label = `${gap.availableStaff}/${gap.requiredStaff}`;
                        cls = "bg-rose-100 text-rose-900";
                      } else if (assigneeWorking >= bp.minStaff) {
                        label = "OK";
                        cls = "bg-emerald-100 text-emerald-900";
                      } else {
                        label = `${assigneeWorking}/${bp.minStaff}`;
                        cls = "bg-amber-100 text-amber-900";
                      }
                    }
                    return (
                      <td
                        key={`${bp.id}-${date}`}
                        className="border-b px-0.5 py-1 text-center"
                        title={gap?.message}
                      >
                        <span
                          className={`inline-flex min-w-8 justify-center rounded px-1 py-0.5 text-[10px] font-semibold ${cls}`}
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
      )}
    </div>
  );
}

export function Legend() {
  const items: Array<{ status: DayStatus; label: string }> = [
    { status: "WORKING", label: "Working" },
    { status: "WEEKLY_OFF", label: "Weekly off" },
    { status: "LEAVE", label: "Leave" },
    { status: "COMP_OFF", label: "Comp-off" },
    { status: "HOLIDAY", label: "Holiday" },
    { status: "UNAVAILABLE", label: "Unavailable" },
  ];
  return (
    <div className="flex flex-wrap items-center gap-3 text-xs text-stone-600">
      {items.map((item) => (
        <span key={item.status} className="inline-flex items-center gap-1.5">
          <StatusBadge status={item.status} />
          {item.label}
        </span>
      ))}
      <span className="inline-flex items-center gap-1.5">
        <span className="rounded border border-rose-300 bg-rose-200 px-1.5 py-0.5 text-[11px] font-semibold text-rose-950">
          !
        </span>
        Linked to coverage gap
      </span>
    </div>
  );
}
