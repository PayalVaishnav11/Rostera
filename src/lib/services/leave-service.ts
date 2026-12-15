import {
  AvailabilityKind,
  LeaveRequestStatus,
  Prisma,
} from "@prisma/client";

import { prisma } from "@/lib/db/prisma";
import { revalidateDraftRosterWithClient } from "./roster";

export class LeaveRequestConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "LeaveRequestConflictError";
  }
}

export class LeaveRequestEmployeeError extends Error {
  constructor() {
    super("Employee not found in this workspace.");
    this.name = "LeaveRequestEmployeeError";
  }
}

export class LeaveRequestNotFoundError extends Error {
  constructor() {
    super("Leave request not found.");
    this.name = "LeaveRequestNotFoundError";
  }
}

type CreateLeaveRequestInput = {
  workspaceId: string;
  employeeId: string;
  requesterId: string;
  startDate: string;
  endDate: string;
  kind: AvailabilityKind;
  reason?: string | null;
};

type ReviewLeaveRequestInput = {
  workspaceId: string;
  requestId: string;
  reviewerId: string;
  decision: "APPROVED" | "REJECTED";
  decisionNote?: string | null;
};


type SaveAvailabilityInput = {
  workspaceId: string;
  employeeId: string;
  startDate: string;
  endDate: string;
  kind: AvailabilityKind;
  note?: string | null;
};


type GetLeaveRequestsInput = {
  workspaceId: string;
  employeeIds: string[];
  year: number;
  month: number;
};

function isValidDateOnly(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;

  const date = new Date(`${value}T00:00:00.000Z`);

  return (
    !Number.isNaN(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
}

function getDateRange(startDate: string, endDate: string): string[] {
  const dates: string[] = [];

  const current = new Date(`${startDate}T00:00:00.000Z`);
  const end = new Date(`${endDate}T00:00:00.000Z`);

  while (current <= end) {
    dates.push(current.toISOString().slice(0, 10));
    current.setUTCDate(current.getUTCDate() + 1);
  }

  return dates;
}

function getAffectedMonths(dates: string[]) {
  return [
    ...new Set(
      dates.map((date) => {
        const [year, month] = date.split("-");
        return `${year}-${Number(month)}`;
      }),
    ),
  ].map((value) => {
    const [year, month] = value.split("-").map(Number);
    return { year, month };
  });
}

/**
 * Retry transactions that fail because of concurrent serializable writes.
 */
async function withSerializableRetry<T>(
  operation: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  const maxAttempts = 3;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await prisma.$transaction(operation, {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      });
    } catch (error) {
      const isSerializationConflict =
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2034";

      if (!isSerializationConflict || attempt === maxAttempts) {
        throw error;
      }
    }
  }

  throw new Error("Transaction could not be completed.");
}


