
import { AppRole } from "@prisma/client";
import { revalidatePath } from "next/cache";

import { canAccessEmployee } from "@/lib/auth/access";

import {
  apiJson,
  badRequest,
  forbidden,
  isRole,
  parseMonth,
  readJsonObject,
  validMonth,
  withApiUser,
} from "@/lib/api/http";

import {
  getRosterBundle,
  generateAndSaveRoster,
} from "@/lib/services/roster"

// --------------------------------------------------
// GET: FETCH ROSTER
// --------------------------------------------------

export function GET(request: Request) {
  return withApiUser(request, async (user) => {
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

    const { year, month } = parseMonth(
      new URL(request.url),
    );

    const bundle = await getRosterBundle(
      user.workspaceId,
      year,
      month,
    );

    // Restrict employees to the caller's access scope.
    const employees = bundle.employees.filter((employee) =>
      canAccessEmployee(user, employee),
    );

    const employeeIds = new Set(
      employees.map((employee) => employee.id),
    );

    // Admins can access all workspace brand processes.
    // Other roles can access processes assigned to employees
    // within their permitted employee scope.
    const brandProcesses = bundle.brandProcesses
      .filter(
        (item) =>
          user.role === AppRole.ADMIN ||
          item.assignments.some((assignment) =>
            employeeIds.has(assignment.employeeId),
          ),
      )
      .map((item) => ({
        ...item,
        assignments:
          user.role === AppRole.ADMIN
            ? item.assignments
            : item.assignments.filter((assignment) =>
              employeeIds.has(assignment.employeeId),
            ),
      }));

    const brandProcessIds = new Set(
      brandProcesses.map((item) => item.id),
    );

    const roster = bundle.roster
      ? {
        ...bundle.roster,

        // Only return days belonging to accessible employees.
        days: bundle.roster.days.filter((day) =>
          employeeIds.has(day.employeeId),
        ),

        // Non-admin users only see conflicts related to
        // brand processes within their access scope.
        conflicts: bundle.roster.conflicts
          .filter(
            (conflict) =>
              user.role === AppRole.ADMIN ||
              Boolean(
                conflict.brandProcessId &&
                brandProcessIds.has(
                  conflict.brandProcessId,
                ),
              ),
          )
          .map((conflict) => ({
            ...conflict,

            // Avoid exposing suggestions containing
            // employee information outside their scope.
            backupSuggestion:
              user.role === AppRole.ADMIN
                ? conflict.backupSuggestion
                : null,
          })),
      }
      : null;

    return apiJson({
      data: roster,
      employees,
      brandProcesses,
    });
  });
}

// --------------------------------------------------
// POST: GENERATE ROSTER
// --------------------------------------------------

export function POST(request: Request) {
  return withApiUser(request, async (user) => {
    // Only workspace admins can generate rosters.
    if (!isRole(user.role, AppRole.ADMIN)) {
      return forbidden();
    }

    const body = await readJsonObject(request);

    const year = body.year;
    const month = body.month;

    if (
      typeof year !== "number" ||
      !Number.isInteger(year) ||
      typeof month !== "number" ||
      !Number.isInteger(month) ||
      !validMonth(year, month)
    ) {
      return badRequest(
        "Provide a valid integer year and month.",
      );
    }

    const roster = await generateAndSaveRoster(
      user.workspaceId,
      year,
      month,
    );

    revalidatePath("/");
    revalidatePath("/roster");

    return apiJson(
      {
        data: roster,
        summary: {
          hardConflicts: roster.conflicts.filter(
            (item) => item.severity === "HARD",
          ).length,

          softConflicts: roster.conflicts.filter(
            (item) => item.severity === "SOFT",
          ).length,
        },
      },
      200,
    );
  });
}
