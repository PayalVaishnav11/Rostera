import { AppRole } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { apiJson, forbidden, isRole, readJsonObject, withApiUser } from "@/lib/api-v1/http";
import { syncIndiaHolidayCalendar } from "@/lib/holiday-calendar";

export function POST(request: Request) {
  return withApiUser(request, async (user) => {
    if (!isRole(user.role, AppRole.ADMIN)) return forbidden();
    const body = await readJsonObject(request);
    const year = body.year === undefined ? new Date().getFullYear() : Number(body.year);
    const data = await syncIndiaHolidayCalendar(year);
    revalidatePath("/setup");
    revalidatePath("/roster");
    revalidatePath("/");
    return apiJson({ data });
  });
}
