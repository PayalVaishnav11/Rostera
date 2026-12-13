import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db/prisma";

type CalendarType =
  | "ALWAYS_ON"
  | "HOLIDAYS_OFF"
  | "SUNDAY_AND_HOLIDAYS_OFF";

type CreateBrandInput = {
  workspaceId: string;
  name: string;
};

type CreateProcessInput = {
  workspaceId: string;
  name: string;
  code: string;
};

type SaveBrandProcessInput = {
  workspaceId: string;
  brandId: string;
  processId: string;
  calendarType: CalendarType;
  minStaff: number;
};

function validateWorkspaceId(workspaceId: string) {
  if (!workspaceId?.trim()) {
    throw new Error("Workspace is required.");
  }
}
function normalizeName(value: string) {
  return value.trim().replace(/\s+/g, " ");
}
function isUniqueConstraintError(error: unknown): boolean {
  return (
    error instanceof Prisma.PrismaClientKnownRequestError &&
    error.code === "P2002"
  );
}
// UPDATE BRAND NAME
type UpdateBrandInput = {
  workspaceId: string;
  brandId: string;
  name: string;
};
type UpdateBrandProcessInput = {
  workspaceId: string;
  brandProcessId: string;
  calendarType: CalendarType;
  minStaff: number;
};
type UpdateProcessInput = {
  workspaceId: string;
  processId: string;
  name: string;
  code: string;
};

// CREATE BRAND
export async function createBrand(input: CreateBrandInput) {
  validateWorkspaceId(input.workspaceId);

  const workspaceId = input.workspaceId.trim();
  const name = normalizeName(input.name);

  if (!name || name.length > 120) {
    throw new Error("Brand name must contain 1–120 characters.");
  }

  const existing = await prisma.brand.findFirst({
    where: {
      workspaceId,
      name: {
        equals: name,
        mode: "insensitive",
      },
    },
    select: {
      id: true,
    },
  });

  if (existing) {
    throw new Error("A brand with this name already exists.");
  }


  try {
    return await prisma.brand.create({
      data: {
        workspaceId,
        name,
      },
    });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      throw new Error("A brand with this name already exists.");
    }

    throw error;
  }
}

// CREATE PROCESS
export async function createProcess(input: CreateProcessInput) {
  validateWorkspaceId(input.workspaceId);

  const workspaceId = input.workspaceId.trim();
  const name = normalizeName(input.name);
  const code = input.code.trim().toUpperCase();

  if (!name || name.length > 120) {
    throw new Error("Process name must contain 1–120 characters.");
  }

  if (!/^[A-Z0-9_-]{1,40}$/.test(code)) {
    throw new Error(
      "Process code must be 1–40 characters and contain only letters, numbers, hyphens, or underscores.",
    );
  }

  const [existingName, existingCode] = await Promise.all([
    prisma.process.findFirst({
      where: {
        workspaceId,
        name: { equals: name, mode: "insensitive" },
      },
      select: { id: true },
    }),
    prisma.process.findFirst({
      where: {
        workspaceId,
        code: { equals: code, mode: "insensitive" },
      },
      select: { id: true },
    }),
  ]);

  if (existingName) {
    throw new Error("A process with this name already exists.");
  }

  if (existingCode) {
    throw new Error("A process with this code already exists.");
  }

  try {
    return await prisma.process.create({
      data: {
        workspaceId,
        name,
        code,
      },
    });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      throw new Error(
        "A process with this name or code already exists.",
      );
    }

    throw error;
  }
}

// UPDATE PROCESS NAME AND CODE


