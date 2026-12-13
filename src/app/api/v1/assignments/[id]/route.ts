
import { AppRole, Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";

import {
  apiJson,
  badRequest,
  forbidden,
  isRole,
  notFound,
  withApiUser,
} from "@/lib/api/http";

import { prisma } from "@/lib/db/prisma";

type Context = {
  params: Promise<{ id: string }>;
};

export async function DELETE(
  request: Request,
  context: Context,
) {
  return withApiUser(request, async (user) => {
    // Only workspace administrators can delete assignments.
    if (!isRole(user.role, AppRole.ADMIN)) {
      return forbidden();
    }

    const { id } = await context.params;
    const assignmentId = id.trim();

    if (!assignmentId) {
      return badRequest("Assignment ID is required.");
    }

    // Delete only an assignment belonging to this workspace.
    const result = await prisma.assignment.deleteMany({
      where: {
        id: assignmentId,
        workspaceId: user.workspaceId,
      },
    });

    if (result.count === 0) {
      return notFound("Assignment not found.");
    }

    revalidatePath("/setup");
    revalidatePath("/roster");
    revalidatePath("/");

    return apiJson({
      data: {
        id: assignmentId,
        deleted: true,
      },
    });
  });
}
