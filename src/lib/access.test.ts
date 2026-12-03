import { describe, expect, it } from "vitest";
import { AppRole } from "@prisma/client";
import { canAccessEmployee, type AuthenticatedAppUser } from "./access";

function user(
    role: AppRole,
    employeeId: string | null,
    podId: string | null,
    ledPodId: string | null = null,
) {
    return {
        role,
        employeeId,
        employee: employeeId
            ? {
                id: employeeId,
                name: "Test employee",
                podId,
                ledPod: ledPodId ? { id: ledPodId } : null,
            }
            : null,
    } as AuthenticatedAppUser;
}

describe("canAccessEmployee", () => {
    it("allows admins to access any employee", () => {
        expect(canAccessEmployee(user(AppRole.ADMIN, null, null), { id: "other", podId: "beta" })).toBe(true);
    });

    it("limits pod leads to their current pod", () => {
        const podLead = user(AppRole.POD_LEAD, "lead-1", "alpha", "alpha");
        expect(canAccessEmployee(podLead, { id: "member-1", podId: "alpha" })).toBe(true);
        expect(canAccessEmployee(podLead, { id: "member-2", podId: "beta" })).toBe(false);
    });

    it("revokes pod access when the linked employee is no longer that pod's lead", () => {
        const formerLead = user(AppRole.POD_LEAD, "lead-1", "alpha", "beta");
        expect(canAccessEmployee(formerLead, { id: "member-1", podId: "alpha" })).toBe(false);
    });

    it("limits employees to their own record", () => {
        const employee = user(AppRole.EMPLOYEE, "employee-1", "alpha");
        expect(canAccessEmployee(employee, { id: "employee-1", podId: "alpha" })).toBe(true);
        expect(canAccessEmployee(employee, { id: "employee-2", podId: "alpha" })).toBe(false);
    });
});
