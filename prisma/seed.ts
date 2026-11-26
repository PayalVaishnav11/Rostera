import {
  CalendarType,
  type AvailabilityKind,
} from "@prisma/client";
import { prisma } from "../src/lib/db";

const DEMO_YEAR = 2026;
const DEMO_MONTH = 12;

type EmpSpec = {
  name: string;
  role: string;
  preferredWeeklyOff: number;
};

async function main() {
  await prisma.rosterConflict.deleteMany();
  await prisma.rosterDay.deleteMany();
  await prisma.roster.deleteMany();
  await prisma.availability.deleteMany();
  await prisma.assignment.deleteMany();
  await prisma.brandProcess.deleteMany();
  await prisma.publicHoliday.deleteMany();
  // Clear pod leads before deleting employees (circular FK)
  await prisma.pod.updateMany({ data: { leadId: null } });
  await prisma.employee.deleteMany();
  await prisma.pod.deleteMany();
  await prisma.brand.deleteMany();
  await prisma.process.deleteMany();

  const processDefs = [
    { name: "Customer Support", code: "CS" },
    { name: "Abandoned Cart Conversions", code: "ACC" },
    { name: "Retention", code: "RET" },
    { name: "Non-Delivery Report", code: "NDR" },
    { name: "Order Operations", code: "OPS" },
  ];

  const processes = await Promise.all(
    processDefs.map((p) => prisma.process.create({ data: p })),
  );
  const byCode = Object.fromEntries(processes.map((p) => [p.code, p]));

  const podNames = ["Alpha", "Beta", "Gamma", "Delta"];
  const pods = await Promise.all(
    podNames.map((name) => prisma.pod.create({ data: { name } })),
  );

  const employeePool: EmpSpec[] = [
    // Pod Alpha (9)
    { name: "Aisha Khan", role: "Pod Lead", preferredWeeklyOff: 0 },
    { name: "Rohan Mehta", role: "Associate", preferredWeeklyOff: 2 },
    { name: "Priya Nair", role: "Associate", preferredWeeklyOff: 3 },
    { name: "Kabir Singh", role: "Associate", preferredWeeklyOff: 1 },
    { name: "Neha Gupta", role: "Associate", preferredWeeklyOff: 4 },
    { name: "Arjun Patel", role: "Senior Associate", preferredWeeklyOff: 2 },
    { name: "Sana Rahman", role: "Associate", preferredWeeklyOff: 5 },
    { name: "Dev Malhotra", role: "Associate", preferredWeeklyOff: 3 },
    { name: "Isha Verma", role: "Associate", preferredWeeklyOff: 1 },
    // Pod Beta (9)
    { name: "Vikram Rao", role: "Pod Lead", preferredWeeklyOff: 0 },
    { name: "Ananya Iyer", role: "Associate", preferredWeeklyOff: 2 },
    { name: "Farhan Ali", role: "Associate", preferredWeeklyOff: 4 },
    { name: "Meera Joshi", role: "Senior Associate", preferredWeeklyOff: 3 },
    { name: "Harsh Kapoor", role: "Associate", preferredWeeklyOff: 1 },
    { name: "Riya Desai", role: "Associate", preferredWeeklyOff: 5 },
    { name: "Nikhil Bose", role: "Associate", preferredWeeklyOff: 2 },
    { name: "Pooja Reddy", role: "Associate", preferredWeeklyOff: 3 },
    { name: "Aditya Shah", role: "Associate", preferredWeeklyOff: 4 },
    // Pod Gamma (8)
    { name: "Kavya Menon", role: "Pod Lead", preferredWeeklyOff: 0 },
    { name: "Sameer Quereshi", role: "Associate", preferredWeeklyOff: 1 },
    { name: "Tanvi Agarwal", role: "Associate", preferredWeeklyOff: 2 },
    { name: "Yash Banerjee", role: "Senior Associate", preferredWeeklyOff: 3 },
    { name: "Diya Chatterjee", role: "Associate", preferredWeeklyOff: 4 },
    { name: "Omar Sheikh", role: "Associate", preferredWeeklyOff: 5 },
    { name: "Lavanya Pillai", role: "Associate", preferredWeeklyOff: 1 },
    { name: "Rahul Chopra", role: "Associate", preferredWeeklyOff: 2 },
    // Pod Delta (8)
    { name: "Sneha Kulkarni", role: "Pod Lead", preferredWeeklyOff: 0 },
    { name: "Imran Hussain", role: "Associate", preferredWeeklyOff: 3 },
    { name: "Gauri Saxena", role: "Associate", preferredWeeklyOff: 2 },
    { name: "Manav Trivedi", role: "Senior Associate", preferredWeeklyOff: 4 },
    { name: "Zara Khan", role: "Associate", preferredWeeklyOff: 1 },
    { name: "Kunal Bhatia", role: "Associate", preferredWeeklyOff: 5 },
    { name: "Naina Dutta", role: "Associate", preferredWeeklyOff: 3 },
    { name: "Aarav Jain", role: "Associate", preferredWeeklyOff: 2 },
  ];

  const employees = [];
  for (let i = 0; i < employeePool.length; i++) {
    const podIndex = i < 9 ? 0 : i < 18 ? 1 : i < 26 ? 2 : 3;
    const emp = await prisma.employee.create({
      data: {
        ...employeePool[i],
        podId: pods[podIndex].id,
      },
    });
    employees.push(emp);
  }

  // Set pod leads
  const leads = [employees[0], employees[9], employees[18], employees[26]];
  for (let i = 0; i < pods.length; i++) {
    await prisma.pod.update({
      where: { id: pods[i].id },
      data: { leadId: leads[i].id },
    });
  }

  const brandNames = [
    "VelvetNest",
    "GlowKart",
    "BrewBox",
    "FitFuel",
    "PetPals",
    "LumenHome",
    "SnackLoop",
    "AuraSkin",
    "TrekGear",
    "BloomBox",
    "UrbanSip",
    "KnitCo",
    "NovaCare",
    "PulseWear",
    "CedarKitchen",
    "OrbitToys",
  ];

  const brands = await Promise.all(
    brandNames.map((name) => prisma.brand.create({ data: { name } })),
  );

  type BPSpec = {
    brandIndex: number;
    processCode: string;
    calendar: CalendarType;
    minStaff: number;
    employeeIndexes: number[];
  };

  // ~13 single-resource brands (0-12), 3 multi-employee brands (13-15)
  const specs: BPSpec[] = [];

  const singleBrandProcesses: Array<{
    codes: string[];
    calendars: CalendarType[];
  }> = [
      {
        codes: ["CS", "ACC", "NDR"],
        calendars: ["ALWAYS_ON", "SUNDAY_AND_HOLIDAYS_OFF", "HOLIDAYS_OFF"],
      },
      {
        codes: ["CS", "RET"],
        calendars: ["ALWAYS_ON", "SUNDAY_AND_HOLIDAYS_OFF"],
      },
      {
        codes: ["CS", "ACC", "OPS"],
        calendars: ["HOLIDAYS_OFF", "SUNDAY_AND_HOLIDAYS_OFF", "SUNDAY_AND_HOLIDAYS_OFF"],
      },
      {
        codes: ["CS", "NDR"],
        calendars: ["ALWAYS_ON", "SUNDAY_AND_HOLIDAYS_OFF"],
      },
      {
        codes: ["CS", "ACC", "RET"],
        calendars: ["ALWAYS_ON", "HOLIDAYS_OFF", "SUNDAY_AND_HOLIDAYS_OFF"],
      },
      {
        codes: ["CS", "OPS"],
        calendars: ["SUNDAY_AND_HOLIDAYS_OFF", "SUNDAY_AND_HOLIDAYS_OFF"],
      },
      {
        codes: ["CS", "ACC"],
        calendars: ["ALWAYS_ON", "SUNDAY_AND_HOLIDAYS_OFF"],
      },
      {
        codes: ["CS", "NDR", "RET"],
        calendars: ["HOLIDAYS_OFF", "SUNDAY_AND_HOLIDAYS_OFF", "SUNDAY_AND_HOLIDAYS_OFF"],
      },
      {
        codes: ["CS", "ACC", "NDR"],
        calendars: ["ALWAYS_ON", "SUNDAY_AND_HOLIDAYS_OFF", "HOLIDAYS_OFF"],
      },
      {
        codes: ["CS", "OPS"],
        calendars: ["ALWAYS_ON", "SUNDAY_AND_HOLIDAYS_OFF"],
      },
      {
        codes: ["CS", "ACC", "RET"],
        calendars: ["SUNDAY_AND_HOLIDAYS_OFF", "SUNDAY_AND_HOLIDAYS_OFF", "HOLIDAYS_OFF"],
      },
      {
        codes: ["CS", "NDR"],
        calendars: ["ALWAYS_ON", "HOLIDAYS_OFF"],
      },
      {
        codes: ["CS", "ACC", "OPS"],
        calendars: ["ALWAYS_ON", "SUNDAY_AND_HOLIDAYS_OFF", "SUNDAY_AND_HOLIDAYS_OFF"],
      },
    ];

  // Brands 0-12: one employee handles all processes
  for (let b = 0; b < 13; b++) {
    const empIndex = b; // employees 0-12 cover these
    const def = singleBrandProcesses[b];
    for (let i = 0; i < def.codes.length; i++) {
      specs.push({
        brandIndex: b,
        processCode: def.codes[i],
        calendar: def.calendars[i],
        minStaff: 1,
        employeeIndexes: [empIndex],
      });
    }
  }

  // Brand 13 PulseWear — 3 employees, different processes
  specs.push(
    {
      brandIndex: 13,
      processCode: "CS",
      calendar: "ALWAYS_ON",
      minStaff: 1,
      employeeIndexes: [13],
    },
    {
      brandIndex: 13,
      processCode: "ACC",
      calendar: "SUNDAY_AND_HOLIDAYS_OFF",
      minStaff: 1,
      employeeIndexes: [14],
    },
    {
      brandIndex: 13,
      processCode: "NDR",
      calendar: "HOLIDAYS_OFF",
      minStaff: 1,
      employeeIndexes: [15],
    },
  );

  // Brand 14 CedarKitchen — shared CS with minStaff 2 + separate RET
  specs.push(
    {
      brandIndex: 14,
      processCode: "CS",
      calendar: "ALWAYS_ON",
      minStaff: 2,
      employeeIndexes: [16, 17],
    },
    {
      brandIndex: 14,
      processCode: "RET",
      calendar: "SUNDAY_AND_HOLIDAYS_OFF",
      minStaff: 1,
      employeeIndexes: [19],
    },
  );

  // Brand 15 OrbitToys — 2 employees, overlapping ACC + separate OPS
  specs.push(
    {
      brandIndex: 15,
      processCode: "ACC",
      calendar: "SUNDAY_AND_HOLIDAYS_OFF",
      minStaff: 1,
      employeeIndexes: [20, 21],
    },
    {
      brandIndex: 15,
      processCode: "OPS",
      calendar: "HOLIDAYS_OFF",
      minStaff: 1,
      employeeIndexes: [22],
    },
    {
      brandIndex: 15,
      processCode: "CS",
      calendar: "ALWAYS_ON",
      minStaff: 1,
      employeeIndexes: [23],
    },
  );

  // Remaining employees 24-33 get secondary brand coverage on single-resource brands
  // so backup suggestions exist (same process elsewhere).
  const backupLinks: Array<{ emp: number; brand: number; code: string }> = [
    { emp: 24, brand: 0, code: "CS" },
    { emp: 25, brand: 1, code: "CS" },
    { emp: 27, brand: 2, code: "CS" },
    { emp: 28, brand: 3, code: "CS" },
    { emp: 29, brand: 4, code: "CS" },
    { emp: 30, brand: 5, code: "CS" },
    { emp: 31, brand: 6, code: "CS" },
    { emp: 32, brand: 7, code: "CS" },
    { emp: 33, brand: 8, code: "ACC" },
    { emp: 18, brand: 9, code: "CS" }, // Kavya (Gamma lead) as CS backup on BloomBox
  ];

  for (const s of specs) {
    const bp = await prisma.brandProcess.create({
      data: {
        brandId: brands[s.brandIndex].id,
        processId: byCode[s.processCode].id,
        calendarType: s.calendar,
        minStaff: s.minStaff,
      },
    });
    for (const empIndex of s.employeeIndexes) {
      await prisma.assignment.create({
        data: {
          employeeId: employees[empIndex].id,
          brandProcessId: bp.id,
        },
      });
    }
  }

  for (const link of backupLinks) {
    const bp = await prisma.brandProcess.findFirst({
      where: {
        brandId: brands[link.brand].id,
        processId: byCode[link.code].id,
      },
    });
    if (!bp) continue;
    await prisma.assignment.create({
      data: {
        employeeId: employees[link.emp].id,
        brandProcessId: bp.id,
      },
    });
  }

  // Public holidays for Dec 2026 (fictional / assumed India-style)
  const holidays = [
    { date: "2026-12-25", name: "Christmas Day" },
    { date: "2026-12-26", name: "Boxing Day Observed" },
  ];
  for (const h of holidays) {
    await prisma.publicHoliday.create({ data: h });
  }

  // Planned leaves — include a sole-resource gap on a 365 brand
  const leaves: Array<{
    emp: number;
    date: string;
    kind: AvailabilityKind;
    note: string;
  }> = [
      {
        emp: 0,
        date: "2026-12-10",
        kind: "LEAVE",
        note: "Planned personal leave — sole VelvetNest resource",
      },
      {
        emp: 4,
        date: "2026-12-15",
        kind: "LEAVE",
        note: "Medical appointment",
      },
      {
        emp: 13,
        date: "2026-12-08",
        kind: "LEAVE",
        note: "PulseWear CS only — ACC/NDR should stay covered",
      },
      {
        emp: 16,
        date: "2026-12-12",
        kind: "COMP_OFF",
        note: "CedarKitchen CS still covered by second assignee",
      },
      {
        emp: 10,
        date: "2026-12-18",
        kind: "LEAVE",
        note: "Family event",
      },
    ];

  for (const leave of leaves) {
    await prisma.availability.create({
      data: {
        employeeId: employees[leave.emp].id,
        date: leave.date,
        kind: leave.kind,
        note: leave.note,
      },
    });
  }

  // Generate the demo-month roster so the deployed app opens with real data.
  const { generateRoster } = await import("../src/lib/scheduler");
  const brandProcesses = await prisma.brandProcess.findMany({
    include: {
      brand: true,
      process: true,
      assignments: { select: { employeeId: true } },
    },
  });
  const holidayRows = await prisma.publicHoliday.findMany();
  const availabilityRows = await prisma.availability.findMany();
  const empRows = await prisma.employee.findMany({
    select: {
      id: true,
      name: true,
      preferredWeeklyOff: true,
      podId: true,
    },
  });

  const plan = generateRoster({
    year: DEMO_YEAR,
    month: DEMO_MONTH,
    employees: empRows,
    brandProcesses: brandProcesses.map((bp) => ({
      id: bp.id,
      brandId: bp.brandId,
      brandName: bp.brand.name,
      processId: bp.processId,
      processName: bp.process.name,
      calendarType: bp.calendarType,
      minStaff: bp.minStaff,
      assigneeIds: bp.assignments.map((a) => a.employeeId),
    })),
    holidays: holidayRows.map((h) => h.date),
    availability: availabilityRows.map((a) => ({
      employeeId: a.employeeId,
      date: a.date,
      kind: a.kind,
    })),
  });

  await prisma.roster.create({
    data: {
      year: DEMO_YEAR,
      month: DEMO_MONTH,
      status: "DRAFT",
      days: {
        create: plan.days.map((d) => ({
          employeeId: d.employeeId,
          date: d.date,
          status: d.status,
        })),
      },
      conflicts: {
        create: plan.conflicts.map((c) => ({
          date: c.date,
          brandProcessId: c.brandProcessId || null,
          brandName: c.brandName,
          processName: c.processName,
          severity: c.severity,
          message: c.message,
          requiredStaff: c.requiredStaff,
          availableStaff: c.availableStaff,
          backupSuggestion: c.backupSuggestion,
        })),
      },
    },
  });

  const hard = plan.conflicts.filter((c) => c.severity === "HARD").length;
  console.log(
    `Seeded ${employees.length} employees, ${brands.length} brands, ${processes.length} processes. Demo roster ${DEMO_MONTH}/${DEMO_YEAR}: ${hard} hard conflicts.`,
  );
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (e) => {
    console.error(e);
    await prisma.$disconnect();
    process.exit(1);
  });
