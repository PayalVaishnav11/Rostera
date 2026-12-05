import { auth, clerkClient } from "@clerk/nextjs/server";
import { AppRole, type AppUser } from "@prisma/client";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";

export type AuthenticatedAppUser = AppUser & {
    employee: {
        id: string;
        podId: string | null;
        name: string;
        ledPod: { id: string } | null;
    } | null;
};

const appUserInclude = {
    employee: {
        select: {
            id: true,
            podId: true,
            name: true,
            ledPod: { select: { id: true } },
        },
    },
} as const;

async function ensureAdminAppUser(userId: string): Promise<AuthenticatedAppUser | null> {
    const existing = await prisma.appUser.findUnique({
        where: { clerkUserId: userId },
        include: appUserInclude,
    });
    if (existing) {
        if (!existing.isActive) return null;
        if (existing.role !== AppRole.ADMIN) {
            return prisma.appUser.update({
                where: { id: existing.id },
                data: { role: AppRole.ADMIN },
                include: appUserInclude,
            });
        }
        return existing;
    }

    const client = await clerkClient();
    const identity = await client.users.getUser(userId);
    const email =
        identity.emailAddresses.find(
            (address) => address.id === identity.primaryEmailAddressId,
        ) ?? identity.emailAddresses[0];
    if (!email || email.verification?.status !== "verified") {
        return null;
    }

    const normalizedEmail = email.emailAddress.toLowerCase();
    const byEmail = await prisma.appUser.findUnique({
        where: { email: normalizedEmail },
    });
    if (byEmail) {
        if (!byEmail.isActive) return null;
        return prisma.appUser.update({
            where: { id: byEmail.id },
            data: { clerkUserId: userId, role: AppRole.ADMIN },
            include: appUserInclude,
        });
    }

    return prisma.appUser.create({
        data: {
            clerkUserId: userId,
            email: normalizedEmail,
            role: AppRole.ADMIN,
        },
        include: appUserInclude,
    });
}

export async function resolveAppUserByClerkId(userId: string): Promise<AuthenticatedAppUser | null> {
    return ensureAdminAppUser(userId);
}

export async function resolveAppUser(): Promise<AuthenticatedAppUser | null> {
    const { userId } = await auth();
    if (!userId) return null;
    return ensureAdminAppUser(userId);
}

export async function requireAppUser(): Promise<AuthenticatedAppUser> {
    const appUser = await resolveAppUser();
    if (!appUser) redirect("/pending-access");
    return appUser;
}

export async function requireAppRole(...roles: AppRole[]) {
    const appUser = await requireAppUser();
    if (!roles.includes(appUser.role)) redirect("/pending-access");
    return appUser;
}

export function canAccessEmployee(
    user: AuthenticatedAppUser,
    employee: { id: string; podId: string | null },
) {
    if (user.role === AppRole.ADMIN) return true;
    if (user.role === AppRole.POD_LEAD) {
        return Boolean(
            user.employee?.podId &&
            user.employee.podId === employee.podId &&
            user.employee.ledPod?.id === user.employee.podId,
        );
    }
    return user.employeeId === employee.id;
}
