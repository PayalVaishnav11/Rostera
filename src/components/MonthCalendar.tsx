import { monthDays, weekdayOf } from "@/lib/dates";

export type CalendarConflict = {
    date: string;
    severity: "HARD" | "SOFT";
};

export function MonthCalendar({
    year,
    month,
    holidays,
    conflicts,
}: {
    year: number;
    month: number;
    holidays: Array<{ date: string; name: string }>;
    conflicts: CalendarConflict[];
}) {
    const dates = monthDays(year, month);
    const firstWeekday = weekdayOf(dates[0]);
    const holidayMap = new Map(holidays.map((holiday) => [holiday.date, holiday.name]));
    const conflictMap = new Map<string, CalendarConflict[]>();

    for (const conflict of conflicts) {
        const existing = conflictMap.get(conflict.date) ?? [];
        conflictMap.set(conflict.date, [...existing, conflict]);
    }

    const cells: Array<string | null> = [
        ...Array.from({ length: firstWeekday }, () => null),
        ...dates,
    ];

    while (cells.length % 7 !== 0) cells.push(null);

    return (
        <section className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm">
            <div className="grid grid-cols-7 border-b border-stone-200 bg-stone-50 text-center text-[11px] font-semibold uppercase tracking-wide text-stone-500">
                {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
                    <div key={day} className="py-2.5">{day}</div>
                ))}
            </div>
            <div className="grid grid-cols-7">
                {cells.map((date, index) => {
                    if (!date) {
                        return <div key={`empty-${index}`} className="min-h-24 border-b border-r border-stone-100 bg-stone-50/40" />;
                    }

                    const day = Number(date.slice(-2));
                    const isSunday = weekdayOf(date) === 0;
                    const holiday = holidayMap.get(date);
                    const dayConflicts = conflictMap.get(date) ?? [];
                    const hardCount = dayConflicts.filter((item) => item.severity === "HARD").length;
                    const softCount = dayConflicts.filter((item) => item.severity === "SOFT").length;

                    return (
                        <article
                            key={date}
                            className={`min-h-24 border-b border-r border-stone-100 p-2 ${isSunday ? "bg-stone-50" : "bg-white"}`}
                        >
                            <div className="flex items-center justify-between">
                                <span className={`text-sm font-semibold ${isSunday ? "text-stone-500" : "text-stone-800"}`}>
                                    {day}
                                </span>
                                {holiday && (
                                    <span className="h-2 w-2 rounded-full bg-amber-400" title={holiday} />
                                )}
                            </div>
                            {holiday && (
                                <p className="mt-2 line-clamp-2 text-[10px] font-medium text-amber-800" title={holiday}>
                                    {holiday}
                                </p>
                            )}
                            {hardCount > 0 && (
                                <p className="mt-2 rounded-md bg-rose-50 px-1.5 py-1 text-[10px] font-semibold text-rose-700">
                                    {hardCount} hard gap{hardCount === 1 ? "" : "s"}
                                </p>
                            )}
                            {softCount > 0 && hardCount === 0 && (
                                <p className="mt-2 rounded-md bg-amber-50 px-1.5 py-1 text-[10px] font-semibold text-amber-700">
                                    {softCount} note{softCount === 1 ? "" : "s"}
                                </p>
                            )}
                        </article>
                    );
                })}
            </div>
        </section>
    );
}
