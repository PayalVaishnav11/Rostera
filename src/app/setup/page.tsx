import { AppRole } from "@prisma/client";
import { Nav } from "@/components/Nav";
import { requireAppRole } from "@/lib/access";
import { prisma } from "@/lib/db";
import { SetupWorkspace } from "@/components/SetupWorkspace";

export const instant = false;

type SetupSearch = {
  tab?: "workforce" | "coverage" | "availability";
  section?: "rules" | "assignments" | "holidays" | "leave";
};

export default async function SetupPage({
  searchParams,
}: {
  searchParams: Promise<SetupSearch>;
}) {
  const appUser = await requireAppRole(AppRole.ADMIN);
  const params = await searchParams;
  const [employees, pods, brands, processes, brandProcesses, holidays, leaves, assignments, appUsers] = await Promise.all([
    prisma.employee.findMany({
      include: {
        pod: true,
        appUser: { select: { isActive: true, clerkUserId: true } },
        _count: { select: { assignments: true } },
      },
      orderBy: { name: "asc" },
    }),
    prisma.pod.findMany({ include: { lead: true }, orderBy: { name: "asc" } }),
    prisma.brand.findMany({ orderBy: { name: "asc" } }),
    prisma.process.findMany({ orderBy: { name: "asc" } }),
    prisma.brandProcess.findMany({
      include: { brand: true, process: true },
      orderBy: { brand: { name: "asc" } },
    }),
    prisma.publicHoliday.findMany({ orderBy: { date: "asc" } }),
    prisma.availability.findMany({
      include: { employee: true },
      orderBy: { date: "asc" },
    }),
    prisma.assignment.findMany({
      include: {
        employee: true,
        brandProcess: { include: { brand: true, process: true } },
      },
      orderBy: { employee: { name: "asc" } },
    }),
    prisma.appUser.findMany({
      include: { employee: true },
      orderBy: { email: "asc" },
    }),
  ]);

  return (
    <>
      <Nav current="/setup" role={appUser.role} />
      <SetupWorkspace
        tab={params.tab || "workforce"}
        section={params.section}
        employees={employees}
        pods={pods}
        brands={brands}
        processes={processes}
        brandProcesses={brandProcesses}
        holidays={holidays}
        leaves={leaves}
        assignments={assignments}
        appUsers={appUsers}
      />
    </>
  );
}
