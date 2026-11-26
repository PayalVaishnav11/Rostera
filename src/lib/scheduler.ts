import type { CalendarType, DayStatus } from "@prisma/client";
import { isSunday, monthDays, weekdayOf, WEEKDAY_NAMES } from "./dates";

export type SchedulerEmployee = {
  id: string;
  name: string;
  preferredWeeklyOff: number;
  podId: string | null;
};

export type SchedulerBrandProcess = {
  id: string;
  brandId: string;
  brandName: string;
  processId: string;
  processName: string;
  calendarType: CalendarType;
  minStaff: number;
  assigneeIds: string[];
};

export type SchedulerAvailability = {
  employeeId: string;
  date: string;
  kind: "LEAVE" | "COMP_OFF" | "UNAVAILABLE";
};

export type SchedulerInput = {
  year: number;
  month: number;
  employees: SchedulerEmployee[];
  brandProcesses: SchedulerBrandProcess[];
  holidays: string[]; // YYYY-MM-DD
  availability: SchedulerAvailability[];
  /** Optional overrides after generation / manual edits: employeeId+date -> status */
  dayOverrides?: Record<string, DayStatus>;
};

export type RosterDayPlan = {
  employeeId: string;
  date: string;
  status: DayStatus;
};

export type ConflictPlan = {
  date: string;
  brandProcessId: string;
  brandName: string;
  processName: string;
  severity: "HARD" | "SOFT";
  message: string;
  requiredStaff: number;
  availableStaff: number;
  backupSuggestion: string | null;
};

export type SchedulerResult = {
  days: RosterDayPlan[];
  conflicts: ConflictPlan[];
};

function overrideKey(employeeId: string, date: string): string {
  return `${employeeId}:${date}`;
}

export function isOperatingDay(
  date: string,
  calendarType: CalendarType,
  holidaySet: Set<string>,
): boolean {
  const holiday = holidaySet.has(date);
  const sunday = isSunday(date);

  switch (calendarType) {
    case "ALWAYS_ON":
      return true;
    case "HOLIDAYS_OFF":
      return !holiday;
    case "SUNDAY_AND_HOLIDAYS_OFF":
      return !sunday && !holiday;
    default:
      return !sunday && !holiday;
  }
}

function hardStatusFromAvailability(
  kind: SchedulerAvailability["kind"],
): DayStatus {
  switch (kind) {
    case "LEAVE":
      return "LEAVE";
    case "COMP_OFF":
      return "COMP_OFF";
    case "UNAVAILABLE":
      return "UNAVAILABLE";
  }
}

function isAvailableStatus(status: DayStatus): boolean {
  return status === "WORKING";
}

function findBackups(
  bp: SchedulerBrandProcess,
  date: string,
  dayMap: Map<string, DayStatus>,
  employees: SchedulerEmployee[],
  brandProcesses: SchedulerBrandProcess[],
): string | null {
  const assigneeSet = new Set(bp.assigneeIds);
  const employeeById = new Map(employees.map((e) => [e.id, e]));

  const sameProcessElsewhere = brandProcesses.filter(
    (other) =>
      other.processId === bp.processId && other.id !== bp.id,
  );

  const candidates = new Map<string, { name: string; samePod: boolean }>();

  for (const other of sameProcessElsewhere) {
    for (const empId of other.assigneeIds) {
      if (assigneeSet.has(empId)) continue;
      const status = dayMap.get(overrideKey(empId, date));
      if (!status || !isAvailableStatus(status)) continue;
      const emp = employeeById.get(empId);
      if (!emp) continue;
      const primaryAssignee = employeeById.get(bp.assigneeIds[0] ?? "");
      const samePod =
        !!emp.podId && !!primaryAssignee?.podId && emp.podId === primaryAssignee.podId;
      if (!candidates.has(empId)) {
        candidates.set(empId, { name: emp.name, samePod });
      }
    }
  }

  const ranked = [...candidates.values()].sort((a, b) =>
    Number(b.samePod) - Number(a.samePod),
  );
  if (ranked.length === 0) return null;
  return ranked
    .slice(0, 3)
    .map((c) => `${c.name}${c.samePod ? " (same pod)" : ""}`)
    .join("; ");
}

/**
 * Coverage-first monthly roster generator.
 * Hard constraints: leave/comp-off/unavailable, brand-process operating calendars, minStaff.
 * Soft constraints: preferred weekly offs (granted only when coverage still holds).
 */
