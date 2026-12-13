
import { AppRole, Prisma } from "@prisma/client";
import {
  apiJson,
  currentLeadPodIds,
  withApiUser,
} from "@/lib/api/http";
import { prisma } from "@/lib/db/prisma";

export function GET(request: Request) {
  return withApiUser(request, async (user) => {
    // Always scope pod queries to the authenticated workspace.
    const where: Prisma.PodWhereInput = {
      workspaceId: user.workspaceId,
    };

    if (user.role === AppRole.POD_LEAD) {
      // A pod lead can access all pods they are assigned to lead.
      const podIds = currentLeadPodIds(user);

      where.id = {
        in: podIds,
      };
    } else if (user.role === AppRole.EMPLOYEE) {
      // Employees can only access their own pod.
      const podId = user.employee?.podId;

      where.id = podId ?? {
        in: [],
      };
    }

    const data = await prisma.pod.findMany({
      where,
      include: {
        lead: {
          select: {
            id: true,
            name: true,
          },
        },
        _count: {
          select: {
            employees: {
              where: {
                workspaceId: user.workspaceId,
              },
            },
          },
        },
      },
      orderBy: {
        name: "asc",
      },
    });

    return apiJson({ data });
  });
}
