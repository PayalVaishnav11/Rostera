import { DayStatus } from "@prisma/client";

export function validatePeriod(year: number, month: number) {
  if (!Number.isInteger(year) || year < 2000 || year > 2100) {
    throw new Error("Invalid roster year.");
  }

  if (!Number.isInteger(month) || month < 1 || month > 12) {
    throw new Error("Invalid roster month.");
  }
}

export function assertWorkspace(workspaceId: string) {
  if (!workspaceId?.trim()) {
    throw new Error("Workspace is required.");
  }
}

export function getMonthDateRange(year: number, month: number) {
  validatePeriod(year, month);

  const startDate = `${year}-${String(month).padStart(2, "0")}-01`;
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const endDate =
    `${year}-${String(month).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`;

  return { startDate, endDate };
}

export function isValidDateOnly(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const date = new Date(`${value}T00:00:00.000Z`);

  return (
    !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
}

export function getDayKey(employeeId: string, date: string) {
  return `${employeeId}:${date}`;
}

export function getAvailabilityKind(status: DayStatus) {
  if (status === "LEAVE") return "LEAVE" as const;
  if (status === "COMP_OFF") return "COMP_OFF" as const;
  return "UNAVAILABLE" as const;
}

export function getDayStatus(kind: string): DayStatus {
  if (kind === "LEAVE") return "LEAVE";
  if (kind === "COMP_OFF") return "COMP_OFF";
  return "UNAVAILABLE";
}

export function isAvailabilityStatus(status: DayStatus) {
  return (
    status === "LEAVE" ||
    status === "COMP_OFF" ||
    status === "UNAVAILABLE"
  );
}
