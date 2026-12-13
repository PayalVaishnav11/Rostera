import { SignIn } from "@clerk/nextjs";
import { Suspense } from "react";

export default function SignInPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f3efe7] px-4 py-10">
      <Suspense
        fallback={
          <div className="text-sm text-stone-500">
            Loading sign in...
          </div>
        }
      >
        <SignIn
          signUpUrl="/sign-up"
          fallbackRedirectUrl="/"
          transferable={false}
        />
      </Suspense>
    </main>
  );
}
