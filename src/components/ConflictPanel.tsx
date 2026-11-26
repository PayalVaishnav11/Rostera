import type { RosterConflict } from "@prisma/client";

export function ConflictPanel({ conflicts }: { conflicts: RosterConflict[] }) {
  const hard = conflicts.filter((c) => c.severity === "HARD");
  const soft = conflicts.filter((c) => c.severity === "SOFT");

  if (conflicts.length === 0) {
    return (
      <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
        No conflicts. Every required brand-process day has enough coverage.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <section className="rounded-lg border border-rose-200 bg-white shadow-sm">
        <div className="border-b border-rose-100 bg-rose-50 px-4 py-2 text-sm font-semibold text-rose-950">
          Hard conflicts ({hard.length})
        </div>
        <ul className="divide-y divide-stone-100">
          {hard.length === 0 && (
            <li className="px-4 py-3 text-sm text-stone-500">None</li>
          )}
          {hard.map((c) => (
            <li key={c.id} className="px-4 py-3 text-sm">
              <div className="font-medium text-stone-900">
                {c.date} · {c.brandName} / {c.processName}
              </div>
              <p className="mt-1 text-stone-700">{c.message}</p>
              {c.backupSuggestion && (
                <p className="mt-1 text-xs text-teal-800">
                  Suggested backups: {c.backupSuggestion}
                </p>
              )}
            </li>
          ))}
        </ul>
      </section>

      <section className="rounded-lg border border-amber-200 bg-white shadow-sm">
        <div className="border-b border-amber-100 bg-amber-50 px-4 py-2 text-sm font-semibold text-amber-950">
          Soft preferences ({soft.length})
        </div>
        <ul className="max-h-64 divide-y divide-stone-100 overflow-auto">
          {soft.length === 0 && (
            <li className="px-4 py-3 text-sm text-stone-500">None</li>
          )}
          {soft.slice(0, 40).map((c) => (
            <li key={c.id} className="px-4 py-2 text-sm text-stone-700">
              <span className="font-medium text-stone-800">{c.date}:</span>{" "}
              {c.message}
            </li>
          ))}
          {soft.length > 40 && (
            <li className="px-4 py-2 text-xs text-stone-500">
              +{soft.length - 40} more soft notes
            </li>
          )}
        </ul>
      </section>
    </div>
  );
}
