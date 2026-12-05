import Link from "next/link";
import { SignUp } from "@clerk/nextjs";
import { Suspense } from "react";
import { ArrowLeft } from "lucide-react";

export default function SignUpPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 px-4 py-10">
      <div className="flex w-full max-w-sm items-center justify-between text-xs font-medium text-stone-600">
        <Link href="/" className="inline-flex items-center gap-1.5 hover:text-stone-900">
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to overview
        </Link>
        <Link href="/sign-in" className="font-semibold text-teal-800 hover:underline">
          Sign in
        </Link>
      </div>
      <div className="w-full max-w-sm rounded-xl border border-teal-200 bg-teal-50/80 px-4 py-3 text-center">
        <span className="inline-flex items-center rounded-full bg-teal-800 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-white">
          Role: Admin
        </span>
        <p className="mt-1.5 text-xs leading-relaxed text-teal-950">
          Signing up creates an <strong>Admin</strong> account with full control
          over rosters, brands, employees, and setup.
        </p>
      </div>
      <Suspense>
        <SignUp />
      </Suspense>
    </main>
  );
}
