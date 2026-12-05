import { AppRole, DayStatus } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { canAccessEmployee } from "@/lib/access";
import { apiJson, badRequest, forbidden, isRole, parseDate, readJsonObject, requiredString, withApiUser } from "@/lib/api-v1/http";
import { prisma } from "@/lib/db";
import { setEmployeeDayStatus } from "@/lib/roster-service";

export function PATCH(request: Request) {
  return withApiUser(request, async (user) => {
    if (!isRole(user.role, AppRole.ADMIN, AppRole.POD_LEAD)) return forbidden();
    const body = await readJsonObject(request);
    const employeeId = requiredString(body, "employeeId");
    const date = requiredString(body, "date");
    parseDate(date, "date");
    if (!Object.values(DayStatus).includes(body.status as DayStatus)) return badRequest("status is invalid.");
    const employee = await prisma.employee.findUnique({ where: { id: employeeId }, select: { id: true, podId: true } });
    if (!employee || !canAccessEmployee(user, employee)) return forbidden("Employee is outside your access scope.");
    const [year, month] = date.split("-").map(Number);
    const data = await setEmployeeDayStatus(year, month, employeeId, date, body.status as DayStatus);
    revalidatePath("/roster");
    return apiJson({ data });
  });
}
