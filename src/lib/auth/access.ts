
import { auth } from "@clerk/nextjs/server";
import { AppRole, Prisma } from "@prisma/client";
import { redirect } from "next/navigation";

import { prisma } from "@/lib/db/prisma";

const membershipInclude = {
  workspace: {
    select: {
      id: true,
      status: true,
    },
  },
  employee: {
    select: {
      id: true,
      name: true,
      podId: true,
      ledPods: {
        select: {
          id: true,
        },
      },
    },
  },
} satisfies Prisma.WorkspaceMembershipInclude;

type MembershipWithRelations =
  Prisma.WorkspaceMembershipGetPayload<{
    include: typeof membershipInclude;
  }>;

export type AuthenticatedAppUser = {
  id: string;
  clerkUserId: string;
  email: string;
  name: string | null;
  isActive: boolean;

  membershipId: string;
  workspaceId: string;
  role: AppRole;
  employeeId: string | null;

  employee: {
    id: string;
    name: string;
    podId: string | null;
    ledPods: { id: string }[];
  } | null;
};

async function resolveMembership(
  userId: string,
): Promise<AuthenticatedAppUser | null> {
  // IMPORTANT: Access resolution must NEVER create an AppUser.
  const appUser = await prisma.appUser.findUnique({
    where: {
      clerkUserId: userId,
    },
  });

  if (!appUser || !appUser.isActive) {
    return null;
  }

  const memberships =
    await prisma.workspaceMembership.findMany({
      where: {
        userId: appUser.id,
        isActive: true,
        workspace: {
          status: "ACTIVE",
        },
      },
      include: membershipInclude,
    });

  // Do not guess the workspace when multiple memberships exist.
  if (memberships.length !== 1) {
    return null;
  }

  const membership: MembershipWithRelations =
    memberships[0];

  return {
    id: appUser.id,
    clerkUserId: appUser.clerkUserId,
    email: appUser.email,
    name: appUser.name,
    isActive: appUser.isActive,

    membershipId: membership.id,
    workspaceId: membership.workspaceId,
    role: membership.role,
    employeeId: membership.employeeId,

    employee: membership.employee
      ? {
          id: membership.employee.id,
          name: membership.employee.name,
          podId: membership.employee.podId,
          ledPods: membership.employee.ledPods,
        }
      : null,
  };
}

export async function resolveAppUserByClerkId(
  userId: string,
): Promise<AuthenticatedAppUser | null> {
  return resolveMembership(userId);
}

export async function resolveAppUser(): Promise<AuthenticatedAppUser | null> {
  const { userId } = await auth();

  if (!userId) return null;

  return resolveMembership(userId);
}

export async function requireAppUser(): Promise<AuthenticatedAppUser> {
  const appUser = await resolveAppUser();

  if (!appUser) {
    redirect("/pending-access");
  }

  return appUser;
}

export async function requireAppRole(...roles: AppRole[]) {
  const appUser = await requireAppUser();

  if (!roles.includes(appUser.role)) {
    redirect("/pending-access");
  }

  return appUser;
}

export function canAccessEmployee(
  user: AuthenticatedAppUser,
  employee: { id: string; podId: string | null },
) {
  if (user.role === AppRole.ADMIN) return true;

  if (user.role === AppRole.POD_LEAD) {
    if (!employee.podId) return false;

    return (
      user.employee?.ledPods.some(
        (pod) => pod.id === employee.podId,
      ) ?? false
    );
  }

  return user.employeeId === employee.id;
}
