
import { AppRole } from "@prisma/client";
import { revalidatePath } from "next/cache";
import {
  apiJson,
  badRequest,
  forbidden,
  isRole,
  readJsonObject,
  withApiUser,
} from "@/lib/api/http";
import { syncIndiaHolidayCalendar } from "@/lib/services/holiday-service";

export function POST(request: Request) {
  return withApiUser(request, async (user) => {
    if (!isRole(user.role, AppRole.ADMIN)) {
      return forbidden();
    }

    const body = await readJsonObject(request);

    const year =
      body.year === undefined
        ? new Date().getFullYear()
        : Number(body.year);

    if (!Number.isInteger(year) || year < 2000 || year > 2100) {
      return badRequest("Year must be an integer from 2000 to 2100.");
    }

    const data = await syncIndiaHolidayCalendar(
      user.workspaceId,
      year,
    );

    revalidatePath("/setup");
    revalidatePath("/roster");
    revalidatePath("/");

    return apiJson({ data });
  });
}