export async function updateProcess(input: UpdateProcessInput) {
  validateWorkspaceId(input.workspaceId);

  const workspaceId = input.workspaceId.trim();
  const processId = input.processId.trim();
  const name = normalizeName(input.name);
  const code = input.code.trim().toUpperCase();

  if (!processId) {
    throw new Error("Process is required.");
  }

  if (!name || name.length > 120) {
    throw new Error("Process name must contain 1–120 characters.");
  }

  if (!/^[A-Z0-9_-]{1,40}$/.test(code)) {
    throw new Error(
      "Process code must be 1–40 characters and contain only letters, numbers, hyphens, or underscores.",
    );
  }

  const process = await prisma.process.findFirst({
    where: { id: processId, workspaceId },
    select: { id: true, isActive: true },
  });

  if (!process) {
    throw new Error("Process not found.");
  }

  const [existingName, existingCode] = await Promise.all([
    prisma.process.findFirst({
      where: {
        workspaceId,
        name: { equals: name, mode: "insensitive" },
        NOT: { id: processId },
      },
      select: { id: true },
    }),
    prisma.process.findFirst({
      where: {
        workspaceId,
        code: { equals: code, mode: "insensitive" },
        NOT: { id: processId },
      },
      select: { id: true },
    }),
  ]);

  if (existingName) {
    throw new Error("A process with this name already exists.");
  }

  if (existingCode) {
    throw new Error("A process with this code already exists.");
  }

  try {
    return await prisma.process.update({
      where: {
        id_workspaceId: { id: processId, workspaceId },
      },
      data: { name, code },
    });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      throw new Error(
        "A process with this name or code already exists.",
      );
    }

    throw error;
  }
}

// PERMANENTLY DELETE AN UNUSED PROCESS
export async function deleteUnusedProcess(
  workspaceId: string,
  processId: string,
) {
  validateWorkspaceId(workspaceId);

  if (!processId.trim()) {
    throw new Error("Process is required.");
  }

  return prisma.$transaction(async (tx) => {
    const process = await tx.process.findFirst({
      where: {
        id: processId,
        workspaceId: workspaceId.trim(),
      },
      select: {
        id: true,
        _count: {
          select: { brandProcesses: true },
        },
      },
    });

    if (!process) {
      throw new Error("Process not found.");
    }

    if (process._count.brandProcesses > 0) {
      throw new Error(
        "This process has been used in brand configurations. Archive it instead of permanently deleting it.",
      );
    }

    await tx.process.delete({
      where: {
        id_workspaceId: {
          id: processId,
          workspaceId: workspaceId.trim(),
        },
      },
    });

    return { deleted: true };
  });
}

// ARCHIVE PROCESS
export async function archiveProcess(
  workspaceId: string,
  processId: string,
) {
  validateWorkspaceId(workspaceId);

  if (!processId.trim()) {
    throw new Error("Process is required.");
  }

  return prisma.$transaction(async (tx) => {
    const process = await tx.process.findFirst({
      where: {
        id: processId,
        workspaceId: workspaceId.trim(),
      },
      select: { id: true },
    });

    if (!process) {
      throw new Error("Process not found.");
    }

    // Deactivate its brand-process configurations too.
    await tx.brandProcess.updateMany({
      where: {
        workspaceId: workspaceId.trim(),
        processId,
      },
      data: { isActive: false },
    });

    await tx.process.update({
      where: {
        id_workspaceId: {
          id: processId,
          workspaceId: workspaceId.trim(),
        },
      },
      data: { isActive: false },
    });

    return { archived: true };
  });
}

// REACTIVATE PROCESS
export async function reactivateProcess(
  workspaceId: string,
  processId: string,
) {
  validateWorkspaceId(workspaceId);

  if (!processId.trim()) {
    throw new Error("Process is required.");
  }

  const process = await prisma.process.findFirst({
    where: {
      id: processId,
      workspaceId: workspaceId.trim(),
    },
    select: { id: true },
  });

  if (!process) {
    throw new Error("Process not found.");
  }

  return prisma.process.update({
    where: {
      id_workspaceId: {
        id: processId,
        workspaceId: workspaceId.trim(),
      },
    },
    data: { isActive: true },
  });
}


