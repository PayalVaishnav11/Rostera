
"use client";

import type { ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { ArrowRight, CheckCircle2, LoaderCircle } from "lucide-react";

type SetupAction = (formData: FormData) => Promise<unknown>;

type SetupActionFormProps = {
  action: SetupAction;
  successMessage: string;
  submitLabel: string;
  children: ReactNode;
  className?: string;
  buttonClassName?: string;
  secondaryAction?: ReactNode;
  showSubmitIcon?: boolean;
  footerClassName?: string;
  submitIcon?: ReactNode;
  onSuccess?: () => void;
};

export function SetupActionForm({
  action,
  successMessage,
  submitLabel,
  children,
  className,
  buttonClassName,
  secondaryAction,
  showSubmitIcon = true,
  footerClassName,
  submitIcon,
  onSuccess,
}: SetupActionFormProps) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);

  const [pending, startTransition] = useTransition();
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  function submit(formData: FormData) {
    setFeedback(null);

    startTransition(async () => {
      try {
        await action(formData);

        formRef.current?.reset();
        setFeedback({
          type: "success",
          text: successMessage,
        });

        router.refresh();
        onSuccess?.();
      } catch (error) {
        setFeedback({
          type: "error",
          text:
            error instanceof Error
              ? error.message
              : "Could not save this change.",
        });
      }
    });
  }

  return (
    <form
      ref={formRef}
      action={submit}
      className={`${className ?? ""} flex-wrap`}
    >
      {children}

      <div className={
        footerClassName ??
        "sticky bottom-0 z-10 flex items-center justify-end gap-3 border-t border-border bg-background px-6 py-4"
      }>
        {secondaryAction}

        <button
          type="submit"
          disabled={pending}
          className={
            buttonClassName ??
            "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-stone-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-stone-800 disabled:cursor-wait disabled:opacity-60"
          }
        >
          {pending ? (
              <LoaderCircle className="size-4 animate-spin" />
            ) : showSubmitIcon ? (
              submitIcon ?? <ArrowRight className="size-4" />
            ) : null
          }
          <span>{pending ? "Saving..." : submitLabel}</span>
          
        </button>
      </div>

      {feedback && (
        <p
          role="status"
          className={`mt-2 w-full basis-full flex items-center gap-1.5 text-xs ${
            feedback.type === "success"
              ? "text-emerald-700"
              : "text-rose-700"
          }`}
        >
          {feedback.type === "success" && (
            <CheckCircle2 className="size-3.5" />
          )}
          {feedback.text}
        </p>
      )}
    </form>
  );
}
