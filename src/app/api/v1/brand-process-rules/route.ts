
import { AppRole, CalendarType, Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";

import {
  apiJson,
  badRequest,
  forbidden,
  isRole,
  readJsonObject,
  requiredString,
  withApiUser,
} from "@/lib/api/http";

import { prisma } from "@/lib/db/prisma";
import { saveBrandProcess } from "@/lib/services/brand-service";

function isValidCalendarType(
  value: unknown,
): value is CalendarType {
  return (
    typeof value === "string" &&
    Object.values(CalendarType).some(
      (calendar) => calendar === value,
    )
  );
}

// GET BRAND-PROCESS RULES
export function GET(request: Request) {
  return withApiUser(request, async (user) => {
    if (!isRole(user.role, AppRole.ADMIN)) {
      return forbidden();
    }

    const brandProcesses = await prisma.brandProcess.findMany({
      where: {
        workspaceId: user.workspaceId,
      },
      select: {
        id: true,
        brandId: true,
        processId: true,
        calendarType: true,
        minStaff: true,
        criticality: true,
        isActive: true,

        brand: {
          select: {
            id: true,
            name: true,
          },
        },

        process: {
          select: {
            id: true,
            name: true,
            code: true,
          },
        },
      },
      orderBy: [
        {
          brand: {
            name: "asc",
          },
        },
        {
          process: {
            name: "asc",
          },
        },
      ],
    });

    return apiJson({
      data: brandProcesses,
    });
  });
}

// CREATE OR UPDATE BRAND-PROCESS RULE
export function POST(request: Request) {
  return withApiUser(request, async (user) => {
    if (!isRole(user.role, AppRole.ADMIN)) {
      return forbidden();
    }

    const body = await readJsonObject(request);

    const brandId = requiredString(body, "brandId", 100);
    const processId = requiredString(body, "processId", 100);

    // Default calendar policy.
    const calendarType =
      body.calendarType === undefined
        ? CalendarType.SUNDAY_AND_HOLIDAYS_OFF
        : body.calendarType;

    if (!isValidCalendarType(calendarType)) {
      return badRequest("Invalid calendar type.");
    }

    // Validate minimum staffing requirement.
    const minStaff =
      body.minStaff === undefined
        ? 1
        : body.minStaff;

    if (
      typeof minStaff !== "number" ||
      !Number.isInteger(minStaff) ||
      minStaff < 1 ||
      minStaff > 1000
    ) {
      return badRequest(
        "Minimum staff must be an integer between 1 and 1000.",
      );
    }

    const data = await saveBrandProcess({
      workspaceId: user.workspaceId,
      brandId,
      processId,
      calendarType,
      minStaff,
    });

    revalidatePath("/setup");
    revalidatePath("/roster");
    revalidatePath("/");

    return apiJson({
      data,
    });
  });
}
