import type { RosterConflict } from "@prisma/client";

export function ConflictPanel({ conflicts }: { conflicts: RosterConflict[] }) {
  const hard = conflicts.filter((c) => c.severity === "HARD");
  const soft = conflicts.filter((c) => c.severity === "SOFT");

  if (conflicts.length === 0) {
    return (
      <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-6 text-center">
        <div className="mx-auto grid h-10 w-10 place-items-center rounded-full bg-emerald-100 text-lg text-emerald-700">
          ✓
        </div>
        <h3 className="mt-3 font-semibold text-emerald-950">
          Coverage is complete
        </h3>
        <p className="mt-1 text-sm text-emerald-800">
          Every required brand-process has enough assigned availability.
        </p>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-5 grid gap-3 sm:grid-cols-3">
        <SummaryCard label="Hard gaps" value={hard.length} tone="rose" />
        <SummaryCard label="Soft notes" value={soft.length} tone="amber" />
        <SummaryCard
          label="Requires review"
          value={hard.length > 0 ? "Yes" : "No"}
          tone="stone"
        />
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.35fr)_minmax(280px,.65fr)]">
        <section className="overflow-hidden rounded-xl border border-rose-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-rose-100 bg-rose-50 px-4 py-3">
            <h3 className="text-sm font-semibold text-rose-950">
              Hard conflicts
            </h3>
            <span className="rounded-full bg-rose-100 px-2 py-1 text-xs font-semibold text-rose-800">
              {hard.length}
            </span>
          </div>
          {hard.length === 0 ? (
            <div className="p-6 text-sm text-stone-500">
              No hard coverage gaps.
            </div>
          ) : (
            <div className="max-h-130 divide-y divide-stone-100 overflow-y-auto">
              {hard.map((c) => (
                <article key={c.id} className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wide text-rose-700">
                        {c.date}
                      </p>
                      <h4 className="mt-1 font-semibold text-stone-900">
                        {c.brandName} · {c.processName}
                      </h4>
                    </div>
                    <span className="rounded-md bg-stone-100 px-2 py-1 text-xs font-semibold text-stone-700">
                      {c.availableStaff}/{c.requiredStaff}
                    </span>
                  </div>
                  <p className="mt-2 text-sm leading-relaxed text-stone-700">
                    {c.message}
                  </p>
                  {c.backupSuggestion && (
                    <div className="mt-3 rounded-lg bg-teal-50 px-3 py-2 text-xs text-teal-900">
                      <span className="font-semibold">Suggested backups:</span>{" "}
                      {c.backupSuggestion}
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </section>

        <section className="overflow-hidden rounded-xl border border-amber-200 bg-white shadow-sm">
          <div className="flex items-center justify-between border-b border-amber-100 bg-amber-50 px-4 py-3">
            <h3 className="text-sm font-semibold text-amber-950">
              Soft preferences
            </h3>
            <span className="rounded-full bg-amber-100 px-2 py-1 text-xs font-semibold text-amber-800">
              {soft.length}
            </span>
          </div>
          {soft.length === 0 ? (
            <div className="p-6 text-sm text-stone-500">No preference notes.</div>
          ) : (
            <div className="max-h-130 divide-y divide-stone-100 overflow-y-auto">
              {soft.slice(0, 60).map((c) => (
                <article key={c.id} className="px-4 py-3 text-sm">
                  <p className="font-medium text-stone-800">{c.date}</p>
                  <p className="mt-1 text-xs leading-relaxed text-stone-600">
                    {c.message}
                  </p>
                </article>
              ))}
              {soft.length > 60 && (
                <div className="px-4 py-3 text-xs text-stone-500">
                  +{soft.length - 60} more notes
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function SummaryCard({
  label,
  value,
  tone,
}: {
  label: string;
  value: number | string;
  tone: "rose" | "amber" | "stone";
}) {
  const styles = {
    rose: "border-rose-200 bg-rose-50 text-rose-800",
    amber: "border-amber-200 bg-amber-50 text-amber-800",
    stone: "border-stone-200 bg-white text-stone-800",
  };
  return (
    <div className={`rounded-xl border px-4 py-3 ${styles[tone]}`}>
      <p className="text-xs font-medium uppercase tracking-wide opacity-70">
        {label}
      </p>
      <p className="mt-1 text-2xl font-semibold">{value}</p>
    </div>
  );
}
