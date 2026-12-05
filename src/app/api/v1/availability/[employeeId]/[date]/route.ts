import { AppRole } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { canAccessEmployee } from "@/lib/access";
import { apiJson, forbidden, isRole, notFound, parseDate, withApiUser } from "@/lib/api-v1/http";
import { prisma } from "@/lib/db";
import { revalidateRosterFromCurrentState } from "@/lib/roster-service";

type Context = { params: Promise<{ employeeId: string; date: string }> };

export async function DELETE(request: Request, context: Context) {
  return withApiUser(request, async (user) => {
    if (!isRole(user.role, AppRole.ADMIN, AppRole.POD_LEAD)) return forbidden();
    const { employeeId, date } = await context.params;
    parseDate(date, "date");
    const employee = await prisma.employee.findUnique({ where: { id: employeeId }, select: { id: true, podId: true } });
    if (!employee || !canAccessEmployee(user, employee)) return forbidden("Employee is outside your access scope.");
    const deleted = await prisma.availability.deleteMany({ where: { employeeId, date } });
    if (deleted.count === 0) return notFound("Availability record not found.");
    const [year, month] = date.split("-").map(Number);
    await revalidateRosterFromCurrentState(year, month);
    revalidatePath("/setup");
    revalidatePath("/roster");
    return apiJson({ data: { employeeId, date, deleted: true } });
  });
}
