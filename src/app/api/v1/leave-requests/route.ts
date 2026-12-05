import { AppRole, AvailabilityKind, LeaveRequestStatus } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { apiJson, badRequest, conflict, currentLeadPodId, forbidden, isRole, parseDate, readJsonObject, requiredString, withApiUser } from "@/lib/api-v1/http";
import { prisma } from "@/lib/db";

export function GET(request: Request) {
  return withApiUser(request, async (user) => {
    const where = user.role === AppRole.ADMIN ? {} : user.role === AppRole.EMPLOYEE ? { employeeId: user.employeeId ?? "__none__" } : { employee: { podId: currentLeadPodId(user) ?? "__none__" } };
    return apiJson({ data: await prisma.leaveRequest.findMany({ where, include: { employee: { select: { id: true, name: true, podId: true } } }, orderBy: [{ status: "asc" }, { startDate: "asc" }] }) });
  });
}

export function POST(request: Request) {
  return withApiUser(request, async (user) => {
    if (!isRole(user.role, AppRole.ADMIN, AppRole.POD_LEAD, AppRole.EMPLOYEE)) return forbidden();
    if (!user.employeeId) return forbidden("Link this account to an employee record before requesting leave.");
    const body = await readJsonObject(request);
    const startDate = requiredString(body, "startDate");
    const endDate = requiredString(body, "endDate");
    const start = parseDate(startDate, "startDate");
    const end = parseDate(endDate, "endDate");
    if (end < start || (end.getTime() - start.getTime()) / 86_400_000 > 90) return badRequest("Date range must be valid and no longer than 90 days.");
    const kind = body.kind ?? AvailabilityKind.LEAVE;
    if (kind !== AvailabilityKind.LEAVE && kind !== AvailabilityKind.COMP_OFF) return badRequest("kind must be LEAVE or COMP_OFF.");
    const overlap = await prisma.leaveRequest.findFirst({ where: { employeeId: user.employeeId, status: { in: [LeaveRequestStatus.PENDING, LeaveRequestStatus.APPROVED] }, startDate: { lte: endDate }, endDate: { gte: startDate } } });
    if (overlap) return conflict("Date range overlaps an existing request.");
    const data = await prisma.leaveRequest.create({ data: { employeeId: user.employeeId, requesterId: user.id, startDate, endDate, kind: kind as AvailabilityKind, reason: typeof body.reason === "string" ? body.reason.trim() : null } });
    revalidatePath("/roster");
    return apiJson({ data }, 201);
  });
}
