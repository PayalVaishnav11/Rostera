
import Link from "next/link";
import { SignUp } from "@clerk/nextjs";
import { Suspense } from "react";
import {
  ArrowLeft,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

import { Card, CardContent } from "@/components/ui/card";

export default function SignUpPage() {
  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[#f3efe7] px-4 py-10">
      {/* Background decoration */}
      <div className="pointer-events-none absolute -left-32 -top-32 size-96 rounded-full bg-teal-100/50 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-32 -right-32 size-96 rounded-full bg-amber-100/50 blur-3xl" />

      <div className="relative z-10 flex w-full max-w-md flex-col items-center">
        {/* Navigation */}
        <div className="mb-6 flex w-full items-center justify-between text-sm">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-stone-600 transition hover:text-stone-900"
          >
            <ArrowLeft className="size-4" />
            Back to overview
          </Link>

          <Link
            href="/sign-in"
            className="font-semibold text-teal-800 transition hover:text-teal-950 hover:underline"
          >
            Sign in
          </Link>
        </div>

        {/* Branding */}
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 grid size-12 place-items-center rounded-2xl bg-teal-800 text-white shadow-sm">
            <Sparkles className="size-5" />
          </div>

          <h1 className="text-2xl font-semibold tracking-tight text-stone-900">
            Create your Rostera workspace
          </h1>

          <p className="mt-2 text-sm text-stone-600">
            Start managing your teams, coverage, and rosters in one place.
          </p>
        </div>

        {/* Admin information */}
        <Card className="mb-5 w-full rounded-xl border-teal-200 bg-teal-50/80 shadow-none">
          <CardContent className="flex items-start gap-3 p-4">
            <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-teal-800 text-white">
              <ShieldCheck className="size-4" />
            </span>

            <div className="min-w-0">
              <p className="text-sm font-semibold text-teal-950">
                Workspace administrator
              </p>

              <p className="mt-1 text-xs leading-relaxed text-teal-900">
                Create your account to register a company workspace. The
                initial workspace administrator can manage employees, pods,
                brands, processes, and roster settings.
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Clerk sign-up */}
        <Suspense
          fallback={
            <Card className="w-full rounded-xl border-stone-200 shadow-sm">
              <CardContent className="p-8 text-center text-sm text-muted-foreground">
                Loading account registration...
              </CardContent>
            </Card>
          }
        >
          <SignUp forceRedirectUrl="/set-password" />
        </Suspense>

        <p className="mt-6 max-w-xs text-center text-xs leading-relaxed text-stone-500">
          By creating an account, you agree to your organization's applicable
          terms and privacy policies.
        </p>
      </div>
    </main>
  );
}
