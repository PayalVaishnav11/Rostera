
import { redirect } from "next/navigation";
import { auth } from "@clerk/nextjs/server";
import { ArrowRight, Building2, ShieldCheck, Sparkles } from "lucide-react";

import { prisma } from "@/lib/db/prisma";
import { createWorkspaceAction } from "@/features/onboarding/actions";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const instant = false;

export default async function OnboardingPage() {
  const { userId } = await auth();

  if (!userId) {
    redirect("/sign-in");
  }

  const appUser = await prisma.appUser.findUnique({
    where: { clerkUserId: userId },
    select: {
      isActive: true,
      memberships: {
        where: {
          isActive: true,
          workspace: {
            status: "ACTIVE",
          },
        },
        select: { id: true },
      },
    },
  });

  if (appUser?.isActive && appUser.memberships.length > 0) {
    redirect("/");
  }

  if (appUser && !appUser.isActive) {
    redirect("/pending-access");
  }

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#f3efe7] px-4 py-10">
      <div className="pointer-events-none absolute -left-24 -top-24 size-80 rounded-full bg-teal-200/30 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 -right-24 size-80 rounded-full bg-amber-200/30 blur-3xl" />

      <Card className="relative z-10 w-full max-w-lg rounded-2xl border-stone-200 bg-white shadow-sm">
        <CardContent className="p-7 sm:p-9">
          <div className="mb-6 flex flex-col items-center text-center">
            <div className="mb-4 grid size-12 place-items-center rounded-2xl bg-teal-800 text-white">
              <Sparkles className="size-6" />
            </div>

            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-teal-800">
              Welcome to Rostera
            </p>

            <h1 className="mt-2 text-2xl font-semibold tracking-tight text-stone-900">
              Create your workspace
            </h1>

            <p className="mt-2 max-w-sm text-sm leading-relaxed text-stone-600">
              Set up your company workspace to start managing employees,
              teams, coverage, and rosters.
            </p>
          </div>

          <form action={createWorkspaceAction} className="space-y-5">
            <div className="space-y-2">
              <Label htmlFor="workspaceName">
                Company / workspace name
              </Label>

              <div className="relative">
                <Building2 className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-stone-400" />

                <Input
                  id="workspaceName"
                  name="workspaceName"
                  placeholder="e.g. Acme Technologies"
                  required
                  minLength={2}
                  maxLength={80}
                  className="h-11 pl-10"
                />
              </div>
            </div>

            <div className="rounded-xl border border-teal-100 bg-teal-50/70 p-4">
              <div className="flex items-start gap-3">
                <div className="grid size-9 shrink-0 place-items-center rounded-lg bg-teal-800 text-white">
                  <ShieldCheck className="size-4" />
                </div>

                <div>
                  <p className="text-sm font-semibold text-teal-950">
                    Workspace administrator
                  </p>

                  <p className="mt-1 text-xs leading-relaxed text-teal-900">
                    You'll become the initial Admin of this workspace and
                    can invite team members and configure Rostera.
                  </p>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 text-xs text-stone-500">
              <span className="size-2 rounded-full bg-emerald-500" />
              Default timezone: Asia/Kolkata (IST)
            </div>

            <Button
              type="submit"
              className="h-11 w-full bg-teal-800 font-semibold text-white hover:bg-teal-900"
            >
              Create workspace
              <ArrowRight className="ml-2 size-4" />
            </Button>
          </form>

          <p className="mt-5 text-center text-xs text-stone-400">
            Your workspace data is isolated from other organizations.
          </p>
        </CardContent>
      </Card>
    </main>
  );
}
