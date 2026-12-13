
import { AppRole } from "@prisma/client";

import { canAccessEmployee } from "@/lib/auth/access";

import {
  apiJson,
  forbidden,
  isRole,
  validMonth,
  withApiUser,
} from "@/lib/api/http";

import { getRosterBundle } from "@/lib/services/roster"

// --------------------------------------------------
// TYPES
// --------------------------------------------------

type Context = {
  params: Promise<{ period: string }>;
};

// --------------------------------------------------
// GET: FETCH ROSTER FOR A SPECIFIC PERIOD
// --------------------------------------------------

export async function GET(request: Request, context: Context) {
  return withApiUser(request, async (user) => {
    // Only workspace members with these roles can access rosters.
    if (
      !isRole(
        user.role,
        AppRole.ADMIN,
        AppRole.POD_LEAD,
        AppRole.EMPLOYEE,
      )
    ) {
      return forbidden();
    }

    // ------------------------------------------------
    // 1. VALIDATE PERIOD
    // ------------------------------------------------

    const { period } = await context.params;

    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(period)) {
      return apiJson(
        {
          error: {
            message: "Invalid period. Use YYYY-MM format.",
          },
        },
        400,
      );
    }

    const year = Number(period.slice(0, 4));
    const month = Number(period.slice(5, 7));

    if (!validMonth(year, month)) {
      return apiJson(
        {
          error: {
            message: "Provide a valid year (2020–2100) and month (1–12).",
          },
        },
        400,
      );
    }

    // ------------------------------------------------
    // 2. FETCH WORKSPACE-SCOPED ROSTER
    // ------------------------------------------------

    const bundle = await getRosterBundle(
      user.workspaceId,
      year,
      month,
    );

    // ------------------------------------------------
    // 3. FILTER EMPLOYEES BY ACCESS PERMISSIONS
    // ------------------------------------------------

    const employees = bundle.employees.filter((employee) =>
      canAccessEmployee(user, employee),
    );

    const employeeIds = new Set(
      employees.map((employee) => employee.id),
    );

    // ------------------------------------------------
    // 4. FILTER BRAND PROCESSES
    // ------------------------------------------------

    const visibleRules = bundle.brandProcesses.filter(
      (rule) =>
        user.role === AppRole.ADMIN ||
        rule.assignments.some((assignment) =>
          employeeIds.has(assignment.employee.id),
        ),
    );

    const visibleRuleIds = new Set(
      visibleRules.map((rule) => rule.id),
    );

    // ------------------------------------------------
    // 5. FILTER ROSTER DAYS AND CONFLICTS
    // ------------------------------------------------

    const data = bundle.roster
      ? {
        ...bundle.roster,

        // Only return roster days for accessible employees.
        days: bundle.roster.days.filter((day) =>
          employeeIds.has(day.employeeId),
        ),

        // Admins can see all conflicts.
        // Other roles only see conflicts for accessible processes.
        conflicts: bundle.roster.conflicts.filter(
          (conflict) =>
            user.role === AppRole.ADMIN ||
            Boolean(
              conflict.brandProcessId &&
              visibleRuleIds.has(conflict.brandProcessId),
            ),
        ),
      }
      : null;

    // ------------------------------------------------
    // 6. RETURN RESPONSE
    // ------------------------------------------------

    return apiJson({
      data,
    });
  });
}
