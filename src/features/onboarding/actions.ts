
"use server";

import { auth, clerkClient } from "@clerk/nextjs/server";
import { AppRole, Prisma } from "@prisma/client";
import { redirect } from "next/navigation";
import { randomUUID } from "crypto";

import { prisma } from "@/lib/db/prisma";

function createWorkspaceSlug(name: string) {
  const base = name
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 45);

  return `${base || "workspace"}-${randomUUID().slice(0, 8)}`;
}

export async function createWorkspaceAction(formData: FormData) {
  const workspaceName = String(
    formData.get("workspaceName") ?? "",
  ).trim();

  if (workspaceName.length < 2 || workspaceName.length > 80) {
    throw new Error("Workspace name must be between 2 and 80 characters.");
  }

  const { userId } = await auth();

  if (!userId) {
    redirect("/sign-in");
  }

  const client = await clerkClient();
  const identity = await client.users.getUser(userId);

  const primaryEmail = identity.emailAddresses.find(
    (address) => address.id === identity.primaryEmailAddressId,
  );

  if (
    !primaryEmail ||
    primaryEmail.verification?.status !== "verified"
  ) {
    throw new Error("Please verify your primary email before continuing.");
  }

  const email = primaryEmail.emailAddress.toLowerCase();

  const name =
    [identity.firstName, identity.lastName]
      .filter(Boolean)
      .join(" ") || null;

  // Serializable isolation protects against concurrent onboarding submissions.
  let result: { workspaceId: string } | null = null;

  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      result = await prisma.$transaction(
        async (tx) => {
          let appUser = await tx.appUser.findUnique({
            where: { clerkUserId: userId },
          });

          if (!appUser) {
            const emailOwner = await tx.appUser.findUnique({
              where: { email },
              select: { id: true, clerkUserId: true },
            });

            // Never silently link two different Clerk identities by email.
            if (emailOwner && emailOwner.clerkUserId !== userId) {
              throw new Error(
                "This email is already associated with another account. Please contact your workspace administrator.",
              );
            }

            appUser = await tx.appUser.create({
              data: {
                clerkUserId: userId,
                email,
                name,
              },
            });
          }

          if (!appUser.isActive) {
            throw new Error("Your Rostera account is inactive.");
          }

          const existingMembership =
            await tx.workspaceMembership.findFirst({
              where: {
                userId: appUser.id,
                isActive: true,
                workspace: {
                  status: "ACTIVE",
                },
              },
              select: { id: true },
            });

          // Don't create another workspace on repeated submissions.
          if (existingMembership) {
            return { workspaceId: "" };
          }

          const workspace = await tx.workspace.create({
            data: {
              name: workspaceName,
              slug: createWorkspaceSlug(workspaceName),
              timezone: "Asia/Kolkata",
            },
          });

          await tx.workspaceMembership.create({
            data: {
              userId: appUser.id,
              workspaceId: workspace.id,
              role: AppRole.ADMIN,
              isActive: true,
            },
          });

          return { workspaceId: workspace.id };
        },
        {
          isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
          maxWait: 10_000,
          timeout: 20_000,
        },
      );

      break;
    } catch (error) {
      const isSerializationConflict =
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2034";

      if (isSerializationConflict && attempt < 3) {
        continue;
      }

      throw error;
    }
  }

  if (!result) {
    throw new Error("Unable to create your workspace. Please try again.");
  }

  redirect("/");
}
