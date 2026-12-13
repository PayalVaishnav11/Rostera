
import { describe, expect, it } from "vitest";
import { AppRole } from "@prisma/client";
import {
  canAccessEmployee,
  type AuthenticatedAppUser,
} from "./access";

function user(
  role: AppRole,
  employeeId: string | null,
  podId: string | null,
  ledPodIds: string[] = [],
) {
  return {
    role,
    employeeId,
    employee: employeeId
      ? {
          id: employeeId,
          name: "Test employee",
          podId,
          ledPods: ledPodIds.map((id) => ({ id })),
        }
      : null,
  } as AuthenticatedAppUser;
}

describe("canAccessEmployee", () => {
  it("allows admins to access any employee", () => {
    expect(
      canAccessEmployee(
        user(AppRole.ADMIN, null, null),
        { id: "other", podId: "beta" },
      ),
    ).toBe(true);
  });

  it("allows pod leads to access employees in their managed pods", () => {
    const podLead = user(
      AppRole.POD_LEAD,
      "lead-1",
      "alpha",
      ["alpha", "beta"],
    );

    expect(
      canAccessEmployee(podLead, {
        id: "member-1",
        podId: "alpha",
      }),
    ).toBe(true);

    expect(
      canAccessEmployee(podLead, {
        id: "member-2",
        podId: "beta",
      }),
    ).toBe(true);

    expect(
      canAccessEmployee(podLead, {
        id: "member-3",
        podId: "gamma",
      }),
    ).toBe(false);
  });

  it("revokes access when a pod is no longer managed by the lead", () => {
    const formerLead = user(
      AppRole.POD_LEAD,
      "lead-1",
      "alpha",
      ["beta"],
    );

    expect(
      canAccessEmployee(formerLead, {
        id: "member-1",
        podId: "alpha",
      }),
    ).toBe(false);
  });

  it("denies pod leads access when they manage no pods", () => {
    const podLead = user(
      AppRole.POD_LEAD,
      "lead-1",
      "alpha",
    );

    expect(
      canAccessEmployee(podLead, {
        id: "member-1",
        podId: "alpha",
      }),
    ).toBe(false);
  });

  it("limits employees to their own record", () => {
    const employee = user(
      AppRole.EMPLOYEE,
      "employee-1",
      "alpha",
    );

    expect(
      canAccessEmployee(employee, {
        id: "employee-1",
        podId: "alpha",
      }),
    ).toBe(true);

    expect(
      canAccessEmployee(employee, {
        id: "employee-2",
        podId: "alpha",
      }),
    ).toBe(false);
  });
});
