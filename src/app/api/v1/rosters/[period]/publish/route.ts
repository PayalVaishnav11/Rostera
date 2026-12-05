import { AppRole } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { apiJson, badRequest, forbidden, isRole, validMonth, withApiUser } from "@/lib/api-v1/http";
import { prisma } from "@/lib/db";

type Context = { params: Promise<{ period: string }> };

export async function POST(request: Request, context: Context) {
  return withApiUser(request, async (user) => {
    if (!isRole(user.role, AppRole.ADMIN)) return forbidden();
    const { period } = await context.params;
    const match = /^(\d{4})-(\d{1,2})$/.exec(period);
    if (!match) return badRequest("Period must use YYYY-MM format.");
    const year = Number(match[1]);
    const month = Number(match[2]);
    if (!validMonth(year, month)) return badRequest("Period is outside the supported range.");
    const data = await prisma.roster.update({ where: { year_month: { year, month } }, data: { status: "PUBLISHED" } });
    revalidatePath("/roster");
    return apiJson({ data });
  });
}
