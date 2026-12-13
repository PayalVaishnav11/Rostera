
import { describe, expect, it } from "vitest";

import {
  generateRoster,
  isOperatingDay,
  type SchedulerInput,
} from "@/lib/scheduler/engine";

function baseInput(
  overrides: Partial<SchedulerInput> = {},
): SchedulerInput {
  return {
    year: 2026,
    month: 12,
    employees: [
      {
        id: "e1",
        name: "Alice",
        weeklyOffDays: ["TUESDAY"],
        weeklyOffPolicy: "PREFERRED",
        podId: "p1",
      },
      {
        id: "e2",
        name: "Bob",
        weeklyOffDays: ["WEDNESDAY"],
        weeklyOffPolicy: "PREFERRED",
        podId: "p1",
      },
      {
        id: "e3",
        name: "Cara",
        weeklyOffDays: ["MONDAY"],
        weeklyOffPolicy: "PREFERRED",
        podId: "p2",
      },
    ],
    brandProcesses: [],
    holidays: ["2026-12-25"],
    availability: [],
    ...overrides,
  };
}

// --------------------------------------------------
// isOperatingDay
// --------------------------------------------------

describe("isOperatingDay", () => {
  it("ALWAYS_ON includes Sundays and holidays", () => {
    expect(
      isOperatingDay(
        "2026-12-06",
        "ALWAYS_ON",
        new Set(["2026-12-25"]),
      ),
    ).toBe(true);

    expect(
      isOperatingDay(
        "2026-12-25",
        "ALWAYS_ON",
        new Set(["2026-12-25"]),
      ),
    ).toBe(true);
  });

  it("HOLIDAYS_OFF skips holidays but not Sundays", () => {
    expect(
      isOperatingDay(
        "2026-12-25",
        "HOLIDAYS_OFF",
        new Set(["2026-12-25"]),
      ),
    ).toBe(false);

    expect(
      isOperatingDay(
        "2026-12-06",
        "HOLIDAYS_OFF",
        new Set(["2026-12-25"]),
      ),
    ).toBe(true);
  });

  it("SUNDAY_AND_HOLIDAYS_OFF skips both", () => {
    expect(
      isOperatingDay(
        "2026-12-06",
        "SUNDAY_AND_HOLIDAYS_OFF",
        new Set(["2026-12-25"]),
      ),
    ).toBe(false);

    expect(
      isOperatingDay(
        "2026-12-25",
        "SUNDAY_AND_HOLIDAYS_OFF",
        new Set(["2026-12-25"]),
      ),
    ).toBe(false);

    expect(
      isOperatingDay(
        "2026-12-07",
        "SUNDAY_AND_HOLIDAYS_OFF",
        new Set(["2026-12-25"]),
      ),
    ).toBe(true);
  });
});

// --------------------------------------------------
// generateRoster
// --------------------------------------------------

