"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { markLeaveAction } from "@/app/actions";

export function ChangeDemo({
  year,
  month,
  employees,
}: {
  year: number;
  month: number;
  employees: Array<{ id: string; name: string }>;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <form
      className="rounded-xl border border-stone-200 bg-white p-5 shadow-sm"
      action={(fd) => {
        startTransition(async () => {
          await markLeaveAction(fd);
          router.refresh();
        });
      }}
    >
      <div>
        <div className="text-sm font-semibold text-stone-900">
          Record availability change
        </div>
        <p className="mt-1 max-w-xl text-sm text-stone-600">
          Mark an employee unavailable for a date, then revalidate the affected
          brand-process coverage.
        </p>
      </div>

      <input type="hidden" name="year" value={year} />
      <input type="hidden" name="month" value={month} />

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <label className="text-xs font-medium text-stone-600">
          Employee
          <select
            name="employeeId"
            className="mt-1.5 block w-full rounded-lg border border-stone-300 bg-white px-3 py-2.5 text-sm text-stone-900"
            required
            defaultValue={employees[0]?.id}
          >
            {employees.map((e) => (
              <option key={e.id} value={e.id}>
                {e.name}
              </option>
            ))}
          </select>
        </label>

        <label className="text-xs font-medium text-stone-600">
          Date
          <input
            type="date"
            name="date"
            required
            defaultValue={`${year}-${String(month).padStart(2, "0")}-20`}
            className="mt-1.5 block w-full rounded-lg border border-stone-300 bg-white px-3 py-2.5 text-sm text-stone-900"
          />
        </label>
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-stone-100 pt-4">
        <p className="text-xs text-stone-500">
          The change creates a leave record and revalidates coverage.
        </p>
        <button
          type="submit"
          disabled={pending}
          className="rounded-lg bg-amber-700 px-4 py-2.5 text-sm font-medium text-white hover:bg-amber-800 disabled:opacity-60"
        >
          {pending ? "Updating…" : "Mark leave & revalidate"}
        </button>
      </div>
    </form>
  );
}
