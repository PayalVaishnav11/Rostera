
"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useReverification, useUser } from "@clerk/nextjs";
import {
  ArrowRight,
  Eye,
  EyeOff,
  Loader2,
  LockKeyhole,
  ShieldCheck,
  Sparkles,
} from "lucide-react";


function getPasswordError(error: unknown): string {
  const fallback =
    "We couldn't save your password. Please try again.";

  if (!error || typeof error !== "object") return fallback;

  const clerkError = error as {
    errors?: Array<{
      code?: string;
      longMessage?: string;
      long_message?: string;
      message?: string;
    }>;
  };

  const firstError = clerkError.errors?.[0];

  if (!firstError) return fallback;

  const messages: Record<string, string> = {
    form_password_length_too_short:
      "Your password is too short. Please use at least 8 characters.",
    form_password_length_too_long:
      "Your password is too long. Please choose a shorter password.",
    form_password_no_uppercase:
      "Your password must contain at least one uppercase letter.",
    form_password_no_lowercase:
      "Your password must contain at least one lowercase letter.",
    form_password_no_number:
      "Your password must contain at least one number.",
    form_password_no_special_char:
      "Your password must contain at least one special character.",
    form_password_not_strong_enough:
      "Your password is not strong enough. Try using a stronger combination.",
    form_password_pwned:
      "This password has appeared in a data breach. Please choose another.",
    form_password_compromised:
      "This password may be compromised. Please choose another.",
    form_password_matches_identifier:
      "Your password cannot be the same as your email address.",
    form_password_size_in_bytes_exceeded:
      "Your password is too long. Please use a shorter one.",
  };

  if (firstError.code && messages[firstError.code]) {
    return messages[firstError.code];
  }

  return (
    firstError.longMessage ||
    firstError.long_message ||
    firstError.message ||
    fallback
  );
}


export function SetPasswordForm() {
  const { isLoaded, isSignedIn, user } = useUser();
  const router = useRouter();

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const updatePassword = useReverification(
    ({ newPassword }: { newPassword: string }) =>
      user?.updatePassword({ newPassword }),
  );

  useEffect(() => {
    if (!isLoaded) return;

    if (!isSignedIn) {
      router.replace("/sign-in");
      return;
    }

    if (user?.passwordEnabled) {
      router.replace("/onboarding");
    }
  }, [isLoaded, isSignedIn, user, router]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage("");

    if (password !== confirmPassword) {
      setErrorMessage("Your passwords do not match.");
      return;
    }

    if (!password.trim()) {
      setErrorMessage("Please enter a password.");
      return;
    }

    if (!user) return;

    setIsSubmitting(true);

    try {
      await updatePassword({ newPassword: password });

      await user.reload();

      router.replace("/onboarding");
      router.refresh();
    } catch(error) {
        setErrorMessage(getPasswordError(error));
    } finally {
      setIsSubmitting(false);
    }
  }

  if (!isLoaded || !isSignedIn || user?.passwordEnabled) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#f3efe7] px-4">
        <div className="flex items-center gap-2 text-sm text-stone-500">
          <Loader2 className="size-4 animate-spin" />
          Preparing your account...
        </div>
      </main>
    );
  }

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#f3efe7] px-4 py-10">
      <div className="pointer-events-none absolute -left-24 -top-24 size-80 rounded-full bg-teal-200/30 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 -right-24 size-80 rounded-full bg-amber-200/30 blur-3xl" />

      <section className="relative z-10 w-full max-w-md rounded-2xl border border-stone-200 bg-white p-7 shadow-sm sm:p-9">
        <div className="mb-7 flex flex-col items-center text-center">
          <div className="mb-4 grid size-12 place-items-center rounded-2xl bg-teal-800 text-white">
            <Sparkles className="size-6" />
          </div>

          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-teal-800">
            Rostera account setup
          </p>

          <h1 className="mt-2 text-2xl font-semibold tracking-tight text-stone-900">
            Create your password
          </h1>

          <p className="mt-2 text-sm leading-relaxed text-stone-600">
            Your Google account is connected. Create a password so you can
            also sign in using your email address.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="space-y-2">
            <label
              htmlFor="new-password"
              className="text-sm font-medium text-stone-800"
            >
              New password
            </label>

            <div className="relative">
              <LockKeyhole className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-stone-400" />

              <input
                id="new-password"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
                disabled={isSubmitting}
                className="h-11 w-full rounded-lg border border-stone-300 pl-10 pr-11 text-sm outline-none transition focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15 disabled:opacity-60"
                placeholder="Create a password"
              />
              <p className="text-xs text-stone-500">
                    Use at least 8 characters.
              </p>

              <button
                type="button"
                onClick={() => setShowPassword((value) => !value)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700"
              >
                {showPassword ? (
                  <EyeOff className="size-4" />
                ) : (
                  <Eye className="size-4" />
                )}
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <label
              htmlFor="confirm-password"
              className="text-sm font-medium text-stone-800"
            >
              Confirm password
            </label>

            <div className="relative">
              <LockKeyhole className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-stone-400" />

              <input
                id="confirm-password"
                type={showConfirmPassword ? "text" : "password"}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                required
                disabled={isSubmitting}
                className="h-11 w-full rounded-lg border border-stone-300 pl-10 pr-11 text-sm outline-none transition focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15 disabled:opacity-60"
                placeholder="Enter your password again"
              />

              <button
                type="button"
                onClick={() => setShowConfirmPassword((value) => !value)}
                aria-label={
                  showConfirmPassword ? "Hide password" : "Show password"
                }
                className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700"
              >
                {showConfirmPassword ? (
                  <EyeOff className="size-4" />
                ) : (
                  <Eye className="size-4" />
                )}
              </button>
            </div>
          </div>

          {errorMessage && (
            <p
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm leading-relaxed text-red-700"
            >
              {errorMessage}
            </p>
          )}

          <button
            type="submit"
            disabled={
              isSubmitting ||
              !password ||
              !confirmPassword
            }
            className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-teal-800 text-sm font-semibold text-white transition hover:bg-teal-900 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                Saving password...
              </>
            ) : (
              <>
                Save password
                <ArrowRight className="size-4" />
              </>
            )}
          </button>
        </form>

        <div className="mt-6 flex items-center justify-center gap-2 text-xs text-stone-500">
          <ShieldCheck className="size-4 text-teal-700" />
          Your password is securely managed by Clerk.
        </div>
      </section>
    </main>
  );
}
