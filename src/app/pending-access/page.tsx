import Link from "next/link";
import { SignOutButton } from "@clerk/nextjs";
import { ArrowLeft, ShieldCheck, Sparkles } from "lucide-react";

export default function PendingAccessPage() {
  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#f3efe7] px-4 py-12">
      <div className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-teal-200/30 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 -right-24 h-72 w-72 rounded-full bg-amber-200/30 blur-3xl" />

      <section className="relative z-10 w-full max-w-md rounded-2xl border border-stone-200/80 bg-white p-8 text-center shadow-sm">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-teal-800 text-white">
          <Sparkles className="h-6 w-6" />
        </div>

        <p className="mt-5 text-xs font-semibold uppercase tracking-[0.16em] text-teal-800">
          Rostera access
        </p>

        <div className="mx-auto mt-5 flex h-14 w-14 items-center justify-center rounded-full bg-amber-50 text-amber-700">
          <ShieldCheck className="h-7 w-7" />
        </div>

        <h1 className="mt-5 text-2xl font-semibold tracking-tight text-stone-900">
          Verification required
        </h1>

        <p className="mt-3 text-sm leading-relaxed text-stone-600">
          Your account could not be activated yet. Please verify your primary
          email address in your Clerk account, then try signing in again.
        </p>

        <div className="mt-7 flex flex-col gap-3">
          <Link
            href="/sign-in"
            className="inline-flex h-10 items-center justify-center rounded-lg bg-teal-800 px-4 text-sm font-medium text-white transition-colors hover:bg-teal-900"
          >
            <ArrowLeft className="mr-2 h-4 w-4" />
            Try another account
          </Link>

          <SignOutButton>
            <button
              type="button"
              className="h-10 rounded-lg border border-stone-200 px-4 text-sm font-medium text-stone-600 transition-colors hover:bg-stone-50 hover:text-stone-900"
            >
              Sign out
            </button>
          </SignOutButton>
        </div>

        <p className="mt-6 text-xs text-stone-400">
          Secure access to your Rostera workspace.
        </p>
      </section>
    </main>
  );
}