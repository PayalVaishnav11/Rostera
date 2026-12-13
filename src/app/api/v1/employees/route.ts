
import {
  AppRole,
  Prisma,
  Weekday,
  WeeklyOffPolicy,
} from "@prisma/client";

import {
  apiJson,
  badRequest,
  forbidden,
  isRole,
  notFound,
  readJsonObject,
  requiredString,
  withApiUser,
} from "@/lib/api/http";

import { prisma } from "@/lib/db/prisma";
import { createEmployee } from "@/lib/services/employee-service";

// --------------------------------------------------
// HELPERS
// --------------------------------------------------

function isWeekday(value: string): value is Weekday {
  return Object.values(Weekday).some((day) => day === value);
}

function isWeeklyOffPolicy(
  value: string,
): value is WeeklyOffPolicy {
  return Object.values(WeeklyOffPolicy).some(
    (policy) => policy === value,
  );
}

// --------------------------------------------------
// GET: FETCH EMPLOYEES
// --------------------------------------------------

export function GET(request: Request) {
  return withApiUser(request, async (user) => {
    const where: Prisma.EmployeeWhereInput = {
      workspaceId: user.workspaceId,
      isActive: true,
    };

    if (user.role === AppRole.POD_LEAD) {
      const ledPodIds =
        user.employee?.ledPods.map((pod) => pod.id) ?? [];

      if (ledPodIds.length === 0) {
        return apiJson({ data: [] });
      }

      where.podId = { in: ledPodIds };
    } else if (user.role === AppRole.EMPLOYEE) {
      if (!user.employeeId) {
        return apiJson({ data: [] });
      }

      where.id = user.employeeId;
    } else if (!isRole(user.role, AppRole.ADMIN)) {
      return forbidden();
    }

    const employees = await prisma.employee.findMany({
      where,
      select: {
        id: true,
        name: true,
        designation: {
          select: {
            id: true,
            name: true,
          },
        },
        podId: true,
        pod: {
          select: {
            id: true,
            name: true,
          },
        },
        weeklyOffDays: true,
        weeklyOffPolicy: true,
        _count: {
          select: {
            assignments: true,
          },
        },
      },
      orderBy: {
        name: "asc",
      },
    });

    return apiJson({
      data: employees.map((employee) => ({
        id: employee.id,
        name: employee.name,
        designation: employee.designation,
        // Retained temporarily for existing API consumers.
        role: employee.designation.name,
        podId: employee.podId,
        pod: employee.pod?.name ?? null,
        weeklyOffDays: employee.weeklyOffDays,
        weeklyOffPolicy: employee.weeklyOffPolicy,
        assignmentCount: employee._count.assignments,
      })),
    });
  });
}

// --------------------------------------------------
// POST: CREATE EMPLOYEE
// --------------------------------------------------

export function POST(request: Request) {
  return withApiUser(request, async (user) => {
    if (!isRole(user.role, AppRole.ADMIN)) {
      return forbidden();
    }

    const body = await readJsonObject(request);

    // Basic employee details.
    const name = requiredString(body, "name", 120);
    const email = requiredString(body, "email", 254);
    const designationId = requiredString(body, "designationId");

    // Validate workspace role.
    const roleValue =
      body.role === undefined ? AppRole.EMPLOYEE : body.role;

    if (
      roleValue !== AppRole.EMPLOYEE &&
      roleValue !== AppRole.POD_LEAD
    ) {
      return badRequest("Please select a valid employee role.");
    }

    const role: AppRole = roleValue;

    // Validate Home Pod.
    const rawPodId = body.podId;

    if (
      rawPodId !== undefined &&
      rawPodId !== null &&
      typeof rawPodId !== "string"
    ) {
      return badRequest("podId must be a string or null.");
    }

    if (
      typeof rawPodId === "string" &&
      rawPodId.trim().length > 128
    ) {
      return badRequest("podId is too long.");
    }

    const podId =
      typeof rawPodId === "string"
        ? rawPodId.trim() || null
        : null;

    // Validate Leadership Pods.
    const rawLedPodIds = body.ledPodIds ?? [];

    if (
      !Array.isArray(rawLedPodIds) ||
      !rawLedPodIds.every(
        (id): id is string => typeof id === "string",
      )
    ) {
      return badRequest("ledPodIds must be an array of strings.");
    }

    const ledPodIds = rawLedPodIds.map((id) => id.trim());

    if (ledPodIds.some((id) => !id || id.length > 128)) {
      return badRequest("Invalid leadership Pod ID.");
    }

    if (new Set(ledPodIds).size !== ledPodIds.length) {
      return badRequest("Duplicate leadership Pod selections are not allowed.");
    }

    // Validate weekly-off days.
    const rawWeeklyOffDays = body.weeklyOffDays;

    if (!Array.isArray(rawWeeklyOffDays)) {
      return badRequest("weeklyOffDays must be an array.");
    }

    const weeklyOffDays: Weekday[] = [];

    for (const value of rawWeeklyOffDays) {
      if (typeof value !== "string" || !isWeekday(value)) {
        return badRequest("One or more weekly off days are invalid.");
      }

      weeklyOffDays.push(value);
    }

    if (weeklyOffDays.length < 1 || weeklyOffDays.length > 6) {
      return badRequest("Select between 1 and 6 weekly off days.");
    }

    if (new Set(weeklyOffDays).size !== weeklyOffDays.length) {
      return badRequest("Duplicate weekly off days are not allowed.");
    }

    // Validate weekly-off policy.
    const policyValue =
      body.weeklyOffPolicy === undefined
        ? WeeklyOffPolicy.MANDATORY
        : body.weeklyOffPolicy;

    if (
      typeof policyValue !== "string" ||
      !isWeeklyOffPolicy(policyValue)
    ) {
      return badRequest("Please select a valid weekly off policy.");
    }

    const weeklyOffPolicy = policyValue;

    // Verify designation belongs to this workspace and is active.
    const designation = await prisma.designation.findFirst({
      where: {
        id: designationId,
        workspaceId: user.workspaceId,
        isActive: true,
      },
      select: {
        id: true,
      },
    });

    if (!designation) {
      return notFound(
        "Designation not found or is inactive in this workspace.",
      );
    }

    // The service independently verifies Pod ownership.
    if (podId) {
      const pod = await prisma.pod.findFirst({
        where: {
          id: podId,
          workspaceId: user.workspaceId,
        },
        select: {
          id: true,
        },
      });

      if (!pod) {
        return notFound("Pod not found in this workspace.");
      }
    }

    // Create employee and pending invitation.
    const employee = await createEmployee({
      workspaceId: user.workspaceId,
      invitedByMembershipId: user.membershipId,

      name,
      email,
      designationId,
      podId,

      weeklyOffDays,
      weeklyOffPolicy,

      role,
      ledPodIds,
    });

    return apiJson({ data: employee }, 201);
  });
}
