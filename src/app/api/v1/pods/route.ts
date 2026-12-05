import { AppRole } from "@prisma/client";
import { apiJson, currentLeadPodId, withApiUser } from "@/lib/api-v1/http";
import { prisma } from "@/lib/db";

export function GET(request: Request) {
  return withApiUser(request, async (user) => {
    const where = user.role === AppRole.ADMIN ? {} : { id: user.role === AppRole.POD_LEAD ? currentLeadPodId(user) ?? "__no_pod__" : user.employee?.podId ?? "__no_pod__" };
    const data = await prisma.pod.findMany({ where, include: { lead: true, _count: { select: { employees: true } } }, orderBy: { name: "asc" } });
    return apiJson({ data });
  });
}
