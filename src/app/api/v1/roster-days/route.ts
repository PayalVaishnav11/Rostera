
import { AppRole, DayStatus } from "@prisma/client";
import { revalidatePath } from "next/cache";

import { canAccessEmployee } from "@/lib/auth/access";

import {
  apiJson,
  badRequest,
  forbidden,
  isRole,
  notFound,
  parseDate,
  readJsonObject,
  requiredString,
  withApiUser,
} from "@/lib/api/http";

import { prisma } from "@/lib/db/prisma";

import { setEmployeeDayStatus } from "@/lib/services/roster"

// --------------------------------------------------
// PATCH: UPDATE EMPLOYEE DAY STATUS
// --------------------------------------------------

export function PATCH(request: Request) {
  return withApiUser(request, async (user) => {
    if (!isRole(user.role, AppRole.ADMIN, AppRole.POD_LEAD)) {
      return forbidden();
    }

    const body = await readJsonObject(request);

    const employeeId = requiredString(
      body,
      "employeeId",
      128,
    );

    const date = requiredString(body, "date", 10);

    parseDate(date, "date");

    if (
      typeof body.status !== "string" ||
      !Object.values(DayStatus).includes(
        body.status as DayStatus,
      )
    ) {
      return badRequest("Invalid day status.");
    }

    const status = body.status as DayStatus;

    // Verify employee belongs to the authenticated workspace.
    const employee = await prisma.employee.findFirst({
      where: {
        id: employeeId,
        workspaceId: user.workspaceId,
      },
      select: {
        id: true,
        podId: true,
      },
    });

    if (!employee) {
      return notFound("Employee not found.");
    }

    // Enforce Admin / Pod Lead access scope.
    if (!canAccessEmployee(user, employee)) {
      return forbidden(
        "Employee is outside your access scope.",
      );
    }

    const [year, month] = date.split("-").map(Number);

    const data = await setEmployeeDayStatus(
      user.workspaceId,
      year,
      month,
      employee.id,
      date,
      status,
    );

    revalidatePath("/");
    revalidatePath("/roster");

    return apiJson({ data });
  });
}
