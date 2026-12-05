import Link from "next/link";
import { SignIn } from "@clerk/nextjs";
import { Suspense } from "react";
import { ArrowLeft } from "lucide-react";

export default function SignInPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 px-4 py-10">
      <div className="flex w-full max-w-sm items-center justify-between text-xs font-medium text-stone-600">
        <Link href="/" className="inline-flex items-center gap-1.5 hover:text-stone-900">
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to overview
        </Link>
        <Link href="/sign-up" className="font-semibold text-teal-800 hover:underline">
          Admin Sign Up
        </Link>
      </div>
      <Suspense>
        <SignIn />
      </Suspense>
      <p className="max-w-sm text-center text-xs leading-relaxed text-stone-600">
        Sign in with your Admin account, or create a new Admin account from the
        sign-up page to manage rosters, coverage rules, and workforce setup.
      </p>
    </main>
  );
}
