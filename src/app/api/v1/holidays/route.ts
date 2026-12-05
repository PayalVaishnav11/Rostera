import { AppRole } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { apiJson, forbidden, isRole, parseDate, readJsonObject, requiredString, withApiUser } from "@/lib/api-v1/http";
import { prisma } from "@/lib/db";

export function GET(request: Request) {
  return withApiUser(request, async () => {
    const url = new URL(request.url);
    const year = url.searchParams.get("year");
    const where = year ? { date: { gte: `${year}-01-01`, lte: `${year}-12-31` } } : {};
    return apiJson({ data: await prisma.publicHoliday.findMany({ where, orderBy: { date: "asc" } }) });
  });
}

export function POST(request: Request) {
  return withApiUser(request, async (user) => {
    if (!isRole(user.role, AppRole.ADMIN)) return forbidden();
    const body = await readJsonObject(request);
    const date = requiredString(body, "date");
    parseDate(date, "date");
    const name = requiredString(body, "name");
    const data = await prisma.publicHoliday.upsert({ where: { date }, create: { date, name }, update: { name } });
    revalidatePath("/setup");
    revalidatePath("/roster");
    return apiJson({ data }, 201);
  });
}
