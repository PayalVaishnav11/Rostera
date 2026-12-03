import { SignIn } from "@clerk/nextjs";
import { Suspense } from "react";

export default function SignInPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 px-4 py-10">
      <Suspense>
        <SignIn
          appearance={{
            elements: {
              footerAction: { display: "none" },
              footerActionLink: { display: "none" },
              footerActionText: { display: "none" },
            },
          }}
        />
      </Suspense>
      <p className="max-w-sm text-center text-xs leading-relaxed text-stone-600">
        DataStraw accounts are invitation-only. Ask your company administrator
        to send you an invite if you do not have an account yet.
      </p>
    </main>
  );
}
