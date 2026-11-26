import {
  eachDayOfInterval,
  endOfMonth,
  format,
  getDay,
  parseISO,
  startOfMonth,
} from "date-fns";

/** YYYY-MM-DD helpers — store dates as strings to avoid timezone drift. */
export function toDateKey(date: Date): string {
  return format(date, "yyyy-MM-dd");
}

export function monthDays(year: number, month: number): string[] {
  const start = startOfMonth(new Date(year, month - 1, 1));
  const end = endOfMonth(start);
  return eachDayOfInterval({ start, end }).map(toDateKey);
}

export function weekdayOf(dateKey: string): number {
  return getDay(parseISO(dateKey)); // 0=Sun .. 6=Sat
}

export function isSunday(dateKey: string): boolean {
  return weekdayOf(dateKey) === 0;
}

export function monthLabel(year: number, month: number): string {
  return format(new Date(year, month - 1, 1), "MMMM yyyy");
}

export const WEEKDAY_NAMES = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;
