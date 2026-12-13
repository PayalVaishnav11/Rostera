
import { AppRole, Prisma } from "@prisma/client";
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
import { createAssignment } from "@/lib/services/assignment-service";

function parseOptionalDate(
  value: unknown,
  fieldName: string,
): string | null {
  if (value === undefined || value === null) {
    return null;
  }

  if (typeof value !== "string") {
    return badRequest(`${fieldName} must be a date string or null.`);
  }

  // Empty strings should not silently become null.
  const normalized = value.trim();

  if (!normalized) {
    return badRequest(`${fieldName} cannot be empty.`);
  }

  const parsed = parseDate(normalized, fieldName);

  return parsed.toISOString().slice(0, 10);
}

export function GET(request: Request) {
  return withApiUser(request, async (user) => {
    const employeeFilter: Prisma.EmployeeWhereInput = {};

    if (user.role === AppRole.POD_LEAD) {
      const ledPodIds =
        user.employee?.ledPods.map((pod) => pod.id) ?? [];

      if (ledPodIds.length === 0) {
        return apiJson({ data: [] });
      }

      employeeFilter.podId = {
        in: ledPodIds,
      };
    } else if (user.role === AppRole.EMPLOYEE) {
      if (!user.employeeId) {
        return apiJson({ data: [] });
      }

      employeeFilter.id = user.employeeId;
    } else if (!isRole(user.role, AppRole.ADMIN)) {
      return forbidden();
    }

    const where: Prisma.AssignmentWhereInput = {
      workspaceId: user.workspaceId,
      employee: employeeFilter,
    };

    const assignments = await prisma.assignment.findMany({
      where,
      select: {
        id: true,
        employeeId: true,
        brandProcessId: true,
        isPrimary: true,
        validFrom: true,
        validTo: true,

        employee: {
          select: {
            id: true,
            name: true,
            designation: {
              select: {
                id: true,
                name: true,
              },
            },
            pod: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        },

        brandProcess: {
          select: {
            id: true,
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
        },
      },

      orderBy: [
        {
          employee: {
            name: "asc",
          },
        },
        {
          validFrom: "asc",
        },
      ],
    });

    return apiJson({
      data: assignments,
    });
  });
}

export function POST(request: Request) {
  return withApiUser(request, async (user) => {
    if (!isRole(user.role, AppRole.ADMIN)) {
      return forbidden();
    }

    const body = await readJsonObject(request);

    const employeeId = requiredString(body, "employeeId");
    const brandProcessId = requiredString(
      body,
      "brandProcessId",
    );

    const isPrimary =
      body.isPrimary === undefined ? true : body.isPrimary;

    if (typeof isPrimary !== "boolean") {
      return badRequest("isPrimary must be a boolean.");
    }

    const validFrom = parseOptionalDate(
      body.validFrom,
      "validFrom",
    );

    const validTo = parseOptionalDate(
      body.validTo,
      "validTo",
    );

    if (validFrom && validTo && validFrom > validTo) {
      return badRequest(
        "validFrom cannot be later than validTo.",
      );
    }

    const assignment = await createAssignment({
      workspaceId: user.workspaceId,
      employeeId,
      brandProcessId,
      isPrimary,
      validFrom,
      validTo,
    });

    revalidatePath("/setup");
    revalidatePath("/roster");
    revalidatePath("/");

    return apiJson(
      {
        data: assignment,
      },
      201,
    );
  });
}
