import { AppRole } from "@prisma/client";
import { canAccessEmployee } from "@/lib/access";
import { apiJson, parseMonth, withApiUser } from "@/lib/api-v1/http";
import { getRosterBundle } from "@/lib/roster-service";

type Context = { params: Promise<{ period: string }> };

export async function GET(request: Request, context: Context) {
  return withApiUser(request, async (user) => {
    const { period } = await context.params;
    const url = new URL(request.url);
    const [yearText, monthText] = period.split("-");
    url.searchParams.set("year", yearText ?? "");
    url.searchParams.set("month", monthText ?? "");
    const { year, month } = parseMonth(url);
    const bundle = await getRosterBundle(year, month);
    const employees = bundle.employees.filter((employee) => canAccessEmployee(user, employee));
    const employeeIds = new Set(employees.map((employee) => employee.id));
    const visibleRules = bundle.brandProcesses.filter((rule) => user.role === AppRole.ADMIN || rule.assignments.some((assignment) => employeeIds.has(assignment.employee.id)));
    const ruleIds = new Set(visibleRules.map((rule) => rule.id));
    const data = bundle.roster ? {
      ...bundle.roster,
      days: bundle.roster.days.filter((day) => employeeIds.has(day.employeeId)),
      conflicts: bundle.roster.conflicts.filter((conflict) => user.role === AppRole.ADMIN || Boolean(conflict.brandProcessId && ruleIds.has(conflict.brandProcessId))),
    } : null;
    return apiJson({ data });
  });
}
