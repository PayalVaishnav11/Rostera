
import { AppRole } from "@prisma/client";

import { Nav } from "@/components/layout/Nav";
import { requireAppRole } from "@/lib/auth/access";
import { prisma } from "@/lib/db/prisma";
import { SetupWorkspace } from "@/features/setup/components/SetupWorkspace";

export const instant = false;

type SetupSearchParams = {
  tab?: string | string[];
  section?: string | string[];
};

type SetupTab = "workforce" | "coverage" | "availability";

type SetupSection =
  | "rules"
  | "assignments"
  | "holidays"
  | "leave";

function firstParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function resolveTab(value: string | undefined): SetupTab {
  if (
    value === "workforce" ||
    value === "coverage" ||
    value === "availability"
  ) {
    return value;
  }

  return "workforce";
}

function resolveSection(
  value: string | undefined
): SetupSection | undefined {
  if (
    value === "rules" ||
    value === "assignments" ||
    value === "holidays" ||
    value === "leave"
  ) {
    return value;
  }

  return undefined;
}

export default async function SetupPage({
  searchParams,
}: {
  searchParams: Promise<SetupSearchParams>;
}) {
  const appUser = await requireAppRole(AppRole.ADMIN);

  const params = await searchParams;

  const tab = resolveTab(firstParam(params.tab));
  const section = resolveSection(firstParam(params.section));

  // Always derive workspace scope from the authenticated user.
  const workspaceId = appUser.workspaceId;

  const [
    employees,
    pods,
    designations,
    brands,
    processes,
    brandProcesses,
    holidays,
    leaves,
    assignments,
  ] = await Promise.all([
    // Employees belonging to this workspace.
    
    prisma.employee.findMany({
      where: {
        workspaceId,
      },
      include: {
        pod: {
          select: {
            id: true,
            name: true,
          },
        },
        designation: {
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
        membership: {
          select: {
            role: true,
          },
        },
        _count: {
          select: {
            assignments: true,
          },
        },
      },
      orderBy: {
        name: "asc",
      },
    }),


    // Pods belonging to this workspace.
    prisma.pod.findMany({
      where: {
        workspaceId,
      },
      include: {
        lead: {
          select: {
            name: true,
          },
        },
      },
      orderBy: {
        name: "asc",
      },
    }),

    prisma.designation.findMany({
      where: { workspaceId },
      include: {
        _count: {
          select: {
            employees: true,
          },
        },
      },
      orderBy: {
        name: "asc",
      },
    }),

    // All brands belonging to this workspace, including archived brands.
    prisma.brand.findMany({
      where: {
        workspaceId,
      },
      select: {
        id: true,
        name: true,
        isActive: true,
        _count: {
          select: {
            processes: true,
          },
        },
      },
      orderBy: {
        name: "asc",
      },
    }),

    // Processes belonging to this workspace.
    prisma.process.findMany({
      where: {
        workspaceId,
      },
      include: {
        _count: {
          select: {
            brandProcesses: true,
          },
        },
      },
      orderBy: {
        name: "asc",
      },
    }),

    // Scope BrandProcess through both tenant-owned relations.
    
    prisma.brandProcess.findMany({
      where: {
        workspaceId,
        isActive: true,
        brand: {
          workspaceId,
          isActive: true,
        },
        process: {
          workspaceId,
          isActive: true,
        },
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
      orderBy: {
        brand: {
          name: "asc",
        },
      },
    }),


    // Public holidays belonging to this workspace.
    prisma.publicHoliday.findMany({
      where: {
        workspaceId,
      },
      orderBy: {
        date: "asc",
      },
    }),

    // Availability belonging to employees in this workspace.
    prisma.availability.findMany({
      where: {
        employee: {
          workspaceId,
        },
      },
      include: {
        employee: {
          select: {
            name: true,
          },
        },
      },
      orderBy: {
        date: "asc",
      },
    }),

    // Assignments scoped through employee and brand-process.
    prisma.assignment.findMany({
      where: {
        employee: {
          workspaceId,
        },
        brandProcess: {
          brand: {
            workspaceId,
          },
          process: {
            workspaceId,
          },
        },
      },
      include: {
        employee: {
          select: {
            name: true,
            podId: true,
          },
        },
        brandProcess: {
          include: {
            brand: {
              select: {
                name: true,
              },
            },
            process: {
              select: {
                code: true,
              },
            },
          },
        },
      },
      orderBy: {
        employee: {
          name: "asc",
        },
      },
    }),
  ]);

  return (
    <>
      <Nav current="/setup" role={appUser.role} />

      <SetupWorkspace
        tab={tab}
        section={section}
        employees={employees}
        pods={pods}
        designations={designations}
        brands={brands}
        processes={processes}
        brandProcesses={brandProcesses}
        holidays={holidays}
        leaves={leaves}
        assignments={assignments}
      />
    </>
  );
}
