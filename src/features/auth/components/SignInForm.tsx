
"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSignIn } from "@clerk/nextjs";
import {
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  Loader2,
  LockKeyhole,
  Mail,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

export function SignInForm() {
  const { signIn, errors, fetchStatus } = useSignIn();
  const router = useRouter();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showVerification, setShowVerification] = useState(false);
  const [message, setMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const isLoading = fetchStatus === "fetching" || isSubmitting;

  async function finishSignIn() {
    await signIn.finalize({
      navigate: ({ session, decorateUrl }) => {
        if (session?.currentTask) {
          setMessage(
            "Your account requires an additional step. Please contact your administrator.",
          );
          return;
        }

        const url = decorateUrl("/");
        router.push(url);
      },
    });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setIsSubmitting(true);

    try {
      const { error } = await signIn.password({
        emailAddress: email.trim(),
        password,
      });

      if (error) {
        setMessage(
          "We couldn't sign you in with those details. Check your email and password, or create a Rostera account.",
        );
        return;
      }

      if (signIn.status === "complete") {
        await finishSignIn();
        return;
      }

      if (
        signIn.status === "needs_client_trust" ||
        signIn.status === "needs_second_factor"
      ) {
        const emailFactor = signIn.supportedSecondFactors?.find(
          (factor) => factor.strategy === "email_code",
        );

        if (emailFactor) {
          const { error: codeError } =
            await signIn.mfa.sendEmailCode();

          if (codeError) {
            setMessage(
              "We couldn't send a verification code. Please try again.",
            );
            return;
          }

          setShowVerification(true);
          return;
        }

        setMessage(
          "Your account requires another verification method. Please contact your administrator.",
        );
        return;
      }

      setMessage(
        "Your sign-in needs another step. Please try again or contact support.",
      );
    } catch {
      setMessage(
        "Something went wrong while signing in. Please try again.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleVerify(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setIsSubmitting(true);

    try {
      const { error } = await signIn.mfa.verifyEmailCode({
        code: code.trim(),
      });

      if (error) {
        setMessage(
          "That verification code is invalid or expired. Please try again.",
        );
        return;
      }

      if (signIn.status === "complete") {
        await finishSignIn();
      } else {
        setMessage("Verification is not complete. Please try again.");
      }
    } catch {
      setMessage("We couldn't verify that code. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[#f3efe7] px-4 py-10">
      <div className="pointer-events-none absolute -left-24 -top-24 size-80 rounded-full bg-teal-200/30 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 -right-24 size-80 rounded-full bg-amber-200/30 blur-3xl" />

      <div className="relative z-10 w-full max-w-md">
        <div className="mb-7 flex items-center justify-between text-sm">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-stone-600 transition hover:text-stone-900"
          >
            <ArrowLeft className="size-4" />
            Back to overview
          </Link>

          <Link
            href="/sign-up"
            className="font-semibold text-teal-800 hover:underline"
          >
            Create workspace
          </Link>
        </div>

        <section className="rounded-2xl border border-stone-200 bg-white p-7 shadow-sm sm:p-9">
          <div className="mb-7 flex flex-col items-center text-center">
            <div className="mb-4 grid size-12 place-items-center rounded-2xl bg-teal-800 text-white shadow-sm">
              <Sparkles className="size-6" />
            </div>

            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-teal-800">
              Rostera
            </p>

            <h1 className="mt-2 text-2xl font-semibold tracking-tight text-stone-900">
              {showVerification ? "Verify your sign-in" : "Welcome back"}
            </h1>

            <p className="mt-2 max-w-xs text-sm leading-relaxed text-stone-600">
              {showVerification
                ? "Enter the verification code sent to your email address."
                : "Sign in to your Rostera workspace to manage your workforce and rosters."}
            </p>
          </div>

          {showVerification ? (
            <form onSubmit={handleVerify} className="space-y-5">
              <div className="space-y-2">
                <label
                  htmlFor="verification-code"
                  className="text-sm font-medium text-stone-800"
                >
                  Verification code
                </label>

                <input
                  id="verification-code"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  value={code}
                  onChange={(event) => setCode(event.target.value)}
                  required
                  className="h-11 w-full rounded-lg border border-stone-300 px-3 text-sm outline-none transition focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15"
                  placeholder="Enter your code"
                />
              </div>

              {message && (
                <p role="alert" className="rounded-lg bg-red-50 p-3 text-sm text-red-700">
                  {message}
                </p>
              )}

              <button
                type="submit"
                disabled={isLoading || !code.trim()}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-teal-800 text-sm font-semibold text-white transition hover:bg-teal-900 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isLoading ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <>
                    Verify and continue
                    <ArrowRight className="size-4" />
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowVerification(false);
                  setCode("");
                  setMessage("");
                  signIn.reset();
                }}
                className="w-full text-sm font-medium text-stone-600 hover:text-stone-900"
              >
                Back to sign in
              </button>
            </form>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="space-y-2">
                <label
                  htmlFor="email"
                  className="text-sm font-medium text-stone-800"
                >
                  Email address
                </label>

                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-stone-400" />

                  <input
                    id="email"
                    type="email"
                    autoComplete="email"
                    autoCapitalize="none"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    required
                    className="h-11 w-full rounded-lg border border-stone-300 pl-10 pr-3 text-sm outline-none transition focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15"
                    placeholder="you@company.com"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label
                  htmlFor="password"
                  className="text-sm font-medium text-stone-800"
                >
                  Password
                </label>

                <div className="relative">
                  <LockKeyhole className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-stone-400" />

                  <input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    required
                    className="h-11 w-full rounded-lg border border-stone-300 py-2 pl-10 pr-11 text-sm outline-none transition focus:border-teal-700 focus:ring-2 focus:ring-teal-700/15"
                    placeholder="Enter your password"
                  />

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

              {message && (
                <p
                  role="alert"
                  className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm leading-relaxed text-red-700"
                >
                  {message}
                </p>
              )}

              <button
                type="submit"
                disabled={isLoading || !email.trim() || !password}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-teal-800 text-sm font-semibold text-white transition hover:bg-teal-900 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="size-4 animate-spin" />
                    Signing in...
                  </>
                ) : (
                  <>
                    Sign in
                    <ArrowRight className="size-4" />
                  </>
                )}
              </button>
            </form>
          )}

          <div className="mt-6 flex items-center justify-center gap-2 text-xs text-stone-500">
            <ShieldCheck className="size-4 text-teal-700" />
            Secure access to your Rostera workspace
          </div>
        </section>

        <p className="mt-6 text-center text-sm text-stone-600">
          Don't have an account?{" "}
          <Link
            href="/sign-up"
            className="font-semibold text-teal-800 hover:underline"
          >
            Create a workspace
          </Link>
        </p>
      </div>
    </main>
  );
}