// CREATE OR UPDATE BRAND-PROCESS RULE
export async function saveBrandProcess(input: SaveBrandProcessInput) {
  validateWorkspaceId(input.workspaceId);

  const workspaceId = input.workspaceId.trim();
  const brandId = input.brandId.trim();
  const processId = input.processId.trim();

  if (!brandId || !processId) {
    throw new Error("Brand and process are required.");
  }

  const allowedCalendarTypes: CalendarType[] = [
    "ALWAYS_ON",
    "HOLIDAYS_OFF",
    "SUNDAY_AND_HOLIDAYS_OFF",
  ];

  if (!allowedCalendarTypes.includes(input.calendarType)) {
    throw new Error("Invalid calendar type.");
  }

  if (
    !Number.isInteger(input.minStaff) ||
    input.minStaff < 1 ||
    input.minStaff > 1000
  ) {
    throw new Error("Minimum staff must be between 1 and 1000.");
  }

try {
    return await prisma.$transaction(async (tx) => {
      // Verify that both records belong to this workspace
      // and are active before creating the relationship.
      const [brand, process] = await Promise.all([
        tx.brand.findFirst({
          where: {
            id: brandId,
            workspaceId,
            isActive: true,
          },
          select: {
            id: true,
          },
        }),
        tx.process.findFirst({
          where: {
            id: processId,
            workspaceId,
            isActive: true,
          },
          select: {
            id: true,
          },
        }),
      ]);

      if (!brand || !process) {
        throw new Error(
          "Selected brand or process is unavailable or inactive.",
        );
      }

      // The schema defines @@unique([brandId, processId]).
      // Use that unique selector for an atomic upsert.
      
      return tx.brandProcess.upsert({
        where: {
            brandId_processId: {
            brandId,
            processId,
            },
        },
        create: {
            workspaceId,
            brandId,
            processId,
            calendarType: input.calendarType,
            minStaff: input.minStaff,
        },
        update: {
            calendarType: input.calendarType,
            minStaff: input.minStaff,
            isActive: true,
        },
        include: {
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
        });

    });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      throw new Error(
        "This brand-process configuration already exists or conflicts with another record.",
      );
    }

    throw error;
  }
}


export async function updateBrandProcess(
  input: UpdateBrandProcessInput,
) {
  validateWorkspaceId(input.workspaceId);

  const workspaceId = input.workspaceId.trim();
  const brandProcessId = input.brandProcessId.trim();

  if (!brandProcessId) {
    throw new Error("Coverage rule is required.");
  }

  const allowedCalendarTypes: CalendarType[] = [
    "ALWAYS_ON",
    "HOLIDAYS_OFF",
    "SUNDAY_AND_HOLIDAYS_OFF",
  ];

  if (!allowedCalendarTypes.includes(input.calendarType)) {
    throw new Error("Invalid calendar type.");
  }

  if (
    !Number.isInteger(input.minStaff) ||
    input.minStaff < 1 ||
    input.minStaff > 1000
  ) {
    throw new Error("Minimum staff must be between 1 and 1000.");
  }

  return prisma.$transaction(async (tx) => {
    const rule = await tx.brandProcess.findFirst({
      where: {
        id: brandProcessId,
        workspaceId,
        isActive: true,
      },
      select: { id: true },
    });

    if (!rule) {
      throw new Error("Active coverage rule not found.");
    }

    return tx.brandProcess.update({
      where: { id: brandProcessId },
      data: {
        calendarType: input.calendarType,
        minStaff: input.minStaff,
      },
    });
  });
}

// Permanently delete only when no records depend on this rule.
export async function deleteUnusedBrandProcess(
  workspaceId: string,
  brandProcessId: string,
) {
  validateWorkspaceId(workspaceId);

  if (!brandProcessId.trim()) {
    throw new Error("Coverage rule is required.");
  }

  return prisma.$transaction(async (tx) => {
    const rule = await tx.brandProcess.findFirst({
      where: {
        id: brandProcessId,
        workspaceId: workspaceId.trim(),
      },
      select: {
        id: true,
        _count: {
          select: {
            assignments: true,
            eligibilities: true,
            coverageRules: true,
            allocations: true,
            conflicts: true,
          },
        },
      },
    });

    if (!rule) {
      throw new Error("Coverage rule not found.");
    }

    const dependentRecords = Object.values(rule._count).reduce(
      (total, count) => total + count,
      0,
    );

    if (dependentRecords > 0) {
      throw new Error(
        "This rule is being used by other records. Archive it instead of permanently deleting it.",
      );
    }

    await tx.brandProcess.delete({
      where: { id: rule.id },
    });

    return { deleted: true };
  });
}

