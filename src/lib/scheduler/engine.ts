
import type {
  CalendarType,
  DayStatus,
  Weekday,
  WeeklyOffPolicy,
} from "@prisma/client";

import {
  isSunday,
  monthDays,
  weekdayOf,
  WEEKDAY_NAMES,
} from "@/lib/utils/dates";

// --------------------------------------------------
// TYPES
// --------------------------------------------------

export type SchedulerEmployee = {
  id: string;
  name: string;
  weeklyOffDays: Weekday[];
  weeklyOffPolicy: WeeklyOffPolicy;
  podId: string | null;
};

export type SchedulerAssignment = {
  employeeId: string;
  validFrom: string | null;
  validTo: string | null;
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
  assignmentPeriods?: SchedulerAssignment[];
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
  holidays: string[];
  availability: SchedulerAvailability[];
  dayOverrides?: Record<string, DayStatus>;
};

export type RosterDayPlan = {
  employeeId: string;
  date: string;
  status: DayStatus;
};

export type RosterAllocationPlan = {
  employeeId: string;
  date: string;
  brandProcessId: string;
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
  allocations: RosterAllocationPlan[];
  conflicts: ConflictPlan[];
};

// --------------------------------------------------
// CONSTANTS AND HELPERS
// --------------------------------------------------

const VALID_WEEKDAYS: Weekday[] = [
  "SUNDAY",
  "MONDAY",
  "TUESDAY",
  "WEDNESDAY",
  "THURSDAY",
  "FRIDAY",
  "SATURDAY",
];

const VALID_DAY_STATUSES: DayStatus[] = [
  "WORKING",
  "WEEKLY_OFF",
  "LEAVE",
  "COMP_OFF",
  "HOLIDAY",
  "UNAVAILABLE",
];

function overrideKey(employeeId: string, date: string) {
  return `${employeeId}:${date}`;
}