export async function createLeaveRequest(
  input: CreateLeaveRequestInput,
) {
  if (
    !input.workspaceId ||
    !input.employeeId ||
    !input.requesterId
  ) {
    throw new Error(
      "Workspace, employee and requester are required.",
    );
  }

  // Validate dates.
  if (
    !isValidDateOnly(input.startDate) ||
    !isValidDateOnly(input.endDate) ||
    input.endDate < input.startDate
  ) {
    throw new Error("Choose a valid leave date range.");
  }

  // Enforce the 90-calendar-day limit, including both endpoints.
  const start = new Date(`${input.startDate}T00:00:00.000Z`);
  const end = new Date(`${input.endDate}T00:00:00.000Z`);

  const duration =
    Math.floor(
      (end.getTime() - start.getTime()) / 86_400_000,
    ) + 1;

  if (duration > 90) {
    throw new Error(
      "A single leave request cannot exceed 90 days.",
    );
  }

  // Only leave and comp-off requests are supported.
  if (
    input.kind !== AvailabilityKind.LEAVE &&
    input.kind !== AvailabilityKind.COMP_OFF
  ) {
    throw new Error(
      "Only leave and comp-off requests are supported.",
    );
  }

  const reason = input.reason?.trim() || null;

  if (reason && reason.length > 1000) {
    throw new Error("Leave reason cannot exceed 1000 characters.");
  }

  return withSerializableRetry(async (tx) => {
    // 1. Verify employee belongs to this workspace.
    const employee = await tx.employee.findFirst({
      where: {
        id: input.employeeId,
        workspaceId: input.workspaceId,
      },
      select: {
        id: true,
      },
    });

    if (!employee) {
      throw new LeaveRequestEmployeeError();
    }

    // 2. Verify requester has an active membership
    //    in this workspace and is linked to this employee.
    const membership = await tx.workspaceMembership.findFirst({
      where: {
        id: input.requesterId,
        workspaceId: input.workspaceId,
        employeeId: input.employeeId,
        isActive: true,
      },
      select: {
        id: true,
      },
    });

    if (!membership) {
      throw new Error(
        "You are not authorized to submit a leave request for this employee.",
      );
    }

    // 3. Prevent overlapping pending or approved requests.
    const overlapping = await tx.leaveRequest.findFirst({
      where: {
        workspaceId: input.workspaceId,
        employeeId: input.employeeId,
        status: {
          in: [
            LeaveRequestStatus.PENDING,
            LeaveRequestStatus.APPROVED,
          ],
        },
        startDate: {
          lte: input.endDate,
        },
        endDate: {
          gte: input.startDate,
        },
      },
      select: {
        id: true,
      },
    });

    if (overlapping) {
      throw new LeaveRequestConflictError(
        "This date range overlaps an existing pending or approved request.",
      );
    }

    // 4. Create the leave request.
    return tx.leaveRequest.create({
      data: {
        workspaceId: input.workspaceId,
        employeeId: input.employeeId,
        requesterId: membership.id,
        startDate: input.startDate,
        endDate: input.endDate,
        kind: input.kind,
        reason,
      },
    });
  });
}



export async function reviewLeaveRequest(
  input: ReviewLeaveRequestInput,
) {
  if (!input.workspaceId || !input.requestId || !input.reviewerId) {
    throw new Error("Workspace, request and reviewer are required.");
  }

  if (
    input.decision !== "APPROVED" &&
    input.decision !== "REJECTED"
  ) {
    throw new Error("Invalid leave decision.");
  }

  const decisionNote = input.decisionNote?.trim() || null;

  if (decisionNote && decisionNote.length > 1000) {
    throw new Error("Decision note cannot exceed 1000 characters.");
  }

  return withSerializableRetry(async (tx) => {
    const request = await tx.leaveRequest.findFirst({
      where: {
        id: input.requestId,
        workspaceId: input.workspaceId,
      },
    });

    if (!request) {
      throw new LeaveRequestNotFoundError();
    }

    if (request.requesterId === input.reviewerId) {
      throw new LeaveRequestConflictError(
        "You cannot review your own leave request.",
      );
    }

    if (request.status !== LeaveRequestStatus.PENDING) {
      throw new LeaveRequestConflictError(
        "This request has already been reviewed.",
      );
    }

    const dates =
      input.decision === "APPROVED"
        ? getDateRange(request.startDate, request.endDate)
        : [];

    if (input.decision === "APPROVED") {
      const existingAvailability = await tx.availability.findFirst({
        where: {
          workspaceId: input.workspaceId,
          employeeId: request.employeeId,
          date: {
            gte: request.startDate,
            lte: request.endDate,
          },
        },
        select: { id: true },
      });

      if (existingAvailability) {
        throw new LeaveRequestConflictError(
          "Availability already exists within this leave period. Review it before approving.",
        );
      }
    }

    const updated = await tx.leaveRequest.updateMany({
      where: {
        id: request.id,
        workspaceId: input.workspaceId,
        status: LeaveRequestStatus.PENDING,
      },
      data: {
        status:
          input.decision === "APPROVED"
            ? LeaveRequestStatus.APPROVED
            : LeaveRequestStatus.REJECTED,
        reviewerId: input.reviewerId,
        decisionNote,
        decidedAt: new Date(),
      },
    });

    if (updated.count !== 1) {
      throw new LeaveRequestConflictError(
        "This request was already reviewed.",
      );
    }

    if (input.decision === "APPROVED") {
      await tx.availability.createMany({
        data: dates.map((date) => ({
          workspaceId: input.workspaceId,
          employeeId: request.employeeId,
          date,
          kind: request.kind,
          note: request.reason,
        })),
      });

      for (const period of getAffectedMonths(dates)) {
        await revalidateDraftRosterWithClient(
          tx,
          input.workspaceId,
          period.year,
          period.month,
        );
      }
    }

    return {
      requestId: request.id,
      decision: input.decision,
      affectedMonths: getAffectedMonths(dates),
    };
  });
}




