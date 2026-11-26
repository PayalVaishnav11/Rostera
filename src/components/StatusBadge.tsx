import type { DayStatus } from "@prisma/client";

const STYLES: Record<DayStatus, string> = {
  WORKING: "bg-emerald-100 text-emerald-900 border-emerald-200",
  WEEKLY_OFF: "bg-slate-100 text-slate-700 border-slate-200",
  LEAVE: "bg-amber-100 text-amber-900 border-amber-200",
  COMP_OFF: "bg-orange-100 text-orange-900 border-orange-200",
  HOLIDAY: "bg-sky-100 text-sky-900 border-sky-200",
  UNAVAILABLE: "bg-rose-100 text-rose-900 border-rose-200",
};

const LABELS: Record<DayStatus, string> = {
  WORKING: "W",
  WEEKLY_OFF: "Off",
  LEAVE: "L",
  COMP_OFF: "CO",
  HOLIDAY: "H",
  UNAVAILABLE: "U",
};

export function statusClass(status: DayStatus, hasGap = false): string {
  if (hasGap && status !== "WORKING") {
    return "bg-rose-200 text-rose-950 border-rose-300 ring-1 ring-rose-400";
  }
  return STYLES[status];
}

export function StatusBadge({
  status,
  hasGap = false,
  title,
}: {
  status: DayStatus;
  hasGap?: boolean;
  title?: string;
}) {
  return (
    <span
      title={title ?? status}
      className={`inline-flex min-w-8 items-center justify-center rounded border px-1.5 py-0.5 text-[11px] font-semibold ${statusClass(status, hasGap)}`}
    >
      {LABELS[status]}
    </span>
  );
}
