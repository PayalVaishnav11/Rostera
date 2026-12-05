import { AppRole, AvailabilityKind } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { canAccessEmployee } from "@/lib/access";
import { apiJson, badRequest, currentLeadPodId, forbidden, isRole, parseDate, readJsonObject, requiredString, withApiUser } from "@/lib/api-v1/http";
import { prisma } from "@/lib/db";
import { revalidateRosterFromCurrentState } from "@/lib/roster-service";

export function GET(request: Request) {
  return withApiUser(request, async (user) => {
    const employeeWhere = user.role === AppRole.ADMIN ? {} : user.role === AppRole.POD_LEAD ? { podId: currentLeadPodId(user) ?? "__none__" } : { id: user.employeeId ?? "__none__" };
    return apiJson({ data: await prisma.availability.findMany({ where: { employee: employeeWhere }, include: { employee: { select: { id: true, name: true, podId: true } } }, orderBy: [{ date: "asc" }, { employee: { name: "asc" } }] }) });
  });
}

export function POST(request: Request) {
  return withApiUser(request, async (user) => {
    if (!isRole(user.role, AppRole.ADMIN, AppRole.POD_LEAD)) return forbidden();
    const body = await readJsonObject(request);
    const employeeId = requiredString(body, "employeeId");
    const date = requiredString(body, "date");
    parseDate(date, "date");
    if (!Object.values(AvailabilityKind).includes(body.kind as AvailabilityKind)) return badRequest("kind is invalid.");
    const employee = await prisma.employee.findUnique({ where: { id: employeeId }, select: { id: true, podId: true } });
    if (!employee || !canAccessEmployee(user, employee)) return forbidden("Employee is outside your access scope.");
    const note = typeof body.note === "string" ? body.note : null;
    const data = await prisma.availability.upsert({ where: { employeeId_date: { employeeId, date } }, create: { employeeId, date, kind: body.kind as AvailabilityKind, note }, update: { kind: body.kind as AvailabilityKind, note } });
    const [year, month] = date.split("-").map(Number);
    const roster = await prisma.roster.findUnique({ where: { year_month: { year, month } }, select: { id: true } });
    if (roster) await revalidateRosterFromCurrentState(year, month);
    revalidatePath("/setup");
    revalidatePath("/roster");
    return apiJson({ data }, 201);
  });
}