export async function saveAvailability(
  input: SaveAvailabilityInput,
) {
  if (!input.workspaceId || !input.employeeId) {
    throw new Error("Workspace and employee are required.");
  }

  if (
    !isValidDateOnly(input.startDate) ||
    !isValidDateOnly(input.endDate) ||
    input.endDate < input.startDate
  ) {
    throw new Error("Choose a valid availability date range.");
  }

  if (!Object.values(AvailabilityKind).includes(input.kind)) {
    throw new Error("Invalid availability type.");
  }

  const start = new Date(`${input.startDate}T00:00:00.000Z`);
  const end = new Date(`${input.endDate}T00:00:00.000Z`);

  const duration =
    Math.floor(
      (end.getTime() - start.getTime()) / 86_400_000,
    ) + 1;

  if (duration > 90) {
    throw new Error(
      "An availability range cannot exceed 90 calendar days.",
    );
  }

  const dates = getDateRange(input.startDate, input.endDate);
  const note = input.note?.trim() || null;

  if (note && note.length > 1000) {
    throw new Error("Availability note cannot exceed 1000 characters.");
  }

  return withSerializableRetry(async (tx) => {
    // 1. Confirm that the employee belongs to this workspace.
    const employee = await tx.employee.findFirst({
      where: {
        id: input.employeeId,
        workspaceId: input.workspaceId,
      },
      select: {
        id: true,
      },
    });

    if (!employee) {
      throw new LeaveRequestEmployeeError();
    }

    // 2. Do not overwrite any approved leave that overlaps this range.
    const approvedLeave = await tx.leaveRequest.findFirst({
      where: {
        workspaceId: input.workspaceId,
        employeeId: input.employeeId,
        status: LeaveRequestStatus.APPROVED,
        startDate: {
          lte: input.endDate,
        },
        endDate: {
          gte: input.startDate,
        },
      },
      select: {
        id: true,
        startDate: true,
        endDate: true,
      },
    });

    if (approvedLeave) {
      throw new LeaveRequestConflictError(
        `This range overlaps an approved leave request (${approvedLeave.startDate} to ${approvedLeave.endDate}). Manage that leave through the leave-request workflow.`,
      );
    }

    // 3. Fetch existing daily availability records in this range.
    const existingRecords = await tx.availability.findMany({
      where: {
        workspaceId: input.workspaceId,
        employeeId: input.employeeId,
        date: {
          in: dates,
        },
      },
      select: {
        id: true,
        date: true,
        leaveRequestId: true,
      },
    });

    // Protect availability records linked to a leave request,
    // even if the related request has since changed status.
    const linkedLeaveRecord = existingRecords.find(
      (record) => record.leaveRequestId !== null,
    );

    if (linkedLeaveRecord) {
      throw new LeaveRequestConflictError(
        `The date ${linkedLeaveRecord.date} is linked to a leave request and cannot be overwritten manually.`,
      );
    }

    const existingDates = new Set(
      existingRecords.map((record) => record.date),
    );

    const datesToCreate = dates.filter(
      (date) => !existingDates.has(date),
    );

    // 4. Update existing manual records in one query.
    const datesToUpdate = [...existingDates];

    let updatedCount = 0;

    if (datesToUpdate.length > 0) {
      const updated = await tx.availability.updateMany({
        where: {
          workspaceId: input.workspaceId,
          employeeId: input.employeeId,
          date: {
            in: datesToUpdate,
          },
          leaveRequestId: null,
        },
        data: {
          kind: input.kind,
          note,
        },
      });

      updatedCount = updated.count;

      if (updatedCount !== datesToUpdate.length) {
        throw new LeaveRequestConflictError(
          "Some availability records changed while this range was being saved. Please retry.",
        );
      }
    }

    // 5. Create only the missing daily records.
    let createdCount = 0;

    if (datesToCreate.length > 0) {
      const created = await tx.availability.createMany({
        data: datesToCreate.map((date) => ({
          workspaceId: input.workspaceId,
          employeeId: input.employeeId,
          date,
          kind: input.kind,
          note,
        })),
      });

      createdCount = created.count;

      if (createdCount !== datesToCreate.length) {
        throw new LeaveRequestConflictError(
          "Not all availability dates could be saved. Please retry.",
        );
      }
    }

    // 6. Revalidate each affected draft roster month in this transaction.
    const affectedMonths = getAffectedMonths(dates);

    for (const period of affectedMonths) {
      await revalidateDraftRosterWithClient(
        tx,
        input.workspaceId,
        period.year,
        period.month,
      );
    }

    return {
      employeeId: input.employeeId,
      startDate: input.startDate,
      endDate: input.endDate,
      kind: input.kind,
      createdCount,
      updatedCount,
      totalDays: dates.length,
      affectedMonths,
    };
  });
}



