"use server";

import { revalidatePath } from "next/cache";
import type { DayStatus } from "@prisma/client";
import {
  generateAndSaveRoster,
  setEmployeeDayStatus,
} from "@/lib/roster-service";
import { prisma } from "@/lib/db";

export async function generateRosterAction(year: number, month: number) {
  const roster = await generateAndSaveRoster(year, month);
  revalidatePath("/");
  revalidatePath("/roster");
  revalidatePath("/setup");
  return {
    id: roster.id,
    hardConflicts: roster.conflicts.filter((c) => c.severity === "HARD").length,
    softConflicts: roster.conflicts.filter((c) => c.severity === "SOFT").length,
  };
}

export async function updateDayAction(formData: FormData) {
  const year = Number(formData.get("year"));
  const month = Number(formData.get("month"));
  const employeeId = String(formData.get("employeeId"));
  const date = String(formData.get("date"));
  const status = String(formData.get("status")) as DayStatus;

  await setEmployeeDayStatus(year, month, employeeId, date, status);
  revalidatePath("/");
  revalidatePath("/roster");
}

export async function markLeaveAction(formData: FormData) {
  const year = Number(formData.get("year"));
  const month = Number(formData.get("month"));
  const employeeId = String(formData.get("employeeId"));
  const date = String(formData.get("date"));
  await setEmployeeDayStatus(year, month, employeeId, date, "LEAVE");
  revalidatePath("/");
  revalidatePath("/roster");
}

export async function createEmployeeAction(formData: FormData) {
  const name = String(formData.get("name") || "").trim();
  const role = String(formData.get("role") || "Associate").trim();
  const podId = String(formData.get("podId") || "") || null;
  const preferredWeeklyOff = Number(formData.get("preferredWeeklyOff") || 0);
  if (!name) return;
  await prisma.employee.create({
    data: { name, role, podId, preferredWeeklyOff },
  });
  revalidatePath("/setup");
}

export async function createBrandAction(formData: FormData) {
  const name = String(formData.get("name") || "").trim();
  if (!name) return;
  await prisma.brand.create({ data: { name } });
  revalidatePath("/setup");
}

export async function createAssignmentAction(formData: FormData) {
  const employeeId = String(formData.get("employeeId"));
  const brandProcessId = String(formData.get("brandProcessId"));
  if (!employeeId || !brandProcessId) return;
  await prisma.assignment.upsert({
    where: {
      employeeId_brandProcessId: { employeeId, brandProcessId },
    },
    create: { employeeId, brandProcessId },
    update: {},
  });
  revalidatePath("/setup");
  revalidatePath("/roster");
}

export async function deleteAssignmentAction(formData: FormData) {
  const id = String(formData.get("id"));
  await prisma.assignment.delete({ where: { id } });
  revalidatePath("/setup");
  revalidatePath("/roster");
}

export async function createBrandProcessAction(formData: FormData) {
  const brandId = String(formData.get("brandId"));
  const processId = String(formData.get("processId"));
  const calendarType = String(formData.get("calendarType")) as
    | "ALWAYS_ON"
    | "HOLIDAYS_OFF"
    | "SUNDAY_AND_HOLIDAYS_OFF";
  const minStaff = Number(formData.get("minStaff") || 1);
  await prisma.brandProcess.upsert({
    where: { brandId_processId: { brandId, processId } },
    create: { brandId, processId, calendarType, minStaff },
    update: { calendarType, minStaff },
  });
  revalidatePath("/setup");
}

export async function createHolidayAction(formData: FormData) {
  const date = String(formData.get("date"));
  const name = String(formData.get("name") || "").trim();
  if (!date || !name) return;
  await prisma.publicHoliday.upsert({
    where: { date },
    create: { date, name },
    update: { name },
  });
  revalidatePath("/setup");
}

export async function createLeaveAction(formData: FormData) {
  const employeeId = String(formData.get("employeeId"));
  const date = String(formData.get("date"));
  const kind = String(formData.get("kind")) as
    | "LEAVE"
    | "COMP_OFF"
    | "UNAVAILABLE";
  const note = String(formData.get("note") || "") || null;
  await prisma.availability.upsert({
    where: { employeeId_date: { employeeId, date } },
    create: { employeeId, date, kind, note },
    update: { kind, note },
  });
  revalidatePath("/setup");
  revalidatePath("/roster");
}

export async function publishRosterAction(year: number, month: number) {
  await prisma.roster.update({
    where: { year_month: { year, month } },
    data: { status: "PUBLISHED" },
  });
  revalidatePath("/roster");
}

export async function createProcessAction(formData: FormData) {
  const name = String(formData.get("name") || "").trim();
  const code = String(formData.get("code") || "").trim().toUpperCase();
  if (!name || !code) return;
  await prisma.process.upsert({
    where: { code },
    create: { name, code },
    update: { name },
  });
  revalidatePath("/setup");
}

export async function syncIndiaHolidaysAction(formData: FormData) {
  const year = Number(formData.get("year") || new Date().getFullYear());
  if (!Number.isInteger(year) || year < 2000 || year > 2100) return;

  const response = await fetch(
    "https://calendar.google.com/calendar/ical/en.indian%23holiday%40group.v.calendar.google.com/public/basic.ics",
    { headers: { Accept: "text/calendar" }, cache: "no-store" },
  );

  if (!response.ok) {
    throw new Error(`Could not synchronize holidays (${response.status}).`);
  }

  const calendar = await response.text();
  if (!calendar.includes("BEGIN:VCALENDAR") || !calendar.includes("BEGIN:VEVENT")) {
    throw new Error("The holiday calendar did not contain any valid events.");
  }

  const holidays = parseIndiaHolidayEvents(calendar, year);
  for (const holiday of holidays) {
    await prisma.publicHoliday.upsert({
      where: { date: holiday.date },
      create: { date: holiday.date, name: holiday.name },
      update: { name: holiday.name },
    });
  }

  revalidatePath("/setup");
  revalidatePath("/roster");
  revalidatePath("/");
}

function parseIndiaHolidayEvents(calendar: string, year: number) {
  const holidays: Array<{ date: string; name: string }> = [];
  const events = calendar.split("BEGIN:VEVENT").slice(1);

  for (const event of events) {
    const lines = event.replace(/\r\n[ \t]/g, "").split(/\r?\n/);
    let start = "";
    let name = "";

    for (const line of lines) {
      if (line.startsWith("DTSTART")) {
        const [, value] = line.split(":");
        start = value?.trim() || "";
      }
      if (line.startsWith("SUMMARY")) {
        name = line
          .split(":")
          .slice(1)
          .join(":")
          .replace(/\\,/g, ",")
          .replace(/\\;/g, ";")
          .replace(/\\n/g, " ")
          .trim();
      }
    }

    if (!/^\d{8}$/.test(start) || start.slice(0, 4) !== String(year) || !name) continue;

    holidays.push({
      date: `${start.slice(0, 4)}-${start.slice(4, 6)}-${start.slice(6, 8)}`,
      name,
    });
  }

  return Array.from(new Map(holidays.map((holiday) => [holiday.date, holiday])).values());
}
