"use server";

import { revalidatePath } from "next/cache";
import type { DayStatus } from "@prisma/client";
import {
  generateAndSaveRoster,
  setEmployeeDayStatus,
} from "@/lib/roster-service";
import { prisma } from "@/lib/db";
import { AppRole, AvailabilityKind, LeaveRequestStatus } from "@prisma/client";
import { canAccessEmployee, requireAppRole } from "@/lib/access";
import { clerkClient } from "@clerk/nextjs/server";
import { revalidateRosterFromCurrentState } from "@/lib/roster-service";

export async function generateRosterAction(year: number, month: number) {
  await requireAppRole(AppRole.ADMIN);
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
  const user = await requireAppRole(AppRole.ADMIN, AppRole.POD_LEAD);
  const year = Number(formData.get("year"));
  const month = Number(formData.get("month"));
  const employeeId = String(formData.get("employeeId"));
  const date = String(formData.get("date"));
  const status = String(formData.get("status")) as DayStatus;

  const employee = await prisma.employee.findUnique({
    where: { id: employeeId },
    select: { id: true, podId: true },
  });
  if (!employee || !canAccessEmployee(user, employee)) {
    throw new Error("You cannot edit this employee's roster.");
  }

  await setEmployeeDayStatus(year, month, employeeId, date, status);
  revalidatePath("/");
  revalidatePath("/roster");
}

export async function markLeaveAction(formData: FormData) {
  const user = await requireAppRole(AppRole.ADMIN, AppRole.POD_LEAD);
  const year = Number(formData.get("year"));
  const month = Number(formData.get("month"));
  const employeeId = String(formData.get("employeeId"));
  const date = String(formData.get("date"));
  const employee = await prisma.employee.findUnique({
    where: { id: employeeId },
    select: { id: true, podId: true },
  });
  if (!employee || !canAccessEmployee(user, employee)) {
    throw new Error("You cannot change this employee's availability.");
  }
  await setEmployeeDayStatus(year, month, employeeId, date, "LEAVE");
  revalidatePath("/");
  revalidatePath("/roster");
}

export async function createEmployeeAction(formData: FormData) {
  await requireAppRole(AppRole.ADMIN);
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
  await requireAppRole(AppRole.ADMIN);
  const name = String(formData.get("name") || "").trim();
  if (!name) return;
  await prisma.brand.create({ data: { name } });
  revalidatePath("/setup");
}

export async function createAssignmentAction(formData: FormData) {
  await requireAppRole(AppRole.ADMIN);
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
  await requireAppRole(AppRole.ADMIN);
  const id = String(formData.get("id"));
  await prisma.assignment.delete({ where: { id } });
  revalidatePath("/setup");
  revalidatePath("/roster");
}

export async function createBrandProcessAction(formData: FormData) {
  await requireAppRole(AppRole.ADMIN);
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
  await requireAppRole(AppRole.ADMIN);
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
  const user = await requireAppRole(AppRole.ADMIN, AppRole.POD_LEAD);
  const employeeId = String(formData.get("employeeId"));
  const date = String(formData.get("date"));
  const kind = String(formData.get("kind")) as
    | "LEAVE"
    | "COMP_OFF"
    | "UNAVAILABLE";
  const note = String(formData.get("note") || "") || null;
  const employee = await prisma.employee.findUnique({
    where: { id: employeeId },
    select: { id: true, podId: true },
  });
  if (!employee || !canAccessEmployee(user, employee)) {
    throw new Error("You cannot change this employee's availability.");
  }
  await prisma.availability.upsert({
    where: { employeeId_date: { employeeId, date } },
    create: { employeeId, date, kind, note },
    update: { kind, note },
  });
  revalidatePath("/setup");
  revalidatePath("/roster");
}

export async function publishRosterAction(year: number, month: number) {
  await requireAppRole(AppRole.ADMIN);
  await prisma.roster.update({
    where: { year_month: { year, month } },
    data: { status: "PUBLISHED" },
  });
  revalidatePath("/roster");
}

