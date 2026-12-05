import { AppRole } from "@prisma/client";
import { apiJson, badRequest, forbidden, isRole, readJsonObject, requiredString, withApiUser } from "@/lib/api-v1/http";
import { prisma } from "@/lib/db";
import { revalidatePath } from "next/cache";

const calendars = ["ALWAYS_ON", "HOLIDAYS_OFF", "SUNDAY_AND_HOLIDAYS_OFF"] as const;

export function GET(request: Request) {
  return withApiUser(request, async (user) => {
    if (!isRole(user.role, AppRole.ADMIN)) return forbidden();
    return apiJson({ data: await prisma.brandProcess.findMany({ include: { brand: true, process: true }, orderBy: { brand: { name: "asc" } } }) });
  });
}

export function POST(request: Request) {
  return withApiUser(request, async (user) => {
    if (!isRole(user.role, AppRole.ADMIN)) return forbidden();
    const body = await readJsonObject(request);
    const brandId = requiredString(body, "brandId");
    const processId = requiredString(body, "processId");
    const calendarType = body.calendarType === undefined ? "SUNDAY_AND_HOLIDAYS_OFF" : body.calendarType;
    if (!calendars.includes(calendarType as typeof calendars[number])) return badRequest("calendarType is invalid.");
    const minStaff = body.minStaff === undefined ? 1 : Number(body.minStaff);
    if (!Number.isInteger(minStaff) || minStaff < 1) return badRequest("minStaff must be a positive integer.");
    const data = await prisma.brandProcess.upsert({ where: { brandId_processId: { brandId, processId } }, create: { brandId, processId, calendarType: calendarType as typeof calendars[number], minStaff }, update: { calendarType: calendarType as typeof calendars[number], minStaff }, include: { brand: true, process: true } });
    revalidatePath("/setup");
    return apiJson({ data }, 201);
  });
}
