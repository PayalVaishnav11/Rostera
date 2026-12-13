
import { AppRole } from "@prisma/client";
import { revalidatePath } from "next/cache";
import {
  apiJson,
  badRequest,
  forbidden,
  isRole,
  parseDate,
  readJsonObject,
  requiredString,
  withApiUser,
} from "@/lib/api/http";
import { prisma } from "@/lib/db/prisma";

export function GET(request: Request) {
  return withApiUser(request, async (user) => {
    const url = new URL(request.url);
    const year = url.searchParams.get("year");

    if (year && !/^\d{4}$/.test(year)) {
      return badRequest("Year must be a valid four-digit year.");
    }

    const where = {
      workspaceId: user.workspaceId,
      ...(year
        ? {
          date: {
            gte: `${year}-01-01`,
            lte: `${year}-12-31`,
          },
        }
        : {}),
    };

    const holidays = await prisma.publicHoliday.findMany({
      where,
      orderBy: { date: "asc" },
    });

    return apiJson({ data: holidays });
  });
}

export function POST(request: Request) {
  return withApiUser(request, async (user) => {
    if (!isRole(user.role, AppRole.ADMIN)) {
      return forbidden();
    }

    const body = await readJsonObject(request);

    const date = requiredString(body, "date");
    parseDate(date, "date");

    const name = requiredString(body, "name");

    const data = await prisma.publicHoliday.upsert({
      where: {
        workspaceId_date: {
          workspaceId: user.workspaceId,
          date,
        },
      },
      create: {
        workspaceId: user.workspaceId,
        date,
        name,
      },
      update: {
        name,
      },
    });

    revalidatePath("/setup");
    revalidatePath("/roster");

    return apiJson({ data }, 201);
  });
}
