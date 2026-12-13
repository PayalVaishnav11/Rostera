
import { prisma } from "@/lib/db/prisma";
import { AppRole, InvitationStatus , Weekday, WeeklyOffPolicy } from "@prisma/client";

import { calculateMaxConsecutiveWorkDays } from "@/lib/utils/dates";

type CreateEmployeeInput = {
  workspaceId: string;
  invitedByMembershipId: string;

  name: string;
  email: string;
  designationId: string;
  podId?: string | null;

  weeklyOffDays: Weekday[];
  weeklyOffPolicy: WeeklyOffPolicy;

  role: AppRole;
  ledPodIds?: string[];
};

type UpdateEmployeeInput = {
  workspaceId: string;
  employeeId: string;
  name: string;
  designationId: string;
  podId?: string | null;
  weeklyOffDays: Weekday[];
  weeklyOffPolicy: WeeklyOffPolicy;
  role: AppRole;
  ledPodIds?: string[];
};


function validateWorkspaceId(workspaceId: string) {
  if (!workspaceId?.trim()) {
    throw new Error("Workspace is required.");
  }
}

function normalizeRequiredString(value: unknown, field: string): string {
  if (typeof value !== "string" || !value.trim()) {
    throw new Error(`${field} is required.`);
  }

  return value.trim();
}

function normalizeEmail(email: unknown): string {
  if (typeof email !== "string") {
    throw new Error("Please enter a valid work email address.");
  }

  return email.trim().toLowerCase();
}

function normalizeIds(ids: string[] = []): string[] {
  if (!Array.isArray(ids)) {
    throw new Error("Invalid leadership Pod selection.");
  }

  const normalized = ids.map((id) => {
    if (typeof id !== "string" || !id.trim()) {
      throw new Error("Invalid leadership Pod ID.");
    }

    return id.trim();
  });

  if (new Set(normalized).size !== normalized.length) {
    throw new Error("Duplicate leadership Pods are not allowed.");
  }

  return normalized;
}

function validateWeeklyOffs(
  weeklyOffDays: Weekday[],
  weeklyOffPolicy: WeeklyOffPolicy,
) {
  const validWeekdays = Object.values(Weekday);

  if (!Array.isArray(weeklyOffDays)) {
    throw new Error("Please select your weekly off days.");
  }

  if (weeklyOffDays.length < 1 || weeklyOffDays.length > 6) {
    throw new Error("Select between 1 and 6 weekly off days.");
  }

  if (new Set(weeklyOffDays).size !== weeklyOffDays.length) {
    throw new Error("Duplicate weekly off days are not allowed.");
  }

  if (!weeklyOffDays.every((day) => validWeekdays.includes(day))) {
    throw new Error("One or more selected weekdays are invalid.");
  }

  if (!Object.values(WeeklyOffPolicy).includes(weeklyOffPolicy)) {
    throw new Error("Please select a valid weekly off policy.");
  }
}

