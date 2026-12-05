import { AppRole } from "@prisma/client";
import { apiJson, badRequest, currentLeadPodId, forbidden, isRole, readJsonObject, requiredString, withApiUser } from "@/lib/api-v1/http";
import { prisma } from "@/lib/db";

export function GET(request: Request) {
  return withApiUser(request, async (user) => {
    const where = user.role === AppRole.ADMIN ? {} : user.role === AppRole.POD_LEAD ? { podId: currentLeadPodId(user) ?? "__no_pod__" } : { id: user.employeeId ?? "__no_employee__" };
    const employees = await prisma.employee.findMany({ where, include: { pod: true, _count: { select: { assignments: true } } }, orderBy: { name: "asc" } });
    return apiJson({ data: employees.map(({ id, name, role, pod, preferredWeeklyOff, _count }) => ({ id, name, role, pod: pod?.name ?? null, preferredWeeklyOff, assignmentCount: _count.assignments })) });
  });
}

export function POST(request: Request) {
  return withApiUser(request, async (user) => {
    if (!isRole(user.role, AppRole.ADMIN)) return forbidden();
    const body = await readJsonObject(request);
    const preferredWeeklyOff = body.preferredWeeklyOff === undefined ? 0 : Number(body.preferredWeeklyOff);
    if (!Number.isInteger(preferredWeeklyOff) || preferredWeeklyOff < 0 || preferredWeeklyOff > 6) return badRequest("preferredWeeklyOff must be an integer from 0 to 6.");
    const role = typeof body.role === "string" && body.role.trim() ? body.role.trim() : "Associate";
    const podId = typeof body.podId === "string" && body.podId.trim() ? body.podId.trim() : null;
    const data = await prisma.employee.create({ data: { name: requiredString(body, "name"), role, podId, preferredWeeklyOff } });
    return apiJson({ data }, 201);
  });
}
