"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { generateRosterAction } from "@/app/actions";

export function GenerateButton({
  year,
  month,
}: {
  year: number;
  month: number;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<string | null>(null);

  return (
    <div className="flex flex-wrap items-center gap-3">
      <button
        type="button"
        disabled={pending}
        onClick={() => {
          startTransition(async () => {
            const res = await generateRosterAction(year, month);
            setResult(
              `Generated. Hard gaps: ${res.hardConflicts}. Soft notes: ${res.softConflicts}.`,
            );
            router.push(`/roster?year=${year}&month=${month}`);
            router.refresh();
          });
        }}
        className="rounded bg-stone-900 px-4 py-2 text-sm font-medium text-white hover:bg-stone-800 disabled:opacity-60"
      >
        {pending ? "Generating…" : "Generate monthly roster"}
      </button>
      {result && <p className="text-sm text-stone-600">{result}</p>}
    </div>
  );
}
