import { AppRole, LeaveRequestStatus } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { canAccessEmployee } from "@/lib/access";
import { apiJson, ApiError, badRequest, forbidden, isRole, notFound, parseDate, readJsonObject, withApiUser } from "@/lib/api-v1/http";
import { prisma } from "@/lib/db";
import { revalidateRosterFromCurrentState } from "@/lib/roster-service";

type Context = { params: Promise<{ id: string }> };

export async function PATCH(request: Request, context: Context) {
  return withApiUser(request, async (user) => {
    if (!isRole(user.role, AppRole.ADMIN, AppRole.POD_LEAD)) return forbidden();
    const { id } = await context.params;
    const body = await readJsonObject(request);
    const decision = body.decision;
    if (decision !== LeaveRequestStatus.APPROVED && decision !== LeaveRequestStatus.REJECTED) return badRequest("decision must be APPROVED or REJECTED.");
    const leaveRequest = await prisma.leaveRequest.findUnique({ where: { id }, include: { employee: { select: { id: true, podId: true } } } });
    if (!leaveRequest || leaveRequest.status !== LeaveRequestStatus.PENDING) return notFound("Pending leave request not found.");
    if (!canAccessEmployee(user, leaveRequest.employee)) return forbidden("Leave request is outside your access scope.");
    const start = parseDate(leaveRequest.startDate, "startDate");
    const end = parseDate(leaveRequest.endDate, "endDate");

    await prisma.$transaction(async (tx) => {
      const updated = await tx.leaveRequest.updateMany({ where: { id, status: LeaveRequestStatus.PENDING }, data: { status: decision, reviewerId: user.id, decisionNote: typeof body.decisionNote === "string" ? body.decisionNote.trim() : null, decidedAt: new Date() } });
      if (updated.count !== 1) throw new ApiError("Leave request was already reviewed.", 409);
      if (decision === LeaveRequestStatus.APPROVED) {
        const existing = await tx.availability.findFirst({ where: { employeeId: leaveRequest.employeeId, date: { gte: leaveRequest.startDate, lte: leaveRequest.endDate } } });
        if (existing) throw new ApiError("Availability already exists within this date range.", 409);
        for (let date = start; date <= end; date = new Date(date.getTime() + 86_400_000)) {
          await tx.availability.create({ data: { employeeId: leaveRequest.employeeId, date: date.toISOString().slice(0, 10), kind: leaveRequest.kind, note: leaveRequest.reason } });
        }
      }
    });

    if (decision === LeaveRequestStatus.APPROVED) {
      const months = new Set<string>();
      for (let date = start; date <= end; date = new Date(date.getTime() + 86_400_000)) months.add(`${date.getUTCFullYear()}-${date.getUTCMonth() + 1}`);
      for (const month of months) {
        const [year, monthNumber] = month.split("-").map(Number);
        const roster = await prisma.roster.findUnique({ where: { year_month: { year, month: monthNumber } }, select: { id: true } });
        if (roster) await revalidateRosterFromCurrentState(year, monthNumber);
      }
    }

    revalidatePath("/roster");
    revalidatePath("/");
    return apiJson({ data: await prisma.leaveRequest.findUnique({ where: { id } }) });
  });
}
