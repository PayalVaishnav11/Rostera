import Link from "next/link";
import { SignOutButton } from "@clerk/nextjs";

export default function PendingAccessPage() {
    return (
        <main className="flex min-h-screen items-center justify-center px-4 py-12">
            <section className="w-full max-w-md rounded-xl border border-stone-200 bg-white p-7 text-center shadow-sm">
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-teal-800">
                    Rostera access
                </p>
                <h1 className="mt-3 text-2xl font-semibold text-stone-900">
                    Verification required
                </h1>
                <p className="mt-3 text-sm leading-relaxed text-stone-600">
                    Your account could not be activated yet. Make sure your primary email address is verified in your Clerk account, or sign in with a verified email.
                </p>
                <div className="mt-6 flex items-center justify-center gap-4 text-sm">
                    <Link href="/sign-in" className="font-medium text-teal-800 hover:underline">
                        Sign in with another account
                    </Link>
                    <SignOutButton>
                        <button className="text-stone-600 hover:text-stone-900">Sign out</button>
                    </SignOutButton>
                </div>
            </section>
        </main>
    );
}