describe("generateRoster", () => {
  it("flags a single-resource leave as a hard gap", () => {
    const result = generateRoster(
      baseInput({
        brandProcesses: [
          {
            id: "bp1",
            brandId: "b1",
            brandName: "VelvetNest",
            processId: "cs",
            processName: "CS",
            calendarType: "ALWAYS_ON",
            minStaff: 1,
            assigneeIds: ["e1"],
          },
        ],
        availability: [
          {
            employeeId: "e1",
            date: "2026-12-10",
            kind: "LEAVE",
          },
        ],
      }),
    );

    const day = result.days.find(
      (d) =>
        d.employeeId === "e1" &&
        d.date === "2026-12-10",
    );

    expect(day?.status).toBe("LEAVE");

    const hard = result.conflicts.filter(
      (c) =>
        c.severity === "HARD" &&
        c.date === "2026-12-10",
    );

    expect(hard.length).toBe(1);
    expect(hard[0].message).toContain("only 0 available");
    expect(hard[0].message).toContain("Alice (leave)");
  });

  it("shared process survives one leave when minStaff is 1 and two are assigned", () => {
    const result = generateRoster(
      baseInput({
        brandProcesses: [
          {
            id: "bp1",
            brandId: "b1",
            brandName: "CedarKitchen",
            processId: "cs",
            processName: "CS",
            calendarType: "ALWAYS_ON",
            minStaff: 1,
            assigneeIds: ["e1", "e2"],
          },
        ],
        availability: [
          {
            employeeId: "e1",
            date: "2026-12-12",
            kind: "LEAVE",
          },
        ],
      }),
    );

    const hard = result.conflicts.filter(
      (c) =>
        c.severity === "HARD" &&
        c.date === "2026-12-12",
    );

    expect(hard.length).toBe(0);
  });

  // ----------------------------------------------
  // Preferred weekly offs
  // ----------------------------------------------

  it("preferred weekly off yields to coverage", () => {
    // Alice prefers Tuesday. She is the only assigned employee.
    const result = generateRoster(
      baseInput({
        employees: [
          {
            id: "e1",
            name: "Alice",
            weeklyOffDays: ["TUESDAY"],
            weeklyOffPolicy: "PREFERRED",
            podId: "p1",
          },
        ],
        brandProcesses: [
          {
            id: "bp1",
            brandId: "b1",
            brandName: "GlowKart",
            processId: "cs",
            processName: "CS",
            calendarType: "ALWAYS_ON",
            minStaff: 1,
            assigneeIds: ["e1"],
          },
        ],
      }),
    );

    // 2026-12-01 is Tuesday.
    const tue = result.days.find(
      (d) =>
        d.employeeId === "e1" &&
        d.date === "2026-12-01",
    );

    expect(tue?.status).toBe("WORKING");

    expect(
      result.conflicts.some(
        (c) =>
          c.severity === "SOFT" &&
          c.date === "2026-12-01",
      ),
    ).toBe(true);
  });

  it("keeps a preferred weekly off when coverage permits", () => {
    const result = generateRoster(
      baseInput({
        employees: [
          {
            id: "e1",
            name: "Alice",
            weeklyOffDays: ["TUESDAY"],
            weeklyOffPolicy: "PREFERRED",
            podId: "p1",
          },
          {
            id: "e2",
            name: "Bob",
            weeklyOffDays: ["WEDNESDAY"],
            weeklyOffPolicy: "PREFERRED",
            podId: "p1",
          },
        ],
        brandProcesses: [
          {
            id: "bp1",
            brandId: "b1",
            brandName: "GlowKart",
            processId: "cs",
            processName: "CS",
            calendarType: "ALWAYS_ON",
            minStaff: 1,
            assigneeIds: ["e1", "e2"],
          },
        ],
      }),
    );

    const tue = result.days.find(
      (d) =>
        d.employeeId === "e1" &&
        d.date === "2026-12-01",
    );

    expect(tue?.status).toBe("WEEKLY_OFF");
  });

  // ----------------------------------------------
  // Mandatory weekly offs
  // ----------------------------------------------

  it("mandatory weekly off is not overridden when coverage is insufficient", () => {
    const result = generateRoster(
      baseInput({
        employees: [
          {
            id: "e1",
            name: "Alice",
            weeklyOffDays: ["TUESDAY"],
            weeklyOffPolicy: "MANDATORY",
            podId: "p1",
          },
        ],
        brandProcesses: [
          {
            id: "bp1",
            brandId: "b1",
            brandName: "GlowKart",
            processId: "cs",
            processName: "CS",
            calendarType: "ALWAYS_ON",
            minStaff: 1,
            assigneeIds: ["e1"],
          },
        ],
      }),
    );

    const tue = result.days.find(
      (day) =>
        day.employeeId === "e1" &&
        day.date === "2026-12-01",
    );

    expect(tue?.status).toBe("WEEKLY_OFF");

    expect(
      result.conflicts.some(
        (conflict) =>
          conflict.severity === "HARD" &&
          conflict.date === "2026-12-01",
      ),
    ).toBe(true);
  });

  it("keeps all selected mandatory weekly off days", () => {
    const result = generateRoster(
      baseInput({
        employees: [
          {
            id: "e1",
            name: "Alice",
            weeklyOffDays: ["TUESDAY", "THURSDAY"],
            weeklyOffPolicy: "MANDATORY",
            podId: "p1",
          },
        ],
      }),
    );

    const tuesday = result.days.find(
      (day) =>
        day.employeeId === "e1" &&
        day.date === "2026-12-01",
    );

    const thursday = result.days.find(
      (day) =>
        day.employeeId === "e1" &&
        day.date === "2026-12-03",
    );

    expect(tuesday?.status).toBe("WEEKLY_OFF");
    expect(thursday?.status).toBe("WEEKLY_OFF");
  });

  // ----------------------------------------------
  // Brand calendar and holidays
  // ----------------------------------------------

  it("Sunday-off brand ignores Sundays", () => {
    const result = generateRoster(
      baseInput({
        brandProcesses: [
          {
            id: "bp1",
            brandId: "b1",
            brandName: "BrewBox",
            processId: "acc",
            processName: "ACC",
            calendarType: "SUNDAY_AND_HOLIDAYS_OFF",
            minStaff: 1,
            assigneeIds: ["e1"],
          },
        ],
        availability: [
          {
            employeeId: "e1",
            date: "2026-12-06",
            kind: "LEAVE",
          },
        ],
      }),
    );

    // December 6, 2026 is Sunday.
    expect(
      result.conflicts.some(
        (c) =>
          c.severity === "HARD" &&
          c.date === "2026-12-06",
      ),
    ).toBe(false);
  });

  it("holiday-off brand ignores a public holiday", () => {
    const result = generateRoster(
      baseInput({
        brandProcesses: [
          {
            id: "bp1",
            brandId: "b1",
            brandName: "FitFuel",
            processId: "ndr",
            processName: "NDR",
            calendarType: "HOLIDAYS_OFF",
            minStaff: 1,
            assigneeIds: ["e1"],
          },
        ],
        holidays: ["2026-12-25"],
        availability: [
          {
            employeeId: "e1",
            date: "2026-12-25",
            kind: "LEAVE",
          },
        ],
      }),
    );

    expect(
      result.conflicts.some(
        (c) =>
          c.severity === "HARD" &&
          c.date === "2026-12-25",
      ),
    ).toBe(false);
  });

  // ----------------------------------------------
  // Multi-brand coverage and backups
  // ----------------------------------------------

  it("multi-brand employee off creates gaps on each brand-process they alone cover", () => {
    const result = generateRoster(
      baseInput({
        brandProcesses: [
          {
            id: "bp1",
            brandId: "b1",
            brandName: "BrandA",
            processId: "cs",
            processName: "CS",
            calendarType: "ALWAYS_ON",
            minStaff: 1,
            assigneeIds: ["e1"],
          },
          {
            id: "bp2",
            brandId: "b2",
            brandName: "BrandB",
            processId: "acc",
            processName: "ACC",
            calendarType: "ALWAYS_ON",
            minStaff: 1,
            assigneeIds: ["e1"],
          },
          {
            id: "bp3",
            brandId: "b3",
            brandName: "BrandC",
            processId: "ndr",
            processName: "NDR",
            calendarType: "ALWAYS_ON",
            minStaff: 1,
            assigneeIds: ["e2"],
          },
        ],
        availability: [
          {
            employeeId: "e1",
            date: "2026-12-09",
            kind: "LEAVE",
          },
        ],
      }),
    );

    const hard = result.conflicts.filter(
      (c) =>
        c.severity === "HARD" &&
        c.date === "2026-12-09",
    );

    expect(
      hard.map((c) => c.brandName).sort(),
    ).toEqual(["BrandA", "BrandB"]);
  });

  it("suggests backups from same process on other brands", () => {
    const result = generateRoster(
      baseInput({
        brandProcesses: [
          {
            id: "bp1",
            brandId: "b1",
            brandName: "BrandA",
            processId: "cs",
            processName: "CS",
            calendarType: "ALWAYS_ON",
            minStaff: 1,
            assigneeIds: ["e1"],
          },
          {
            id: "bp2",
            brandId: "b2",
            brandName: "BrandB",
            processId: "cs",
            processName: "CS",
            calendarType: "ALWAYS_ON",
            minStaff: 1,
            assigneeIds: ["e2"],
          },
        ],
        availability: [
          {
            employeeId: "e1",
            date: "2026-12-11",
            kind: "LEAVE",
          },
        ],
      }),
    );

    const gap = result.conflicts.find(
      (c) =>
        c.severity === "HARD" &&
        c.date === "2026-12-11",
    );

    expect(gap?.backupSuggestion).toMatch(/Bob/);
  });
});
