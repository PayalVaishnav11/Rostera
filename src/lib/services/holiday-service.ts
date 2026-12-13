
import { prisma } from "@/lib/db/prisma";

const INDIA_HOLIDAY_CALENDAR_URL =
  "https://calendar.google.com/calendar/ical/en.indian%23holiday%40group.v.calendar.google.com/public/basic.ics";

type Holiday = {
  date: string;
  name: string;
};

function validateWorkspace(workspaceId: string) {
  if (!workspaceId?.trim()) {
    throw new Error("Workspace ID is required.");
  }
}

function validateYear(year: number) {
  if (!Number.isInteger(year) || year < 2000 || year > 2100) {
    throw new Error("Year must be an integer from 2000 to 2100.");
  }
}

function isValidDateOnly(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;

  const date = new Date(`${value}T00:00:00.000Z`);

  return (
    !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
}

/**
 * Unfold ICS lines.
 * In ICS, a line beginning with a space or tab continues
 * the previous physical line.
 */
function unfoldIcsLines(calendar: string): string[] {
  return calendar
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .split("\n")
    .reduce<string[]>((lines, line) => {
      if (/^[ \t]/.test(line) && lines.length > 0) {
        lines[lines.length - 1] += line.slice(1);
      } else {
        lines.push(line);
      }

      return lines;
    }, []);
}

/**
 * Decode escaped ICS text values.
 */
function decodeIcsText(value: string): string {
  return value
    .replace(/\\[nN]/g, "\n")
    .replace(/\\,/g, ",")
    .replace(/\\;/g, ";")
    .replace(/\\\\/g, "\\")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Extract a property value while supporting parameters:
 * DTSTART;VALUE=DATE:20261225
 */
function getIcsProperty(
  line: string,
  propertyName: string,
): string | null {
  const separatorIndex = line.indexOf(":");

  if (separatorIndex === -1) return null;

  const property = line.slice(0, separatorIndex);
  const value = line.slice(separatorIndex + 1).trim();

  const propertyBase = property.split(";")[0].toUpperCase();

  if (propertyBase !== propertyName) return null;

  return value || null;
}

function parseIcsDate(value: string): string | null {
  // All-day events generally use YYYYMMDD.
  const dateValue = value.slice(0, 8);

  if (!/^\d{8}$/.test(dateValue)) return null;

  const date = [
    dateValue.slice(0, 4),
    dateValue.slice(4, 6),
    dateValue.slice(6, 8),
  ].join("-");

  return isValidDateOnly(date) ? date : null;
}

/**
 * Parse India public holiday events for a particular year.
 */
function parseIndiaHolidayEvents(
  calendar: string,
  year: number,
): Holiday[] {
  const lines = unfoldIcsLines(calendar);

  const holidays: Holiday[] = [];

  let insideEvent = false;
  let startDate: string | null = null;
  let name: string | null = null;

  for (const line of lines) {
    const normalized = line.trim();

    if (normalized === "BEGIN:VEVENT") {
      insideEvent = true;
      startDate = null;
      name = null;
      continue;
    }

    if (normalized === "END:VEVENT") {
      if (
        insideEvent &&
        startDate &&
        name &&
        startDate.startsWith(`${year}-`)
      ) {
        holidays.push({
          date: startDate,
          name,
        });
      }

      insideEvent = false;
      startDate = null;
      name = null;
      continue;
    }

    if (!insideEvent) continue;

    const eventDate = getIcsProperty(normalized, "DTSTART");
    const eventName = getIcsProperty(normalized, "SUMMARY");

    if (eventDate) {
      startDate = parseIcsDate(eventDate);
    }

    if (eventName) {
      name = decodeIcsText(eventName);
    }
  }

  // Keep one holiday per date.
  // The first valid event for a date is retained.
  const uniqueHolidays = new Map<string, Holiday>();

  for (const holiday of holidays) {
    if (!uniqueHolidays.has(holiday.date)) {
      uniqueHolidays.set(holiday.date, holiday);
    }
  }

  return Array.from(uniqueHolidays.values()).sort((a, b) =>
    a.date.localeCompare(b.date),
  );
}

/**
 * Create or update a manually entered workspace holiday.
 */
export async function createHoliday(input: {
  workspaceId: string;
  date: string;
  name: string;
}) {
  validateWorkspace(input.workspaceId);

  const name = input.name.trim();

  if (!isValidDateOnly(input.date)) {
    throw new Error("Enter a valid holiday date.");
  }

  if (!name || name.length > 120) {
    throw new Error("Holiday name must contain 1–120 characters.");
  }

  return prisma.publicHoliday.upsert({
    where: {
      workspaceId_date: {
        workspaceId: input.workspaceId,
        date: input.date,
      },
    },
    create: {
      workspaceId: input.workspaceId,
      date: input.date,
      name,
    },
    update: {
      name,
    },
  });
}

/**
 * Synchronize India public holidays into one workspace.
 *
 * Existing workspace holidays not present in Google's calendar
 * are deliberately NOT deleted.
 */
export async function syncIndiaHolidayCalendar(
  workspaceId: string,
  year: number,
) {
  validateWorkspace(workspaceId);
  validateYear(year);

  const response = await fetch(INDIA_HOLIDAY_CALENDAR_URL, {
    headers: {
      Accept: "text/calendar",
    },
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });

  if (!response.ok) {
    throw new Error(
      `Could not synchronize holidays (${response.status}).`,
    );
  }

  const calendar = await response.text();

  if (
    !calendar.includes("BEGIN:VCALENDAR") ||
    !calendar.includes("BEGIN:VEVENT")
  ) {
    throw new Error("The holiday calendar did not contain valid events.");
  }

  const holidays = parseIndiaHolidayEvents(calendar, year);

  if (holidays.length === 0) {
    throw new Error(
      `No valid India holidays were found for ${year}. No records were changed.`,
    );
  }

  await prisma.$transaction(
    holidays.map((holiday) =>
      prisma.publicHoliday.upsert({
        where: {
          workspaceId_date: {
            workspaceId,
            date: holiday.date,
          },
        },
        create: {
          workspaceId,
          date: holiday.date,
          name: holiday.name,
        },
        update: {
          name: holiday.name,
        },
      }),
    ),
  );

  return {
    workspaceId,
    year,
    count: holidays.length,
    holidays,
  };
}

/**
 * Convenience wrapper for callers using the workspace terminology.
 */
export async function syncWorkspaceHolidays(
  workspaceId: string,
  year: number,
) {
  return syncIndiaHolidayCalendar(workspaceId, year);
}