export async function getLeaveRequestForReview(
  workspaceId: string,
  requestId: string,
) {
  return prisma.leaveRequest.findFirst({
    where: {
      id: requestId,
      workspaceId,
    },
    include: {
      employee: {
        select: {
          id: true,
          podId: true,
        },
      },
    },
  });
}


export async function getLeaveRequestsForEmployees(
  input: GetLeaveRequestsInput,
) {
  const { workspaceId, employeeIds, year, month } = input;

  if (!workspaceId) {
    throw new Error("Workspace is required.");
  }

  if (
    !Number.isInteger(year) ||
    year < 2020 ||
    year > 2100 ||
    !Number.isInteger(month) ||
    month < 1 ||
    month > 12
  ) {
    throw new Error("Invalid leave request period.");
  }

  // No employees in the user's authorized scope.
  if (employeeIds.length === 0) {
    return [];
  }

  const monthStart = `${year}-${String(month).padStart(2, "0")}-01`;

  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();

  const monthEnd =
    `${year}-${String(month).padStart(2, "0")}-${String(lastDay).padStart(2, "0")}`;

  return prisma.leaveRequest.findMany({
    where: {
      workspaceId,
      employeeId: {
        in: employeeIds,
      },
      // Include requests that overlap the selected month,
      // including requests that started in an earlier month.
      startDate: {
        lte: monthEnd,
      },
      endDate: {
        gte: monthStart,
      },
    },
    select: {
      id: true,
      startDate: true,
      endDate: true,
      kind: true,
      status: true,
      reason: true,
      decisionNote: true,
      employee: {
        select: {
          name: true,
        },
      },
    },
    orderBy: [
      { status: "asc" },
      { startDate: "asc" },
    ],
  });
}



export async function deleteAvailability(
  input: {
    workspaceId: string;
    employeeId: string;
    date: string;
  },
) {
  if (!input.workspaceId || !input.employeeId) {
    throw new Error("Workspace and employee are required.");
  }

  if (!isValidDateOnly(input.date)) {
    throw new Error("Invalid availability date.");
  }

  return withSerializableRetry(async (tx) => {
    const employee = await tx.employee.findFirst({
      where: {
        id: input.employeeId,
        workspaceId: input.workspaceId,
      },
      select: { id: true },
    });

    if (!employee) {
      throw new LeaveRequestEmployeeError();
    }

    const approvedLeave = await tx.leaveRequest.findFirst({
      where: {
        workspaceId: input.workspaceId,
        employeeId: input.employeeId,
        status: LeaveRequestStatus.APPROVED,
        startDate: { lte: input.date },
        endDate: { gte: input.date },
      },
      select: { id: true },
    });

    if (approvedLeave) {
      throw new LeaveRequestConflictError(
        "Availability for an approved leave date cannot be deleted.",
      );
    }

    const deleted = await tx.availability.deleteMany({
      where: {
        workspaceId: input.workspaceId,
        employeeId: input.employeeId,
        date: input.date,
      },
    });

    if (deleted.count === 0) {
      return { deleted: false };
    }

    return { deleted: true };
  });
}
