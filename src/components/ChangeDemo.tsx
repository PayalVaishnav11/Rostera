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
      className="flex flex-wrap items-end gap-3 rounded-lg border border-stone-200 bg-white p-4 shadow-sm"
      action={(fd) => {
        startTransition(async () => {
          await markLeaveAction(fd);
          router.refresh();
        });
      }}
    >
      <div>
        <div className="mb-1 text-sm font-semibold text-stone-900">
          Demo a change
        </div>
        <p className="mb-2 max-w-md text-xs text-stone-600">
          Mark an employee on leave after the roster is generated. The system
          revalidates coverage and lists gaps plus backup suggestions.
        </p>
      </div>
      <input type="hidden" name="year" value={year} />
      <input type="hidden" name="month" value={month} />
      <label className="text-xs text-stone-600">
        Employee
        <select
          name="employeeId"
          className="mt-1 block rounded border border-stone-300 px-2 py-1.5 text-sm"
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
      <label className="text-xs text-stone-600">
        Date
        <input
          type="date"
          name="date"
          required
          defaultValue={`${year}-${String(month).padStart(2, "0")}-20`}
          className="mt-1 block rounded border border-stone-300 px-2 py-1.5 text-sm"
        />
      </label>
      <button
        type="submit"
        disabled={pending}
        className="rounded bg-amber-700 px-3 py-2 text-sm font-medium text-white hover:bg-amber-800 disabled:opacity-60"
      >
        {pending ? "Updating…" : "Mark leave & revalidate"}
      </button>
    </form>
  );
}
