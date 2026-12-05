"use client";

import type { ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { ArrowRight, CheckCircle2, LoaderCircle } from "lucide-react";

type SetupAction = (formData: FormData) => Promise<void>;

export function SetupActionForm({
    action,
    successMessage,
    submitLabel,
    children,
    className,
    buttonClassName,
}: {
    action: SetupAction;
    successMessage: string;
    submitLabel: string;
    children: ReactNode;
    className?: string;
    buttonClassName?: string;
}) {
    const router = useRouter();
    const formRef = useRef<HTMLFormElement>(null);
    const [pending, startTransition] = useTransition();
    const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);

    function submit(formData: FormData) {
        setFeedback(null);
        startTransition(async () => {
            try {
                await action(formData);
                setFeedback({ type: "success", text: successMessage });
                formRef.current?.reset();
                router.refresh();
            } catch (error) {
                setFeedback({
                    type: "error",
                    text: error instanceof Error ? error.message : "Could not save this change.",
                });
            }
        });
    }

    return (
        <form ref={formRef} action={submit} className={className}>
            {children}
            <button
                type="submit"
                disabled={pending}
                className={buttonClassName ?? "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-stone-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-stone-800 disabled:cursor-wait disabled:opacity-60"}
            >
                {pending ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />}
                {pending ? "Saving…" : submitLabel}
            </button>
            {feedback && (
                <p role="status" className={`mt-2 flex items-center gap-1.5 text-xs ${feedback.type === "success" ? "text-emerald-700" : "text-rose-700"}`}>
                    {feedback.type === "success" && <CheckCircle2 className="h-3.5 w-3.5" />}
                    {feedback.text}
                </p>
            )}
        </form>
    );
}
