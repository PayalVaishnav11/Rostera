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

export async function requireAppUser(): Promise<AuthenticatedAppUser> {
    const { userId } = await auth();
    if (!userId) redirect("/sign-in");

    const client = await clerkClient();
    const identity = await client.users.getUser(userId);
    const email = identity.emailAddresses.find(
        (address) => address.id === identity.primaryEmailAddressId,
    );
    if (!email || email.verification?.status !== "verified") {
        redirect("/pending-access");
    }

    const normalizedEmail = email.emailAddress.toLowerCase();
    const bootstrapEmail = process.env.CLERK_BOOTSTRAP_ADMIN_EMAIL?.toLowerCase();

    let appUser = await prisma.appUser.findUnique({
        where: { clerkUserId: userId },
        include: {
            employee: {
                select: {
                    id: true,
                    podId: true,
                    name: true,
                    ledPod: { select: { id: true } },
                },
            },
        },
    });

    if (!appUser && bootstrapEmail && normalizedEmail === bootstrapEmail) {
        const emailMapping = await prisma.appUser.findUnique({
            where: { email: normalizedEmail },
        });
        if (emailMapping) redirect("/pending-access");

        appUser = await prisma.appUser.create({
            data: {
                clerkUserId: userId,
                email: normalizedEmail,
                role: AppRole.ADMIN,
            },
            include: {
                employee: {
                    select: {
                        id: true,
                        podId: true,
                        name: true,
                        ledPod: { select: { id: true } },
                    },
                },
            },
        });
    }

    if (!appUser) {
        const invitation = await prisma.appUser.findUnique({
            where: { email: normalizedEmail },
        });
        if (!invitation || invitation.clerkUserId || !invitation.isActive) {
            redirect("/pending-access");
        }

        appUser = await prisma.appUser.update({
            where: { id: invitation.id },
            data: { clerkUserId: userId },
            include: {
                employee: {
                    select: {
                        id: true,
                        podId: true,
                        name: true,
                        ledPod: { select: { id: true } },
                    },
                },
            },
        });
    }

    if (!appUser.isActive) redirect("/pending-access");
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