function isValidDateOnly(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const parsed = new Date(`${value}T00:00:00.000Z`);

  return (
    !Number.isNaN(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === value
  );
}

function validateEmployeeWeeklyOffs(
  employee: SchedulerEmployee,
): void {
  if (
    !Array.isArray(employee.weeklyOffDays) ||
    employee.weeklyOffDays.length < 1 ||
    employee.weeklyOffDays.length > 6
  ) {
    throw new Error(
      `Employee ${employee.name} must have between 1 and 6 weekly off days.`,
    );
  }

  if (
    new Set(employee.weeklyOffDays).size !==
    employee.weeklyOffDays.length
  ) {
    throw new Error(
      `Duplicate weekly off days for employee ${employee.name}.`,
    );
  }

  if (
    !employee.weeklyOffDays.every((day) =>
      VALID_WEEKDAYS.includes(day),
    )
  ) {
    throw new Error(
      `Invalid weekly off day for employee ${employee.name}.`,
    );
  }

  if (
    employee.weeklyOffPolicy !== "MANDATORY" &&
    employee.weeklyOffPolicy !== "PREFERRED"
  ) {
    throw new Error(
      `Invalid weekly off policy for employee ${employee.name}.`,
    );
  }
}

function isAvailableStatus(
  status: DayStatus | undefined,
): boolean {
  return status === "WORKING";
}

function isAssignmentActive(
  assignment: SchedulerAssignment,
  date: string,
): boolean {
  return (
    (assignment.validFrom === null ||
      assignment.validFrom <= date) &&
    (assignment.validTo === null ||
      assignment.validTo >= date)
  );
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

function getEmployeeName(
  employeeId: string,
  employeesById: Map<string, SchedulerEmployee>,
): string {
  return employeesById.get(employeeId)?.name ?? employeeId;
}

// --------------------------------------------------
// ASSIGNMENT RESOLUTION
// --------------------------------------------------

/**
 * Returns distinct employees with active assignments on a date.
 *
 * Assignment periods are inclusive:
 * validFrom <= date <= validTo.
 *
 * No training or authorization eligibility is used.
 */
function getActiveAssigneeIds(
  bp: SchedulerBrandProcess,
  date: string,
  activeEmployeeIds: Set<string>,
): string[] {
  const assignedIds = bp.assignmentPeriods
    ? bp.assignmentPeriods
        .filter((assignment) =>
          isAssignmentActive(assignment, date),
        )
        .map((assignment) => assignment.employeeId)
    : bp.assigneeIds;

  return [...new Set(assignedIds)].filter((employeeId) =>
    activeEmployeeIds.has(employeeId),
  );
}

// --------------------------------------------------
// OPERATING CALENDAR
// --------------------------------------------------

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

// --------------------------------------------------
// INPUT VALIDATION
// --------------------------------------------------

function validateSchedulerInput(
  input: SchedulerInput,
  dates: string[],
): void {
  const employeeIds = new Set<string>();

  for (const employee of input.employees) {
    if (!employee.id || !employee.name.trim()) {
      throw new Error(
        "Every scheduler employee must have a valid ID and name.",
      );
    }

    if (employeeIds.has(employee.id)) {
      throw new Error(
        `Duplicate scheduler employee ID: ${employee.id}.`,
      );
    }

    employeeIds.add(employee.id);
    validateEmployeeWeeklyOffs(employee);
  }

  const brandProcessIds = new Set<string>();

  for (const bp of input.brandProcesses) {
    if (!bp.id || !bp.brandId || !bp.processId) {
      throw new Error(
        "Every brand-process must have valid identifiers.",
      );
    }

    if (brandProcessIds.has(bp.id)) {
      throw new Error(
        `Duplicate brand-process ID: ${bp.id}.`,
      );
    }

    brandProcessIds.add(bp.id);

    if (
      !Number.isInteger(bp.minStaff) ||
      bp.minStaff < 0
    ) {
      throw new Error(
        `Invalid minimum staffing requirement for ${bp.brandName} / ${bp.processName}.`,
      );
    }

    if (!Array.isArray(bp.assigneeIds)) {
      throw new Error(
        `Invalid assignment list for ${bp.brandName} / ${bp.processName}.`,
      );
    }

    for (const employeeId of bp.assigneeIds) {
      if (!employeeIds.has(employeeId)) {
        throw new Error(
          `Brand-process ${bp.brandName} / ${bp.processName} references an unknown or inactive employee.`,
        );
      }
    }

    const periods = bp.assignmentPeriods ?? [];

    const periodEmployeePairs = new Set<string>();

    for (const assignment of periods) {
      if (!employeeIds.has(assignment.employeeId)) {
        throw new Error(
          `Assignment for ${bp.brandName} / ${bp.processName} references an unknown or inactive employee.`,
        );
      }

      if (
        assignment.validFrom !== null &&
        !isValidDateOnly(assignment.validFrom)
      ) {
        throw new Error(
          `Invalid assignment start date for employee ${assignment.employeeId}.`,
        );
      }

      if (
        assignment.validTo !== null &&
        !isValidDateOnly(assignment.validTo)
      ) {
        throw new Error(
          `Invalid assignment end date for employee ${assignment.employeeId}.`,
        );
      }

      if (
        assignment.validFrom !== null &&
        assignment.validTo !== null &&
        assignment.validFrom > assignment.validTo
      ) {
        throw new Error(
          `Assignment start date is after its end date for employee ${assignment.employeeId}.`,
        );
      }

      const pairKey = [
        assignment.employeeId,
        assignment.validFrom ?? "",
        assignment.validTo ?? "",
      ].join("|");

      if (periodEmployeePairs.has(pairKey)) {
        throw new Error(
          `Duplicate assignment period for employee ${assignment.employeeId} in ${bp.brandName} / ${bp.processName}.`,
        );
      }

      periodEmployeePairs.add(pairKey);
    }
  }

  const holidaySet = new Set<string>();

  for (const holiday of input.holidays) {
    if (!isValidDateOnly(holiday)) {
      throw new Error(
        `Invalid public holiday date: ${holiday}.`,
      );
    }

    if (!dates.includes(holiday)) {
      throw new Error(
        `Public holiday ${holiday} is outside the selected roster month.`,
      );
    }

    if (holidaySet.has(holiday)) {
      throw new Error(
        `Duplicate public holiday date: ${holiday}.`,
      );
    }

    holidaySet.add(holiday);
  }

  const availabilityKeys = new Set<string>();

  for (const item of input.availability) {
    if (!employeeIds.has(item.employeeId)) {
      throw new Error(
        `Availability references an unknown or inactive employee: ${item.employeeId}.`,
      );
    }

    if (!isValidDateOnly(item.date)) {
      throw new Error(
        `Invalid availability date for employee ${item.employeeId}.`,
      );
    }

    if (!dates.includes(item.date)) {
      throw new Error(
        `Availability date ${item.date} is outside the selected roster month.`,
      );
    }

    const key = overrideKey(item.employeeId, item.date);

    if (availabilityKeys.has(key)) {
      throw new Error(
        `Multiple availability records exist for employee ${item.employeeId} on ${item.date}.`,
      );
    }

    availabilityKeys.add(key);
  }

  for (const [key, status] of Object.entries(
    input.dayOverrides ?? {},
  )) {
    if (!VALID_DAY_STATUSES.includes(status)) {
      throw new Error(
        `Invalid manual day override for ${key}.`,
      );
    }
  }
}

// --------------------------------------------------
// BACKUP SUGGESTIONS
// --------------------------------------------------

/**
 * Finds potential backup employees who:
 * - Are active employees.
 * - Have an active assignment to the same process elsewhere.
 * - Are working on the requested date.
 * - Are not already assigned to the target brand-process.
 *
 * This is a suggestion only. It does not transfer an assignment
 * or guarantee that the other brand can release the employee.
 */
function findBackups(
  bp: SchedulerBrandProcess,
  date: string,
  dayMap: Map<string, DayStatus>,
  employees: SchedulerEmployee[],
  brandProcesses: SchedulerBrandProcess[],
  employeeIds: Set<string>,
): string | null {
  const targetAssignees = new Set(
    getActiveAssigneeIds(bp, date, employeeIds),
  );

  const employeeById = new Map(
    employees.map((employee) => [
      employee.id,
      employee,
    ]),
  );

  const primaryAssignee = employeeById.get(
    [...targetAssignees][0] ?? "",
  );

  const candidates = new Map<
    string,
    {
      name: string;
      samePod: boolean;
      sourceBrands: Set<string>;
    }
  >();

  for (const other of brandProcesses) {
    if (
      other.processId !== bp.processId ||
      other.id === bp.id
    ) {
      continue;
    }

    const otherAssignees = getActiveAssigneeIds(
      other,
      date,
      employeeIds,
    );

    for (const employeeId of otherAssignees) {
      if (targetAssignees.has(employeeId)) {
        continue;
      }

      if (
        !isAvailableStatus(
          dayMap.get(overrideKey(employeeId, date)),
        )
      ) {
        continue;
      }

      const employee = employeeById.get(employeeId);

      if (!employee) {
        continue;
      }

      const samePod =
        Boolean(employee.podId) &&
        Boolean(primaryAssignee?.podId) &&
        employee.podId === primaryAssignee?.podId;

      const existing = candidates.get(employeeId);

      if (existing) {
        existing.sourceBrands.add(other.brandName);
      } else {
        candidates.set(employeeId, {
          name: employee.name,
          samePod,
          sourceBrands: new Set([other.brandName]),
        });
      }
    }
  }

  const ranked = [...candidates.values()].sort(
    (a, b) =>
      Number(b.samePod) - Number(a.samePod) ||
      a.name.localeCompare(b.name),
  );

  if (ranked.length === 0) {
    return null;
  }

  return ranked
    .slice(0, 3)
    .map((candidate) => {
      const podLabel = candidate.samePod
        ? " (same pod)"
        : "";

      return (
        `${candidate.name}${podLabel} — currently assigned to ` +
        [...candidate.sourceBrands].join(", ")
      );
    })
    .join("; ");
}

// --------------------------------------------------
// MAIN SCHEDULER
// --------------------------------------------------

/**
 * Coverage-first monthly roster generator.
 *
 * Hard constraints:
 * - Leave, comp-off and unavailability.
 * - Brand-process operating calendars.
 * - Assignment validity periods.
 * - Mandatory weekly offs.
 * - Minimum staffing requirements.
 *
 * Soft constraints:
 * - Preferred weekly offs.
 * - Public holiday offs when coverage permits.
 *
 * Public holidays are not automatic employee offs.
 * ALWAYS_ON processes may still require employees to work.
 *
 * Important:
 * The current data model has no shift times or daily capacity.
 * Therefore, this engine does not claim to detect time overlaps
 * between multiple process responsibilities.
 */
export function generateRoster(
  input: SchedulerInput,
): SchedulerResult {
  if (
    !Number.isInteger(input.year) ||
    input.year < 2000 ||
    input.year > 2100
  ) {
    throw new Error("Invalid scheduler year.");
  }

  if (
    !Number.isInteger(input.month) ||
    input.month < 1 ||
    input.month > 12
  ) {
    throw new Error("Invalid scheduler month.");
  }

  const dates = monthDays(input.year, input.month);

  validateSchedulerInput(input, dates);

  const holidaySet = new Set(input.holidays);

  const employeeIds = new Set(
    input.employees.map((employee) => employee.id),
  );

  const employeesById = new Map(
    input.employees.map((employee) => [
      employee.id,
      employee,
    ]),
  );

  const availabilityByEmpDate = new Map<
    string,
    SchedulerAvailability
  >();

  for (const item of input.availability) {
    availabilityByEmpDate.set(
      overrideKey(item.employeeId, item.date),
      item,
    );
  }

  const dayMap = new Map<string, DayStatus>();
  const softConflicts: ConflictPlan[] = [];

  // ------------------------------------------------
  // PASS 1: HARD AVAILABILITY + DEFAULT WORKING
  // ------------------------------------------------

  for (const employee of input.employees) {
    for (const date of dates) {
      const key = overrideKey(employee.id, date);

      const availability = availabilityByEmpDate.get(key);

      // Approved availability takes precedence over manual
      // day overrides.
      if (availability) {
        dayMap.set(
          key,
          hardStatusFromAvailability(availability.kind),
        );

        continue;
      }

      const override = input.dayOverrides?.[key];

      const weekday = weekdayOf(date);
      const weekdayName =
        WEEKDAY_NAMES[weekday].toUpperCase() as Weekday;

      const isMandatoryWeeklyOff =
        employee.weeklyOffPolicy === "MANDATORY" &&
        employee.weeklyOffDays.includes(weekdayName);

      if (isMandatoryWeeklyOff) {
        if (override === "WORKING") {
          throw new Error(
            `Cannot assign ${employee.name} to work on their mandatory weekly off (${date}).`,
          );
        }

        dayMap.set(key, "WEEKLY_OFF");
        continue;
      }

      if (override) {
        dayMap.set(key, override);
        continue;
      }

      dayMap.set(key, "WORKING");
    }
  }

  // ------------------------------------------------
  // COVERAGE HELPERS
  // ------------------------------------------------

  function getAvailableAssigneeIds(
    bp: SchedulerBrandProcess,
    date: string,
    excludedEmployeeId?: string,
  ): string[] {
    return getActiveAssigneeIds(
      bp,
      date,
      employeeIds,
    ).filter((employeeId) => {
      if (employeeId === excludedEmployeeId) {
        return false;
      }

      return isAvailableStatus(
        dayMap.get(overrideKey(employeeId, date)),
      );
    });
  }

  function getBlockingProcessesWithout(
    employeeId: string,
    date: string,
    covered: SchedulerBrandProcess[],
  ): SchedulerBrandProcess[] {
    return covered.filter((bp) => {
      if (
        !isOperatingDay(
          date,
          bp.calendarType,
          holidaySet,
        )
      ) {
        return false;
      }

      const available = getAvailableAssigneeIds(
        bp,
        date,
        employeeId,
      );

      return available.length < bp.minStaff;
    });
  }

  // ------------------------------------------------
  // PASS 2: PREFERRED WEEKLY OFFS + PUBLIC HOLIDAYS
  // ------------------------------------------------

  /**
   * Rotate the employee processing order by month and date.
   * This reduces the persistent advantage of employees
   * appearing first in the employee query.
   */
  for (const date of dates) {
    const rotation =
      (input.year + input.month + Number(date.slice(-2))) %
      Math.max(input.employees.length, 1);

    const orderedEmployees = [
      ...input.employees.slice(rotation),
      ...input.employees.slice(0, rotation),
    ];

    for (const employee of orderedEmployees) {
      const key = overrideKey(employee.id, date);

      // Explicit day overrides are preserved.
      if (input.dayOverrides?.[key]) {
        continue;
      }

      if (availabilityByEmpDate.has(key)) {
        continue;
      }

      if (dayMap.get(key) !== "WORKING") {
        continue;
      }

      const weekday = weekdayOf(date);
      const weekdayName =
        WEEKDAY_NAMES[weekday].toUpperCase() as Weekday;

      const wantsWeeklyOff =
        employee.weeklyOffPolicy === "PREFERRED" &&
        employee.weeklyOffDays.includes(weekdayName);

      const wantsHolidayOff = holidaySet.has(date);

      if (!wantsWeeklyOff && !wantsHolidayOff) {
        continue;
      }

      const covered = input.brandProcesses.filter((bp) =>
        getActiveAssigneeIds(
          bp,
          date,
          employeeIds,
        ).includes(employee.id),
      );

      const blocking = getBlockingProcessesWithout(
        employee.id,
        date,
        covered,
      );

      if (blocking.length === 0) {
        dayMap.set(
          key,
          wantsWeeklyOff ? "WEEKLY_OFF" : "HOLIDAY",
        );

        continue;
      }

      const blockingNames = blocking
        .map(
          (bp) => `${bp.brandName} / ${bp.processName}`,
        )
        .join(", ");

      if (wantsWeeklyOff) {
        softConflicts.push({
          date,
          brandProcessId: blocking[0]?.id ?? "",
          brandName: blocking[0]?.brandName ?? "—",
          processName: blocking[0]?.processName ?? "—",
          severity: "SOFT",
          message:
            `${employee.name}'s preferred ` +
            `${WEEKDAY_NAMES[weekday]} off was deferred because ` +
            `coverage would fall below minimum for ${blockingNames}.`,
          requiredStaff: blocking[0]?.minStaff ?? 0,
          availableStaff: getAvailableAssigneeIds(
            blocking[0],
            date,
            employee.id,
          ).length,
          backupSuggestion: null,
        });
      } else if (wantsHolidayOff) {
        softConflicts.push({
          date,
          brandProcessId: blocking[0]?.id ?? "",
          brandName: blocking[0]?.brandName ?? "—",
          processName: blocking[0]?.processName ?? "—",
          severity: "SOFT",
          message:
            `${employee.name} remained working on public holiday ` +
            `${date} because coverage would fall below minimum for ` +
            `${blockingNames}.`,
          requiredStaff: blocking[0]?.minStaff ?? 0,
          availableStaff: getAvailableAssigneeIds(
            blocking[0],
            date,
            employee.id,
          ).length,
          backupSuggestion: null,
        });
      }
    }
  }

  // ------------------------------------------------
  // PASS 3: HARD COVERAGE CONFLICTS
  // ------------------------------------------------

  const hardConflicts: ConflictPlan[] = [];

  for (const date of dates) {
    for (const bp of input.brandProcesses) {
      if (
        !isOperatingDay(
          date,
          bp.calendarType,
          holidaySet,
        )
      ) {
        continue;
      }

      if (bp.minStaff === 0) {
        continue;
      }

      const activeAssignees = getActiveAssigneeIds(
        bp,
        date,
        employeeIds,
      );

      const availableAssignees =
        getAvailableAssigneeIds(bp, date);

      if (availableAssignees.length >= bp.minStaff) {
        continue;
      }

      const blocked = activeAssignees
        .filter(
          (employeeId) =>
            !isAvailableStatus(
              dayMap.get(overrideKey(employeeId, date)),
            ),
        )
        .map((employeeId) => {
          const status =
            dayMap.get(overrideKey(employeeId, date)) ??
            "UNAVAILABLE";

          return (
            `${getEmployeeName(employeeId, employeesById)} ` +
            `(${status.toLowerCase().replaceAll("_", " ")})`
          );
        });

      const noAssignments =
        activeAssignees.length === 0
          ? " No active employees are assigned to this process."
          : "";

      const insufficientAssignedStaff =
        activeAssignees.length < bp.minStaff
          ? ` Only ${activeAssignees.length} active assigned employee(s) exist, below the required ${bp.minStaff}.`
          : "";

      const unavailableEmployees =
        blocked.length > 0
          ? ` Unavailable assigned employees: ${blocked.join("; ")}.`
          : "";

      const message =
        `${bp.brandName} / ${bp.processName} requires ` +
        `${bp.minStaff} employee(s) on ${date}, but only ` +
        `${availableAssignees.length} active assigned employee(s) ` +
        `are available.` +
        noAssignments +
        insufficientAssignedStaff +
        unavailableEmployees;

      hardConflicts.push({
        date,
        brandProcessId: bp.id,
        brandName: bp.brandName,
        processName: bp.processName,
        severity: "HARD",
        message,
        requiredStaff: bp.minStaff,
        availableStaff: availableAssignees.length,
        backupSuggestion: findBackups(
          bp,
          date,
          dayMap,
          input.employees,
          input.brandProcesses,
          employeeIds,
        ),
      });
    }
  }

  // ------------------------------------------------
  // PASS 4: BUILD FINAL DAY PLAN
  // ------------------------------------------------

  const days: RosterDayPlan[] = [];

  for (const employee of input.employees) {
    for (const date of dates) {
      days.push({
        employeeId: employee.id,
        date,
        status:
          dayMap.get(
            overrideKey(employee.id, date),
          ) ?? "WORKING",
      });
    }
  }

  // ------------------------------------------------
  // PASS 5: BUILD ALLOCATION PLAN
  // ------------------------------------------------

  /**
   * An assignment represents an employee's responsibility
   * for a brand-process while that assignment is active.
   *
   * Therefore all active, working assignees receive an
   * allocation. minStaff is checked separately as a minimum
   * coverage threshold.
   *
   * This does not calculate time overlap or workload capacity.
   * Those require shift/capacity data not present in the model.
   */
  const allocations: RosterAllocationPlan[] = [];

  const allocationKeys = new Set<string>();

  for (const date of dates) {
    for (const bp of input.brandProcesses) {
      if (
        !isOperatingDay(
          date,
          bp.calendarType,
          holidaySet,
        )
      ) {
        continue;
      }

      const activeAssignees = getActiveAssigneeIds(
        bp,
        date,
        employeeIds,
      );

      for (const employeeId of activeAssignees) {
        const status = dayMap.get(
          overrideKey(employeeId, date),
        );

        if (!isAvailableStatus(status)) {
          continue;
        }

        const key = [
          employeeId,
          date,
          bp.id,
        ].join("|");

        if (allocationKeys.has(key)) {
          continue;
        }

        allocationKeys.add(key);

        allocations.push({
          employeeId,
          date,
          brandProcessId: bp.id,
        });
      }
    }
  }

  // ------------------------------------------------
  // RETURN RESULT
  // ------------------------------------------------

  return {
    days,
    allocations,
    conflicts: [
      ...hardConflicts,
      ...softConflicts,
    ],
  };
}

// --------------------------------------------------
// REVALIDATION HELPER
// --------------------------------------------------

/**
 * Revalidates after manual day changes without regenerating
 * unrelated weekly offs.
 */
export function validateWithOverrides(
  input: SchedulerInput,
  overrides: Record<string, DayStatus>,
): SchedulerResult {
  return generateRoster({
    ...input,
    dayOverrides: overrides,
  });
}
