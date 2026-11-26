"use client";

import type { DayStatus } from "@prisma/client";
import { useTransition } from "react";
import { updateDayAction } from "@/app/actions";
import { StatusBadge } from "./StatusBadge";

const OPTIONS: DayStatus[] = [
  "WORKING",
  "WEEKLY_OFF",
  "LEAVE",
  "COMP_OFF",
  "HOLIDAY",
  "UNAVAILABLE",
];

export function DayEditForm({
  year,
  month,
  employeeId,
  date,
  status,
  hasGap,
}: {
  year: number;
  month: number;
  employeeId: string;
  date: string;
  status: DayStatus;
  hasGap: boolean;
}) {
  const [pending, startTransition] = useTransition();

  return (
    <form
      className={`relative inline-block ${pending ? "opacity-50" : ""}`}
      action={(fd) => {
        startTransition(() => {
          void updateDayAction(fd);
        });
      }}
    >
      <input type="hidden" name="year" value={year} />
      <input type="hidden" name="month" value={month} />
      <input type="hidden" name="employeeId" value={employeeId} />
      <input type="hidden" name="date" value={date} />
      <label className="sr-only" htmlFor={`${employeeId}-${date}`}>
        Status for {date}
      </label>
      <div className="group relative">
        <StatusBadge status={status} hasGap={hasGap} title={`${date}: ${status}`} />
        <select
          id={`${employeeId}-${date}`}
          name="status"
          defaultValue={status}
          onChange={(e) => e.currentTarget.form?.requestSubmit()}
          className="absolute inset-0 cursor-pointer opacity-0"
        >
          {OPTIONS.map((opt) => (
            <option key={opt} value={opt}>
              {opt}
            </option>
          ))}
        </select>
      </div>
    </form>
  );
}
