
import {
  eachDayOfInterval,
  endOfMonth,
  format,
  getDay,
  isValid,
  parseISO,
  startOfMonth,
} from "date-fns";

import type {
  Weekday,
  WeeklyOffPolicy,
} from "@prisma/client";
/**
 * Date-only helpers.
 *
 * Date keys use YYYY-MM-DD and represent calendar dates,
 * not timestamps. Avoid converting these keys to UTC.
 */

const DATE_KEY_REGEX = /^\d{4}-\d{2}-\d{2}$/;

// --------------------------------------------------
// Weekday constants and options
// --------------------------------------------------

export const WEEKDAY_NAMES = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;

/**
 * Maps JavaScript weekday order (Sunday = 0)
 * to Prisma Weekday enum values.
 */
export const WEEKDAYS: {
  value: Weekday;
  label: (typeof WEEKDAY_NAMES)[number];
}[] = [
  { value: "SUNDAY", label: "Sunday" },
  { value: "MONDAY", label: "Monday" },
  { value: "TUESDAY", label: "Tuesday" },
  { value: "WEDNESDAY", label: "Wednesday" },
  { value: "THURSDAY", label: "Thursday" },
  { value: "FRIDAY", label: "Friday" },
  { value: "SATURDAY", label: "Saturday" },
];

/**
 * Weekly-off policy options for forms.
 */

export const WEEKLY_OFF_POLICY_OPTIONS: {
  value: WeeklyOffPolicy;
  label: string;
  description: string;
}[] = [
  {
    value: "MANDATORY",
    label: "Mandatory",
    description: "The scheduler must keep these days off.",
  },
  {
    value: "PREFERRED",
    label: "Preferred",
    description:
      "The scheduler may schedule work on these days when coverage requires it.",
  },
];

// --------------------------------------------------
// Weekly-off calculations
// --------------------------------------------------

/**
 * Calculates the maximum consecutive working days
 * in a repeating seven-day schedule.
 *
 * Example:
 * Sunday off                 -> 6 days
 * Saturday and Sunday off    -> 5 days
 * Sunday and Wednesday off   -> 3 days
 *
 * Returns null if no weekly off days are selected.
 */
export function calculateMaxConsecutiveWorkDays(
  weeklyOffDays: Weekday[],
): number | null {
  if (!Array.isArray(weeklyOffDays)) {
    throw new Error("Weekly off days must be an array.");
  }

  if (weeklyOffDays.length === 0) {
    return null;
  }

  if (new Set(weeklyOffDays).size !== weeklyOffDays.length) {
    throw new Error("Duplicate weekly off days are not allowed.");
  }

  const weekdayIndexes = weeklyOffDays.map((day) => {
    const index = WEEKDAYS.findIndex(
      (weekday) => weekday.value === day,
    );

    if (index === -1) {
      throw new Error(`Invalid weekday: ${day}`);
    }

    return index;
  });

  const sortedIndexes = weekdayIndexes.sort((a, b) => a - b);

  let maximum = 0;

  for (let i = 0; i < sortedIndexes.length; i++) {
    const current = sortedIndexes[i];

    const next =
      i === sortedIndexes.length - 1
        ? sortedIndexes[0] + 7
        : sortedIndexes[i + 1];

    maximum = Math.max(maximum, next - current - 1);
  }

  return maximum;
}

// --------------------------------------------------
// Date helpers
// --------------------------------------------------

export function isValidDateKey(dateKey: string): boolean {
  if (!DATE_KEY_REGEX.test(dateKey)) return false;

  const parsed = parseISO(dateKey);

  return isValid(parsed) && format(parsed, "yyyy-MM-dd") === dateKey;
}

export function toDateKey(date: Date): string {
  if (!isValid(date)) {
    throw new Error("Invalid date provided");
  }

  return format(date, "yyyy-MM-dd");
}

export function monthDays(year: number, month: number): string[] {
  if (!Number.isInteger(year) || year < 1 || year > 9999) {
    throw new Error("Year must be an integer between 1 and 9999");
  }

  if (!Number.isInteger(month) || month < 1 || month > 12) {
    throw new Error("Month must be an integer between 1 and 12");
  }

  const start = startOfMonth(new Date(year, month - 1, 1));
  const end = endOfMonth(start);

  return eachDayOfInterval({ start, end }).map(toDateKey);
}

export function weekdayOf(dateKey: string): number {
  if (!isValidDateKey(dateKey)) {
    throw new Error(`Invalid date key: ${dateKey}`);
  }

  return getDay(parseISO(dateKey));
}

export function isSunday(dateKey: string): boolean {
  return weekdayOf(dateKey) === 0;
}

export function monthLabel(year: number, month: number): string {
  if (!Number.isInteger(year) || year < 1 || year > 9999) {
    throw new Error("Invalid year");
  }

  if (!Number.isInteger(month) || month < 1 || month > 12) {
    throw new Error("Invalid month");
  }

  return format(new Date(year, month - 1, 1), "MMMM yyyy");
}
