import { AppRole } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { canAccessEmployee } from "@/lib/access";
import { apiJson, badRequest, forbidden, isRole, parseMonth, readJsonObject, validMonth, withApiUser } from "@/lib/api-v1/http";
import { getRosterBundle, generateAndSaveRoster } from "@/lib/roster-service";

export function GET(request: Request) {
  return withApiUser(request, async (user) => {
    const { year, month } = parseMonth(new URL(request.url));
    const bundle = await getRosterBundle(year, month);
    const employees = bundle.employees.filter((employee) => canAccessEmployee(user, employee));
    const employeeIds = new Set(employees.map((employee) => employee.id));
    const brandProcesses = bundle.brandProcesses.filter((item) => user.role === AppRole.ADMIN || item.assignments.some((assignment) => employeeIds.has(assignment.employee.id)));
    const brandProcessIds = new Set(brandProcesses.map((item) => item.id));
    const data = bundle.roster ? {
      ...bundle.roster,
      days: bundle.roster.days.filter((day) => employeeIds.has(day.employeeId)),
      conflicts: bundle.roster.conflicts.filter((conflict) => user.role === AppRole.ADMIN || Boolean(conflict.brandProcessId && brandProcessIds.has(conflict.brandProcessId))),
    } : null;
    return apiJson({ data });
  });
}

export function POST(request: Request) {
  return withApiUser(request, async (user) => {
    if (!isRole(user.role, AppRole.ADMIN)) return forbidden();
    const body = await readJsonObject(request);
    const year = Number(body.year);
    const month = Number(body.month);
    if (!validMonth(year, month)) return badRequest("Provide a valid year (2020–2100) and month (1–12).");
    const roster = await generateAndSaveRoster(year, month);
    revalidatePath("/");
    revalidatePath("/roster");
    return apiJson({ data: roster, summary: { hardConflicts: roster.conflicts.filter((item) => item.severity === "HARD").length, softConflicts: roster.conflicts.filter((item) => item.severity === "SOFT").length } }, 201);
  });
}