export function generateRoster(input: SchedulerInput): SchedulerResult {
  const dates = monthDays(input.year, input.month);
  const holidaySet = new Set(input.holidays);
  const availabilityByEmpDate = new Map<string, SchedulerAvailability>();
  for (const a of input.availability) {
    availabilityByEmpDate.set(overrideKey(a.employeeId, a.date), a);
  }

  const dayMap = new Map<string, DayStatus>();
  const softConflicts: ConflictPlan[] = [];

  // Pass 1: hard offs + default WORKING
  // Public holidays are NOT automatic employee offs — ALWAYS_ON brands still need people.
  for (const emp of input.employees) {
    for (const date of dates) {
      const key = overrideKey(emp.id, date);
      const override = input.dayOverrides?.[key];
      if (override) {
        dayMap.set(key, override);
        continue;
      }
      const avail = availabilityByEmpDate.get(key);
      if (avail) {
        dayMap.set(key, hardStatusFromAvailability(avail.kind));
        continue;
      }
      dayMap.set(key, "WORKING");
    }
  }

  function coverageHoldsWithout(
    empId: string,
    date: string,
    covered: SchedulerBrandProcess[],
  ): { ok: boolean; blocking: string[] } {
    const blocking: string[] = [];
    for (const bp of covered) {
      if (!isOperatingDay(date, bp.calendarType, holidaySet)) continue;
      const available = bp.assigneeIds.filter((id) => {
        if (id === empId) return false;
        return isAvailableStatus(dayMap.get(overrideKey(id, date)) ?? "WORKING");
      }).length;
      if (available < bp.minStaff) {
        blocking.push(`${bp.brandName} ${bp.processName}`);
      }
    }
    return { ok: blocking.length === 0, blocking };
  }

  // Pass 2: grant holiday / preferred weekly offs only when coverage still holds
  for (const emp of input.employees) {
    const covered = input.brandProcesses.filter((bp) =>
      bp.assigneeIds.includes(emp.id),
    );

    for (const date of dates) {
      const key = overrideKey(emp.id, date);
      if (input.dayOverrides?.[key]) continue;
      if (availabilityByEmpDate.has(key)) continue;
      const current = dayMap.get(key);
      if (current !== "WORKING") continue;

      const wantsHoliday = holidaySet.has(date);
      const wantsWeeklyOff = weekdayOf(date) === emp.preferredWeeklyOff;
      if (!wantsHoliday && !wantsWeeklyOff) continue;

      const status: DayStatus = wantsHoliday ? "HOLIDAY" : "WEEKLY_OFF";
      const { ok, blocking } = coverageHoldsWithout(emp.id, date, covered);

      if (ok) {
        dayMap.set(key, status);
      } else if (wantsWeeklyOff && !wantsHoliday) {
        softConflicts.push({
          date,
          brandProcessId: covered[0]?.id ?? "",
          brandName: covered[0]?.brandName ?? "—",
          processName: covered[0]?.processName ?? "—",
          severity: "SOFT",
          message: `${emp.name}'s preferred ${WEEKDAY_NAMES[emp.preferredWeeklyOff]} off was skipped to keep coverage on ${blocking.join(", ")}.`,
          requiredStaff: 1,
          availableStaff: 0,
          backupSuggestion: null,
        });
      } else if (wantsHoliday) {
        softConflicts.push({
          date,
          brandProcessId: covered[0]?.id ?? "",
          brandName: covered[0]?.brandName ?? "—",
          processName: covered[0]?.processName ?? "—",
          severity: "SOFT",
          message: `${emp.name} stayed working on public holiday ${date} to cover ${blocking.join(", ")}.`,
          requiredStaff: 1,
          availableStaff: 0,
          backupSuggestion: null,
        });
      }
    }
  }

  // Pass 3: hard coverage conflicts + backup suggestions
  const hardConflicts: ConflictPlan[] = [];
  for (const date of dates) {
    for (const bp of input.brandProcesses) {
      if (!isOperatingDay(date, bp.calendarType, holidaySet)) continue;

      const statuses = bp.assigneeIds.map((id) => ({
        id,
        status: dayMap.get(overrideKey(id, date)) ?? "WORKING",
      }));
      const available = statuses.filter((s) => isAvailableStatus(s.status));
      if (available.length >= bp.minStaff) continue;

      const blocked = statuses
        .filter((s) => !isAvailableStatus(s.status))
        .map((s) => {
          const name =
            input.employees.find((e) => e.id === s.id)?.name ?? s.id;
          return `${name} (${s.status.toLowerCase().replace("_", " ")})`;
        });

      const sole =
        bp.assigneeIds.length === 1
          ? ` They are the only assignee for this brand-process.`
          : "";

      hardConflicts.push({
        date,
        brandProcessId: bp.id,
        brandName: bp.brandName,
        processName: bp.processName,
        severity: "HARD",
        message: `${bp.brandName} / ${bp.processName} needs ${bp.minStaff} on ${date} but only ${available.length} available.${sole}${
          blocked.length ? ` Unavailable: ${blocked.join("; ")}.` : " No employees assigned."
        }`,
        requiredStaff: bp.minStaff,
        availableStaff: available.length,
        backupSuggestion: findBackups(
          bp,
          date,
          dayMap,
          input.employees,
          input.brandProcesses,
        ),
      });
    }
  }

  const days: RosterDayPlan[] = [];
  for (const emp of input.employees) {
    for (const date of dates) {
      days.push({
        employeeId: emp.id,
        date,
        status: dayMap.get(overrideKey(emp.id, date)) ?? "WORKING",
      });
    }
  }

  return {
    days,
    conflicts: [...hardConflicts, ...softConflicts],
  };
}

/** Re-validate after a manual day change without regenerating unrelated weekly offs. */
export function validateWithOverrides(
  input: SchedulerInput,
  overrides: Record<string, DayStatus>,
): SchedulerResult {
  return generateRoster({ ...input, dayOverrides: overrides });
}
