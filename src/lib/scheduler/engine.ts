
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

  /**
   * Backward-compatible assignment list.
   * Used when assignmentPeriods is not provided.
   */
  assigneeIds: string[];

  /**
   * When supplied, assignments are evaluated against
   * their effective date range.
   */
  assignmentPeriods?: SchedulerAssignment[];

  /**
   * Employees who have BOTH training and authorization.
   *
   * When supplied, only these employees can count toward
   * coverage. An empty array means nobody is eligible.
   *
   * When omitted, the legacy assignment behavior is retained.
   */
  eligibleEmployeeIds?: string[];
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

  /**
   * Optional overrides after generation/manual edits:
   * employeeId:date -> DayStatus
   */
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
// HELPERS
// --------------------------------------------------

function validateEmployeeWeeklyOffs(
  employee: SchedulerEmployee,
) {
  const validWeekdays = [
    "SUNDAY",
    "MONDAY",
    "TUESDAY",
    "WEDNESDAY",
    "THURSDAY",
    "FRIDAY",
    "SATURDAY",
  ];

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
      validWeekdays.includes(day),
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

function overrideKey(employeeId: string, date: string) {
  return `${employeeId}:${date}`;
}

function isValidDateOnly(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const parsed = new Date(`${value}T00:00:00.000Z`);

  return (
    !Number.isNaN(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === value
  );
}

function isAssignmentActive(
  assignment: SchedulerAssignment,
  date: string,
) {
  const startsBeforeOrOnDate =
    assignment.validFrom === null ||
    assignment.validFrom <= date;

  const endsAfterOrOnDate =
    assignment.validTo === null ||
    assignment.validTo >= date;

  return startsBeforeOrOnDate && endsAfterOrOnDate;
}

/**
 * Returns employees who are assigned and eligible on a particular date.
 *
 * Assignment periods are inclusive:
 * validFrom <= date <= validTo.
 */
function getActiveAssigneeIds(
  bp: SchedulerBrandProcess,
  date: string,
  activeEmployeeIds?: Set<string>,
): string[] {
  const assignedIds = bp.assignmentPeriods
    ? bp.assignmentPeriods
      .filter((assignment) =>
        isAssignmentActive(assignment, date),
      )
      .map((assignment) => assignment.employeeId)
    : bp.assigneeIds;

  const eligibleSet =
    bp.eligibleEmployeeIds === undefined
      ? null
      : new Set(bp.eligibleEmployeeIds);

  return [...new Set(assignedIds)].filter((id) => {
    if (activeEmployeeIds && !activeEmployeeIds.has(id)) {
      return false;
    }

    if (eligibleSet && !eligibleSet.has(id)) {
      return false;
    }

    return true;
  });
}


function isAvailableStatus(status: DayStatus | undefined) {
  return status === "WORKING";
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
// BACKUP SUGGESTIONS
// --------------------------------------------------

function findBackups(
  bp: SchedulerBrandProcess,
  date: string,
  dayMap: Map<string, DayStatus>,
  employees: SchedulerEmployee[],
  brandProcesses: SchedulerBrandProcess[],
  employeeIds?: Set<string>,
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

  const sameProcessElsewhere = brandProcesses.filter(
    (other) =>
      other.processId === bp.processId &&
      other.id !== bp.id,
  );

  const candidates = new Map<
    string,
    { name: string; samePod: boolean }
  >();

  const primaryAssignee = employeeById.get(
    getActiveAssigneeIds(bp, date, employeeIds)[0] ?? "",
  );

  for (const other of sameProcessElsewhere) {
    const otherAssignees = getActiveAssigneeIds(
      other,
      date,
      employeeIds,
    );

    for (const employeeId of otherAssignees) {
      if (targetAssignees.has(employeeId)) {
        continue;
      }

      const status = dayMap.get(
        overrideKey(employeeId, date),
      );

      if (!isAvailableStatus(status)) {
        continue;
      }

      const employee = employeeById.get(employeeId);

      if (!employee) {
        continue;
      }

      // A backup must also be eligible for the target
      // brand-process when eligibility data is provided.
      if (
        bp.eligibleEmployeeIds !== undefined &&
        !bp.eligibleEmployeeIds.includes(employeeId)
      ) {
        continue;
      }

      const samePod =
        Boolean(employee.podId) &&
        Boolean(primaryAssignee?.podId) &&
        employee.podId === primaryAssignee?.podId;

      if (!candidates.has(employeeId)) {
        candidates.set(employeeId, {
          name: employee.name,
          samePod,
        });
      }
    }
  }

  const ranked = [...candidates.values()].sort(
    (a, b) =>
      Number(b.samePod) - Number(a.samePod),
  );

  if (ranked.length === 0) {
    return null;
  }

  return ranked
    .slice(0, 3)
    .map(
      (candidate) =>
        `${candidate.name}${candidate.samePod ? " (same pod)" : ""
        }`,
    )
    .join("; ");
}

// --------------------------------------------------
// MAIN SCHEDULER
// --------------------------------------------------

/**
 * Coverage-first monthly roster generator.
 *
 * Hard constraints:
 * - Leave, comp-off and unavailability
 * - Brand-process operating calendars
 * - Assignment validity periods
 * - Training and authorization eligibility
 * - Minimum staffing requirements
 *
 * Soft constraints:
 * - Preferred weekly offs
 * - Public holiday offs when coverage permits
 *
 * Public holidays are not automatic employee offs.
 * ALWAYS_ON processes may still require employees to work.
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
  const holidaySet = new Set(input.holidays);

  const employeeIds = new Set(
    input.employees.map((employee) => employee.id),
  );

  for (const employee of input.employees) {
    if (!employee.id || !employee.name) {
      throw new Error("Every scheduler employee must have an ID and name.");
    }

    validateEmployeeWeeklyOffs(employee);
  }

  // Validate input before generating the roster.
  for (const bp of input.brandProcesses) {
    if (
      !Number.isInteger(bp.minStaff) ||
      bp.minStaff < 1
    ) {
      throw new Error(
        `Invalid minimum staffing requirement for ${bp.brandName} / ${bp.processName}.`,
      );
    }

    for (const assignment of bp.assignmentPeriods ?? []) {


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
    }
  }

  const availabilityByEmpDate = new Map<string, SchedulerAvailability>();

  // Validate availability before adding it to the map.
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
  }

  // Store validated availability.
  for (const availability of input.availability) {
    availabilityByEmpDate.set(
      overrideKey(
        availability.employeeId,
        availability.date,
      ),
      availability,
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

      // Leave, comp-off and unavailability take precedence.
      if (availability) {
        dayMap.set(key, hardStatusFromAvailability(availability.kind));
        continue;
      }

      const override = input.dayOverrides?.[key];

      const weekday = weekdayOf(date);
      const weekdayName = WEEKDAY_NAMES[weekday].toUpperCase() as Weekday;

      const isMandatoryWeeklyOff =
        employee.weeklyOffPolicy === "MANDATORY" &&
        employee.weeklyOffDays.includes(weekdayName);

      if (isMandatoryWeeklyOff) {
        // A manual WORKING override cannot bypass a mandatory weekly off.
        if (override === "WORKING") {
          throw new Error(
            `Cannot assign ${employee.name} to work on their mandatory weekly off (${date}).`,
          );
        }

        // Preserve an explicit non-working override.
        dayMap.set(key, override ?? "WEEKLY_OFF");
        continue;
      }

      // Preserve valid manual overrides for other days.
      if (override) {
        dayMap.set(key, override);
        continue;
      }

      dayMap.set(key, "WORKING");
    }
  }

  // ------------------------------------------------
  // COVERAGE CHECK
  // ------------------------------------------------

  function coverageHoldsWithout(
    employeeId: string,
    date: string,
    covered: SchedulerBrandProcess[],
  ): {
    ok: boolean;
    blocking: SchedulerBrandProcess[];
  } {
    const blocking: SchedulerBrandProcess[] = [];

    for (const bp of covered) {
      if (!isOperatingDay(date, bp.calendarType, holidaySet)) {
        continue;
      }

      const activeAssignees = getActiveAssigneeIds(
        bp,
        date,
        employeeIds,
      );

      const available = activeAssignees.filter((id) => {
        if (id === employeeId) return false;

        return isAvailableStatus(
          dayMap.get(overrideKey(id, date)),
        );
      }).length;

      if (available < bp.minStaff) {
        blocking.push(bp);
      }
    }

    return {
      ok: blocking.length === 0,
      blocking,
    };
  }

  // ------------------------------------------------
  // PASS 2: PREFERRED WEEKLY OFFS + HOLIDAYS
  // ------------------------------------------------

  for (const employee of input.employees) {


    for (const date of dates) {
      const key = overrideKey(employee.id, date);

      if (input.dayOverrides?.[key]) {
        continue;
      }

      if (availabilityByEmpDate.has(key)) {
        continue;
      }

      const current = dayMap.get(key);

      if (current !== "WORKING") {
        continue;
      }

      const wantsHoliday = holidaySet.has(date);

      const weekday = weekdayOf(date);
      const weekdayName = WEEKDAY_NAMES[weekday].toUpperCase() as Weekday;

      const wantsWeeklyOff = employee.weeklyOffPolicy === "PREFERRED" && employee.weeklyOffDays.includes(weekdayName);

      if (!wantsHoliday && !wantsWeeklyOff) {
        continue;
      }

      const status: DayStatus = wantsWeeklyOff? "WEEKLY_OFF" : "HOLIDAY";

      const covered = input.brandProcesses.filter((bp) =>
        getActiveAssigneeIds(bp, date, employeeIds).includes(employee.id)
      );
      const { ok, blocking } =
        coverageHoldsWithout(
          employee.id,
          date,
          covered,
        );

      if (ok) {
        dayMap.set(key, status);
        continue;
      }

      if (wantsWeeklyOff) {
        softConflicts.push({
          date,
          brandProcessId: blocking[0]?.id ?? "",
          brandName: blocking[0]?.brandName ?? "—",
          processName: blocking[0]?.processName ?? "—",
          severity: "SOFT",
          message:
            `${employee.name}'s preferred ` +
            `${WEEKDAY_NAMES[weekday]} off was skipped to keep coverage on ` +
            `${blocking.map((bp) => `${bp.brandName} ${bp.processName}`).join(", ")}.`,
          requiredStaff: 1,
          availableStaff: 0,
          backupSuggestion: null,
        });
      } else if (wantsHoliday) {
        softConflicts.push({
          date,
          brandProcessId: blocking[0]?.id ?? "",
          brandName: blocking[0]?.brandName ?? "—",
          processName: blocking[0]?.processName ?? "—",
          severity: "SOFT",
          message: `${employee.name} stayed working on public holiday ` +
            `${date} to cover ${blocking.map((bp) => `${bp.brandName} ${bp.processName}`).join(", ")}.`,
          requiredStaff: 1,
          availableStaff: 0,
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

      const activeAssignees = getActiveAssigneeIds(
        bp,
        date,
        employeeIds,
      );

      const statuses = activeAssignees.map(
        (employeeId) => ({
          id: employeeId,
          status:
            dayMap.get(
              overrideKey(employeeId, date),
            ) ?? "WORKING",
        }),
      );

      const available = statuses.filter((item) =>
        isAvailableStatus(item.status),
      );

      if (available.length >= bp.minStaff) {
        continue;
      }

      const blocked = statuses
        .filter(
          (item) =>
            !isAvailableStatus(item.status),
        )
        .map((item) => {
          const name =
            input.employees.find(
              (employee) =>
                employee.id === item.id,
            )?.name ?? item.id;

          return (
            `${name} (` +
            `${item.status.toLowerCase().replace("_", " ")})`
          );
        });

      const sole =
        activeAssignees.length === 1
          ? " They are the only active eligible assignee for this brand-process."
          : "";

      const noAssignments =
        activeAssignees.length === 0
          ? " No active, eligible employees are assigned."
          : "";

      hardConflicts.push({
        date,
        brandProcessId: bp.id,
        brandName: bp.brandName,
        processName: bp.processName,
        severity: "HARD",
        message:
          `${bp.brandName} / ${bp.processName} needs ` +
          `${bp.minStaff} on ${date} but only ` +
          `${available.length} available.` +
          `${sole}${noAssignments}` +
          (blocked.length
            ? ` Unavailable: ${blocked.join("; ")}.`
            : ""),
        requiredStaff: bp.minStaff,
        availableStaff: available.length,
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
  // BUILD FINAL DAY PLAN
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
  // BUILD AUTOMATIC ALLOCATION PLAN
  // ------------------------------------------------

  const allocations: RosterAllocationPlan[] = [];

  const allocationKeys = new Set<string>();

  for (const date of dates) {
    for (const bp of input.brandProcesses) {
      // Do not allocate employees on non-operating days.
      if (
        !isOperatingDay(
          date,
          bp.calendarType,
          holidaySet,
        )
      ) {
        continue;
      }

      // Get employees assigned to this process
      // whose assignment is active on this date.
      const activeAssignees = getActiveAssigneeIds(
        bp,
        date,
        employeeIds,
      );

      for (const employeeId of activeAssignees) {
        const status =
          dayMap.get(
            overrideKey(employeeId, date),
          ) ?? "WORKING";

        // Only employees with an available working status
        // can receive generated allocations.
        if (!isAvailableStatus(status)) {
          continue;
        }

        const key = [
          employeeId,
          date,
          bp.id,
        ].join("|");

        // Prevent duplicate employee/day/process allocations.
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
  // RETURN FINAL SCHEDULER RESULT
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
 * Revalidate after a manual day change without
 * regenerating unrelated weekly offs.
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
