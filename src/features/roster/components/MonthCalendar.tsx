
import { CalendarDays, AlertTriangle, Info } from "lucide-react";

import { monthDays, weekdayOf } from "@/lib/utils/dates";

import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
} from "@/components/ui/card";

export type CalendarConflict = {
  date: string;
  severity: "HARD" | "SOFT";
};

type MonthCalendarProps = {
  year: number;
  month: number;
  holidays: Array<{ date: string; name: string }>;
  conflicts: CalendarConflict[];
};

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function MonthCalendar({
  year,
  month,
  holidays,
  conflicts,
}: MonthCalendarProps) {
  const dates = monthDays(year, month);

  if (dates.length === 0) {
    return null;
  }

  const firstWeekday = weekdayOf(dates[0]);

  const holidayMap = new Map(
    holidays.map((holiday) => [holiday.date, holiday.name]),
  );

  const conflictMap = new Map<string, CalendarConflict[]>();

  for (const conflict of conflicts) {
    const existing = conflictMap.get(conflict.date) ?? [];
    existing.push(conflict);
    conflictMap.set(conflict.date, existing);
  }

  const cells: Array<string | null> = [
    ...Array.from({ length: firstWeekday }, () => null),
    ...dates,
  ];

  while (cells.length % 7 !== 0) {
    cells.push(null);
  }

  const hardTotal = conflicts.filter(
    (conflict) => conflict.severity === "HARD",
  ).length;

  const softTotal = conflicts.filter(
    (conflict) => conflict.severity === "SOFT",
  ).length;

  const monthLabel = new Intl.DateTimeFormat("en-IN", {
    month: "long",
    year: "numeric",
  }).format(new Date(year, month - 1, 1));

  return (
    <Card className="overflow-hidden border-border/70 shadow-sm">
      {/* Calendar header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/60 px-4 py-4">
        <div className="flex items-center gap-2.5">
          <div className="flex size-9 items-center justify-center rounded-lg bg-teal-50 text-teal-700">
            <CalendarDays className="size-4" />
          </div>

          <div>
            <h3 className="text-sm font-semibold text-foreground">
              {monthLabel}
            </h3>
            <p className="text-xs text-muted-foreground">
              Monthly calendar overview
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {holidays.length > 0 && (
            <Badge
              variant="outline"
              className="border-amber-200 bg-amber-50 text-amber-800"
            >
              {holidays.length} holidays
            </Badge>
          )}

          {hardTotal > 0 && (
            <Badge variant="destructive">
              {hardTotal} hard gaps
            </Badge>
          )}

          {softTotal > 0 && (
            <Badge
              variant="outline"
              className="border-amber-200 bg-amber-50 text-amber-800"
            >
              {softTotal} notes
            </Badge>
          )}
        </div>
      </div>

      <CardContent className="p-0">
        {/* Weekday labels */}
        <div className="grid grid-cols-7 border-b border-border/60 bg-muted/40">
          {WEEKDAYS.map((day) => (
            <div
              key={day}
              className="py-2.5 text-center text-[10px] font-semibold uppercase tracking-wide text-muted-foreground sm:text-xs"
            >
              {day}
            </div>
          ))}
        </div>

        {/* Calendar days */}
        <div className="grid grid-cols-7">
          {cells.map((date, index) => {
            if (!date) {
              return (
                <div
                  key={`empty-${index}`}
                  aria-hidden="true"
                  className="min-h-20 border-b border-r border-border/50 bg-muted/20 sm:min-h-28"
                />
              );
            }

            const day = Number(date.slice(-2));
            const isSunday = weekdayOf(date) === 0;
            const holiday = holidayMap.get(date);
            const dayConflicts = conflictMap.get(date) ?? [];

            const hardCount = dayConflicts.filter(
              (item) => item.severity === "HARD",
            ).length;

            const softCount = dayConflicts.filter(
              (item) => item.severity === "SOFT",
            ).length;

            return (
              <article
                key={date}
                aria-label={[
                  date,
                  holiday ? `Holiday: ${holiday}` : "",
                  hardCount ? `${hardCount} hard conflicts` : "",
                  softCount ? `${softCount} soft notes` : "",
                ]
                  .filter(Boolean)
                  .join(". ")}
                className={`min-h-20 min-w-0 border-b border-r border-border/50 p-1.5 transition-colors sm:min-h-28 sm:p-2.5 ${
                  isSunday ? "bg-muted/30" : "bg-card"
                } ${
                  hardCount > 0
                    ? "bg-rose-50/40"
                    : holiday
                      ? "bg-amber-50/30"
                      : ""
                }`}
              >
                {/* Day number and holiday marker */}
                <div className="flex items-center justify-between gap-1">
                  <span
                    className={`flex size-6 items-center justify-center rounded-full text-xs font-semibold sm:size-7 sm:text-sm ${
                      isSunday
                        ? "text-muted-foreground"
                        : "text-foreground"
                    }`}
                  >
                    {day}
                  </span>

                  {holiday && (
                    <span
                      className="size-2 shrink-0 rounded-full bg-amber-500"
                      title={holiday}
                      aria-label="Holiday"
                    />
                  )}
                </div>

                {/* Holiday */}
                {holiday && (
                  <p
                    title={holiday}
                    className="mt-1.5 line-clamp-2 break-words text-[9px] font-medium leading-relaxed text-amber-800 sm:text-[11px]"
                  >
                    {holiday}
                  </p>
                )}

                {/* Hard conflicts */}
                {hardCount > 0 && (
                  <div className="mt-1.5 flex items-center gap-1 rounded-md bg-rose-100/80 px-1 py-1 text-[9px] font-semibold text-rose-800 sm:px-1.5 sm:text-[10px]">
                    <AlertTriangle className="size-3 shrink-0" />
                    <span className="truncate">
                      {hardCount} gap{hardCount !== 1 ? "s" : ""}
                    </span>
                  </div>
                )}

                {/* Soft conflicts */}
                {softCount > 0 && (
                  <div className="mt-1 flex items-center gap-1 rounded-md bg-amber-100/70 px-1 py-1 text-[9px] font-medium text-amber-800 sm:px-1.5 sm:text-[10px]">
                    <Info className="size-3 shrink-0" />
                    <span className="truncate">
                      {softCount} note{softCount !== 1 ? "s" : ""}
                    </span>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      </CardContent>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-border/60 bg-muted/20 px-4 py-3">
        <Legend color="bg-amber-500" label="Holiday" />
        <Legend color="bg-rose-500" label="Hard conflict" />
        <Legend color="bg-amber-400" label="Soft preference" />
        <Legend color="bg-muted-foreground/50" label="Sunday" />
      </div>
    </Card>
  );
}

function Legend({
  color,
  label,
}: {
  color: string;
  label: string;
}) {
  return (
    <div className="flex items-center gap-1.5">
      <span className={`size-2 rounded-full ${color}`} />
      <span className="text-[11px] text-muted-foreground">
        {label}
      </span>
    </div>
  );
}