// Archive a rule while preserving its historical records.
export async function archiveBrandProcess(
  workspaceId: string,
  brandProcessId: string,
) {
  validateWorkspaceId(workspaceId);

  const rule = await prisma.brandProcess.findFirst({
    where: {
      id: brandProcessId,
      workspaceId: workspaceId.trim(),
    },
    select: { id: true },
  });

  if (!rule) {
    throw new Error("Coverage rule not found.");
  }

  return prisma.brandProcess.update({
    where: { id: rule.id },
    data: { isActive: false },
  });
}


export async function updateBrand(input: UpdateBrandInput) {
  validateWorkspaceId(input.workspaceId);

  const workspaceId = input.workspaceId.trim();
  const brandId = input.brandId.trim();
  const name = normalizeName(input.name);

  if (!brandId) {
    throw new Error("Brand is required.");
  }

  if (!name || name.length > 120) {
    throw new Error("Brand name must contain 1–120 characters.");
  }

  const existing = await prisma.brand.findFirst({
    where: {
      workspaceId,
      name: {
        equals: name,
        mode: "insensitive",
      },
      NOT: { id: brandId },
    },
    select: { id: true },
  });

  if (existing) {
    throw new Error("A brand with this name already exists.");
  }

  try {
    return await prisma.brand.update({
      where: {
        id_workspaceId: {
          id: brandId,
          workspaceId,
        },
      },
      data: { name },
    });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      throw new Error("A brand with this name already exists.");
    }

    throw error;
  }
}

// PERMANENTLY DELETE AN UNUSED BRAND
export async function deleteUnusedBrand(
  workspaceId: string,
  brandId: string,
) {
  validateWorkspaceId(workspaceId);

  if (!brandId.trim()) {
    throw new Error("Brand is required.");
  }

  return prisma.$transaction(async (tx) => {
    const brand = await tx.brand.findFirst({
      where: {
        id: brandId,
        workspaceId,
      },
      select: {
        id: true,
        _count: {
          select: { processes: true },
        },
      },
    });

    if (!brand) {
      throw new Error("Brand not found.");
    }

    if (brand._count.processes > 0) {
      throw new Error(
        "This brand is already in use. Archive it instead of permanently deleting it.",
      );
    }

    // The database's foreign-key restrictions provide
    // an additional safeguard against deleting a referenced brand.
    await tx.brand.delete({
      where: {
        id_workspaceId: {
          id: brandId,
          workspaceId,
        },
      },
    });

    return { deleted: true };
  });
}

// ARCHIVE A BRAND THAT HAS BEEN USED
export async function archiveBrand(
  workspaceId: string,
  brandId: string,
) {
  validateWorkspaceId(workspaceId);

  if (!brandId.trim()) {
    throw new Error("Brand is required.");
  }

  return prisma.$transaction(async (tx) => {
    const brand = await tx.brand.findFirst({
      where: {
        id: brandId,
        workspaceId,
      },
      select: { id: true },
    });

    if (!brand) {
      throw new Error("Brand not found.");
    }

    // Prevent its configurations from being used for new work.
    await tx.brandProcess.updateMany({
      where: {
        workspaceId,
        brandId,
      },
      data: {
        isActive: false,
      },
    });

    await tx.brand.update({
      where: {
        id_workspaceId: {
          id: brandId,
          workspaceId,
        },
      },
      data: {
        isActive: false,
      },
    });

    return { archived: true };
  });
}

// REACTIVATE AN ARCHIVED BRAND
export async function reactivateBrand(
  workspaceId: string,
  brandId: string,
) {
  validateWorkspaceId(workspaceId);

  if (!brandId.trim()) {
    throw new Error("Brand is required.");
  }

  return prisma.brand.update({
    where: {
      id_workspaceId: {
        id: brandId,
        workspaceId: workspaceId.trim(),
      },
    },
    data: {
      isActive: true,
    },
  });
}