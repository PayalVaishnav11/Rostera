import { AppRole } from "@prisma/client";
import { apiJson, currentLeadPodId, forbidden, isRole, readJsonObject, requiredString, withApiUser } from "@/lib/api-v1/http";
import { prisma } from "@/lib/db";
import { revalidatePath } from "next/cache";

export function GET(request: Request) {
  return withApiUser(request, async (user) => {
    const where = user.role === AppRole.ADMIN ? {} : user.role === AppRole.EMPLOYEE ? { employeeId: user.employeeId ?? "__none__" } : { employee: { podId: currentLeadPodId(user) ?? "__none__" } };
    return apiJson({ data: await prisma.assignment.findMany({ where, include: { employee: { include: { pod: true } }, brandProcess: { include: { brand: true, process: true } } }, orderBy: { employee: { name: "asc" } } }) });
  });
}

export function POST(request: Request) {
  return withApiUser(request, async (user) => {
    if (!isRole(user.role, AppRole.ADMIN)) return forbidden();
    const body = await readJsonObject(request);
    const employeeId = requiredString(body, "employeeId");
    const brandProcessId = requiredString(body, "brandProcessId");
    const data = await prisma.assignment.upsert({ where: { employeeId_brandProcessId: { employeeId, brandProcessId } }, create: { employeeId, brandProcessId }, update: {} });
    revalidatePath("/setup");
    revalidatePath("/roster");
    return apiJson({ data }, 201);
  });
}