export async function createProcessAction(formData: FormData) {
  await requireAppRole(AppRole.ADMIN);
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

export async function inviteAppUserAction(formData: FormData) {
  await requireAppRole(AppRole.ADMIN);

  const email = String(formData.get("email") || "").trim().toLowerCase();
  const role = String(formData.get("role") || "") as AppRole;
  const employeeId = String(formData.get("employeeId") || "") || null;
  if (!/^\S+@\S+\.\S+$/.test(email)) throw new Error("Enter a valid email address.");
  if (!Object.values(AppRole).includes(role)) throw new Error("Choose a valid role.");
  if (role !== AppRole.ADMIN && !employeeId) {
    throw new Error("Link pod leads and employees to an employee record.");
  }

  let employee = null;
  if (employeeId) {
    employee = await prisma.employee.findUnique({
      where: { id: employeeId },
      select: { id: true, podId: true },
    });
    if (!employee) throw new Error("The selected employee no longer exists.");
  }

  if (role === AppRole.POD_LEAD) {
    const ledPod = await prisma.pod.findFirst({ where: { leadId: employeeId } });
    if (!ledPod || ledPod.id !== employee?.podId) {
      throw new Error("Assign this employee as the lead of their own pod before inviting them.");
    }
  }

  const existing = await prisma.appUser.findUnique({ where: { email } });
  if (existing?.clerkUserId) throw new Error("This email already has an application account.");
  if (employeeId) {
    const linked = await prisma.appUser.findFirst({ where: { employeeId, NOT: { email } } });
    if (linked) throw new Error("This employee is already linked to another account.");
  }

  const pending = existing
    ? await prisma.appUser.update({
      where: { id: existing.id },
      data: { role, employeeId, isActive: true },
    })
    : await prisma.appUser.create({ data: { email, role, employeeId } });

  try {
    const client = await clerkClient();
    await client.invitations.createInvitation({
      emailAddress: email,
      redirectUrl: `${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}/sign-up`,
      ignoreExisting: true,
    });
  } catch (error) {
    if (!existing) await prisma.appUser.delete({ where: { id: pending.id } });
    throw error;
  }

  revalidatePath("/setup");
}

export async function createLeaveRequestAction(formData: FormData) {
  const user = await requireAppRole(AppRole.ADMIN, AppRole.POD_LEAD, AppRole.EMPLOYEE);
  if (!user.employeeId) throw new Error("This account is not linked to an employee record.");

  const startDate = String(formData.get("startDate") || "");
  const endDate = String(formData.get("endDate") || "");
  const reason = String(formData.get("reason") || "").trim() || null;
  const kind = String(formData.get("kind") || "LEAVE") as AvailabilityKind;
  const start = parseDateOnly(startDate);
  const end = parseDateOnly(endDate);
  if (!start || !end || end < start) throw new Error("Choose a valid date range.");
  if ((end.getTime() - start.getTime()) / 86_400_000 > 90) {
    throw new Error("A single request cannot exceed 90 days.");
  }
  if (kind !== AvailabilityKind.LEAVE && kind !== AvailabilityKind.COMP_OFF) {
    throw new Error("Choose leave or comp-off.");
  }

  const overlapping = await prisma.leaveRequest.findFirst({
    where: {
      employeeId: user.employeeId,
      status: { in: [LeaveRequestStatus.PENDING, LeaveRequestStatus.APPROVED] },
      startDate: { lte: endDate },
      endDate: { gte: startDate },
    },
  });
  if (overlapping) throw new Error("This date range overlaps an existing request.");

  await prisma.leaveRequest.create({
    data: {
      employeeId: user.employeeId,
      requesterId: user.id,
      startDate,
      endDate,
      kind,
      reason,
    },
  });

  revalidatePath("/roster");
}

export async function reviewLeaveRequestAction(formData: FormData) {
  const reviewer = await requireAppRole(AppRole.ADMIN, AppRole.POD_LEAD);
  const requestId = String(formData.get("requestId") || "");
  const decision = String(formData.get("decision") || "");
  const decisionNote = String(formData.get("decisionNote") || "").trim() || null;
  if (decision !== "APPROVED" && decision !== "REJECTED") {
    throw new Error("Choose approve or reject.");
  }

  const request = await prisma.leaveRequest.findUnique({
    where: { id: requestId },
    include: { employee: { select: { id: true, podId: true } } },
  });
  if (!request || request.status !== LeaveRequestStatus.PENDING) {
    throw new Error("This request is no longer pending.");
  }
  if (!canAccessEmployee(reviewer, request.employee)) {
    throw new Error("You cannot review requests for this employee.");
  }

  const start = parseDateOnly(request.startDate);
  const end = parseDateOnly(request.endDate);
  if (!start || !end) throw new Error("The request has an invalid date range.");

  await prisma.$transaction(async (tx) => {
    const updated = await tx.leaveRequest.updateMany({
      where: { id: request.id, status: LeaveRequestStatus.PENDING },
      data: {
        status: decision as LeaveRequestStatus,
        reviewerId: reviewer.id,
        decisionNote,
        decidedAt: new Date(),
      },
    });
    if (updated.count !== 1) throw new Error("This request was already reviewed.");

    if (decision === "APPROVED") {
      const existingAvailability = await tx.availability.findFirst({
        where: {
          employeeId: request.employeeId,
          date: { gte: request.startDate, lte: request.endDate },
        },
      });
      if (existingAvailability) {
        throw new Error("An availability record already exists in this date range.");
      }

      for (let date = start; date <= end; date = new Date(date.getTime() + 86_400_000)) {
        const dateKey = date.toISOString().slice(0, 10);
        await tx.availability.create({
          data: {
            employeeId: request.employeeId,
            date: dateKey,
            kind: request.kind,
            note: request.reason,
          },
        });
      }
    }
  });

  if (decision === "APPROVED") {
    const months = new Set<string>();
    for (let date = start; date <= end; date = new Date(date.getTime() + 86_400_000)) {
      months.add(`${date.getUTCFullYear()}-${date.getUTCMonth() + 1}`);
    }
    for (const monthKey of months) {
      const [yearText, monthText] = monthKey.split("-");
      const year = Number(yearText);
      const month = Number(monthText);
      const roster = await prisma.roster.findUnique({ where: { year_month: { year, month } } });
      if (roster) await revalidateRosterFromCurrentState(year, month);
    }
  }

  revalidatePath("/roster");
  revalidatePath("/setup");
  revalidatePath("/");
}

function parseDateOnly(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return parsed.toISOString().slice(0, 10) === value ? parsed : null;
}

export async function syncIndiaHolidaysAction(formData: FormData) {
  await requireAppRole(AppRole.ADMIN);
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
