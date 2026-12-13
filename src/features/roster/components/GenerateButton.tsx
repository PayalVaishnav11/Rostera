
"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { CalendarDays, Loader2, Sparkles } from "lucide-react";
import { toast } from "sonner";

import { generateRosterAction } from "@/features/roster/actions";
import { Button } from "@/components/ui/button";

type GenerateButtonProps = {
  year: number;
  month: number;
};

export function GenerateButton({
  year,
  month,
}: GenerateButtonProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const handleGenerate = () => {
    if (pending) return;

    startTransition(async () => {
      try {
        const result = await generateRosterAction(year, month);

        toast.success("Roster generated successfully", {
          description: `${result.hardConflicts} hard gaps and ${result.softConflicts} soft notes detected.`,
        });

        router.refresh();
      } catch (error) {
        toast.error("Unable to generate roster", {
          description:
            error instanceof Error
              ? error.message
              : "Something went wrong. Please try again.",
        });
      }
    });
  };

  return (
    <Button
      type="button"
      onClick={handleGenerate}
      disabled={pending}
      className="gap-2"
    >
      {pending ? (
        <>
          <Loader2 className="size-4 animate-spin" />
          Generating roster...
        </>
      ) : (
        <>
          <Sparkles className="size-4" />
          Generate monthly roster
        </>
      )}
    </Button>
  );
}
