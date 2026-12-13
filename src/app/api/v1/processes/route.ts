
import { AppRole } from "@prisma/client";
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
import { createProcess } from "@/lib/services/brand-service";

// GET PROCESSES
export function GET(request: Request) {
  return withApiUser(request, async (user) => {
    if (!isRole(user.role, AppRole.ADMIN)) {
      return forbidden();
    }

    const processes = await prisma.process.findMany({
      where: {
        workspaceId: user.workspaceId,
      },
      select: {
        id: true,
        name: true,
        code: true,
        isActive: true,
        createdAt: true,
      },
      orderBy: {
        name: "asc",
      },
    });

    return apiJson({
      data: processes,
    });
  });
}

// CREATE OR UPDATE PROCESS
export function POST(request: Request) {
  return withApiUser(request, async (user) => {
    if (!isRole(user.role, AppRole.ADMIN)) {
      return forbidden();
    }

    const body = await readJsonObject(request);

    // Validate and normalize process name.
    const name = requiredString(body, "name", 120)
      .replace(/\s+/g, " ");

    // Validate and normalize process code.
    const code = requiredString(body, "code", 40)
      .toUpperCase();

    if (!/^[A-Z0-9_-]+$/.test(code)) {
      return badRequest(
        "Process code can contain only letters, numbers, underscores and hyphens.",
      );
    }

    // Create or update the process through the service.
    const process = await createProcess({
      workspaceId: user.workspaceId,
      name,
      code,
    });

    revalidatePath("/setup");
    revalidatePath("/roster");
    revalidatePath("/");

    return apiJson({
      data: process,
    });
  });
}