export async function createEmployee(input: CreateEmployeeInput) {
  const workspaceId = normalizeRequiredString(input.workspaceId,"Workspace",);
  const name = normalizeRequiredString(input.name,"Employee name",).replace(/\s+/g, " ");
  const email = normalizeEmail(input.email);

  const designationId = normalizeRequiredString(
    input.designationId,
    "Designation",
  );

  const podId = input.podId
    ? normalizeRequiredString(input.podId, "Home Pod")
    : null;

  const invitedByMembershipId = normalizeRequiredString(
    input.invitedByMembershipId,
    "Inviting administrator",
  );

  const weeklyOffDays = input.weeklyOffDays;
  const weeklyOffPolicy = input.weeklyOffPolicy;


  const role = input.role;
  const ledPodIds = normalizeIds(input.ledPodIds ?? []);

  validateWorkspaceId(workspaceId);

  if (!input.invitedByMembershipId?.trim()) {
    throw new Error("Inviting administrator is required.");
  }


  if (!name || name.length > 120) {
    throw new Error("Employee name must contain 1–120 characters.");
  }

  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
     throw new Error("Please enter a valid work email address.");
  }


  if (!designationId) {
    throw new Error("Please select an employee designation.");
  }

  if (
    role !== AppRole.EMPLOYEE &&
    role !== AppRole.POD_LEAD
  ) {
    throw new Error("Only Employee or Pod Lead roles can be assigned here.");
  }

  if (role === AppRole.EMPLOYEE && ledPodIds.length > 0) {
    throw new Error("Only Pod Leads can be assigned leadership Pods.");
  }

  if (role === AppRole.POD_LEAD && ledPodIds.length === 0) {
    throw new Error("Select at least one Pod for the Pod Lead.");
  }

  validateWeeklyOffs(weeklyOffDays, weeklyOffPolicy);

  const maxConsecutiveWorkDays =
  calculateMaxConsecutiveWorkDays(weeklyOffDays);

  if (maxConsecutiveWorkDays === null) {
    throw new Error("At least one weekly off day is required.");
  }

  return prisma.$transaction(async (tx) => {
     // Verify the inviter is an active Admin in this workspace.
    const inviter = await tx.workspaceMembership.findFirst({
      where: {
        id: invitedByMembershipId,
        workspaceId,
        role: AppRole.ADMIN,
        isActive: true,
        user: {
          isActive: true,
        },
        workspace: {
          status: "ACTIVE",
        },
      },
      select: {
        id: true,
      },
    });

    if (!inviter) {
      throw new Error("An active workspace administrator is required.");
    }

    // Verify designation belongs to this workspace and is active.
    const designation = await tx.designation.findFirst({
      where: {
        id: designationId,
        workspaceId,
        isActive: true,
      },
      select: {
        id: true,
      },
    });

    if (!designation) {
      throw new Error(
        "Selected designation does not exist or is inactive.",
      );
    }

    // Verify selected Pod belongs to this workspace.
    if (podId) {
      const pod = await tx.pod.findFirst({
        where: {
          id: podId,
          workspaceId,
        },
        select: {
          id: true,
        },
      });

      if (!pod) {
        throw new Error(
          "Selected Home Pod does not exist in this workspace.",
        );
      }
    }

    // Verify all leadership Pods belong to this workspace.
    if (ledPodIds.length > 0) {
      const selectedPods = await tx.pod.findMany({
        where: {
          id: {
            in: ledPodIds,
          },
          workspaceId,
        },
        select: {
          id: true,
          leadId: true,
        },
      });

      if (selectedPods.length !== ledPodIds.length) {
        throw new Error(
          "One or more selected leadership Pods do not belong to this workspace.",
        );
      }

      if (selectedPods.some((pod) => pod.leadId !== null)) {
        throw new Error(
          "One or more selected Pods already have a Pod Lead. Reassign them before continuing.",
        );
      }
    }

    const existingEmployee = await tx.employee.findFirst({
      where: {
        workspaceId,
        email,
      },
      select: {
        id: true,
      },
    });

    if (existingEmployee) {
      throw new Error(
        "An employee with this email already exists in this workspace.",
      );
    }

    // Prevent duplicate active invitations for the same email.
    const existingInvitation = await tx.workspaceInvitation.findFirst({
      where: {
        workspaceId,
        email,
        status: {
          in: [InvitationStatus.PENDING, InvitationStatus.SENT],
        },
        expiresAt: {
          gt: new Date(),
        },
      },
      select: {
        id: true,
      },
    });

    if (existingInvitation) {
      throw new Error(
        "An active invitation already exists for this email in this workspace.",
      );
    }

    // 1. Create employee with schedule preferences.
    const createdEmployee = await tx.employee.create({
      data: {
        workspaceId,
        name,
        email,
        designationId,
        podId,
        weeklyOffDays,
        weeklyOffPolicy,
      },
      select: {
        id: true,
      },
    });

    // 2. Assign all selected leadership Pods to this employee.
    if (ledPodIds.length > 0) {
      const result = await tx.pod.updateMany({
        where: {
          workspaceId,
          id: {
            in: ledPodIds,
          },
          leadId: null,
        },
        data: {
          leadId: createdEmployee.id,
        },
      });

      if (result.count !== ledPodIds.length) {
        throw new Error(
          "Some Pods could not be assigned. Please refresh and try again.",
        );
      }
    }

    // 3. Fetch employee with updated relations.
    const employee = await tx.employee.findFirst({
      where: {
        id: createdEmployee.id,
        workspaceId,
      },
      include: {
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
        ledPods: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    if (!employee) {
      throw new Error("Employee could not be retrieved after creation.");
    }

    // 4. Create pending invitation.
    // Clerk invitation sending will be implemented in Stage 4.
    const invitation = await tx.workspaceInvitation.create({
      data: {
        workspaceId,
        employeeId: employee.id,
        email,
        role,
        status: InvitationStatus.PENDING,
        invitedById: inviter.id,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
    });

    // 5. Return employee with all relations and invitation.
    return {
      employee,
      invitation,
      maxConsecutiveWorkDays,
    };
  });
}


export async function updateEmployee(input: UpdateEmployeeInput) {
  const workspaceId = normalizeRequiredString(
    input.workspaceId,
    "Workspace",
  );

  const employeeId = normalizeRequiredString(
    input.employeeId,
    "Employee",
  );

  const name = normalizeRequiredString(
    input.name,
    "Employee name",
  ).replace(/\s+/g, " ");

  const designationId = normalizeRequiredString(
    input.designationId,
    "Designation",
  );

  const podId = input.podId
    ? normalizeRequiredString(input.podId, "Home Pod")
    : null;

  const ledPodIds = normalizeIds(input.ledPodIds ?? []);
  const { weeklyOffDays, weeklyOffPolicy, role } = input;

  validateWorkspaceId(workspaceId);

  if (name.length > 120) {
    throw new Error("Employee name must contain 1–120 characters.");
  }

  if (
    role !== AppRole.EMPLOYEE &&
    role !== AppRole.POD_LEAD
  ) {
    throw new Error("Please select a valid workspace role.");
  }

  if (role === AppRole.EMPLOYEE && ledPodIds.length > 0) {
    throw new Error("Employees cannot be assigned leadership Pods.");
  }

  if (role === AppRole.POD_LEAD && ledPodIds.length === 0) {
    throw new Error("Select at least one Pod for the Pod Lead.");
  }

  validateWeeklyOffs(weeklyOffDays, weeklyOffPolicy);

  const maxConsecutiveWorkDays =
    calculateMaxConsecutiveWorkDays(weeklyOffDays);

  if (maxConsecutiveWorkDays === null) {
    throw new Error("At least one weekly off day is required.");
  }

  return prisma.$transaction(async (tx) => {
    const existingEmployee = await tx.employee.findFirst({
      where: {
        id: employeeId,
        workspaceId,
        isActive: true,
      },
      select: {
        id: true,
      },
    });

    if (!existingEmployee) {
      throw new Error("Employee not found or inactive.");
    }

    const designation = await tx.designation.findFirst({
      where: {
        id: designationId,
        workspaceId,
        isActive: true,
      },
      select: { id: true },
    });

    if (!designation) {
      throw new Error("Selected designation does not exist or is inactive.");
    }

    if (podId) {
      const homePod = await tx.pod.findFirst({
        where: {
          id: podId,
          workspaceId,
        },
        select: { id: true },
      });

      if (!homePod) {
        throw new Error("Selected Home Pod does not belong to this workspace.");
      }
    }
    
    // Release leadership Pods no longer selected.
    if (ledPodIds.length > 0) {
      await tx.pod.updateMany({
        where: {
          workspaceId,
          leadId: employeeId,
          id: { notIn: ledPodIds },
        },
        data: {
          leadId: null,
        },
      });
    } else {
      await tx.pod.updateMany({
        where: {
          workspaceId,
          leadId: employeeId,
        },
        data: {
          leadId: null,
        },
      });
    }


    // Validate selected leadership Pods.
    if (ledPodIds.length > 0) {
      const selectedPods = await tx.pod.findMany({
        where: {
          workspaceId,
          id: { in: ledPodIds },
        },
        select: {
          id: true,
          leadId: true,
        },
      });

      if (selectedPods.length !== ledPodIds.length) {
        throw new Error(
          "One or more selected leadership Pods do not belong to this workspace.",
        );
      }

      if (
        selectedPods.some(
          (pod) => pod.leadId !== null && pod.leadId !== employeeId,
        )
      ) {
        throw new Error(
          "One or more selected Pods are already assigned to another Pod Lead.",
        );
      }
    }


    // Update employee details.
    await tx.employee.update({
      where: { id: employeeId },
      data: {
        name,
        designationId,
        podId,
        weeklyOffDays,
        weeklyOffPolicy,
      },
    });


    // Update the role on the active membership, if the employee
    // has already accepted their invitation.
    const membership = await tx.workspaceMembership.findFirst({
      where: {
        workspaceId,
        employeeId,
        isActive: true,
      },
      select: { id: true },
    });

    if (membership) {
      await tx.workspaceMembership.update({
        where: { id: membership.id },
        data: { role },
      });
    } else {
      // Otherwise update the outstanding invitation.
      const invitation = await tx.workspaceInvitation.findFirst({
        where: {
          workspaceId,
          employeeId,
          status: {
            in: [InvitationStatus.PENDING, InvitationStatus.SENT],
          },
          expiresAt: {
            gt: new Date(),
          },
        },
        orderBy: { createdAt: "desc" },
        select: { id: true },
      });

      if (!invitation) {
        throw new Error(
          "No active membership or pending invitation was found for this employee.",
        );
      }

      await tx.workspaceInvitation.update({
        where: { id: invitation.id },
        data: { role },
      });
    }

    const employee = await tx.employee.findFirst({
      where: {
        id: employeeId,
        workspaceId,
      },
      include: {
        designation: {
          select: { id: true, name: true },
        },
        pod: {
          select: { id: true, name: true },
        },
        ledPods: {
          select: { id: true, name: true },
        },
      },
    });

    if (!employee) {
      throw new Error("Updated employee could not be retrieved.");
    }

    return {
      employee,
      maxConsecutiveWorkDays,
    };
  });
}


export async function getEmployeeAccessTarget(
  workspaceId: string,
  employeeId: string,
) {
  validateWorkspaceId(workspaceId);

  if (!employeeId?.trim()) {
    return null;
  }

  return prisma.employee.findFirst({
    where: {
      id: employeeId,
      workspaceId: workspaceId.trim(),
    },
    select: {
      id: true,
      podId: true,
    },
  });
}
