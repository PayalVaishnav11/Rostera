
import {
  CalendarDays,
  Clock3,
} from "lucide-react";

import {
  createHolidayAction,
  syncIndiaHolidaysAction,
} from "@/features/holidays/actions";

import { createLeaveAction } from "@/features/leaves/actions";

import { SetupActionForm } from "@/components/forms/SetupActionForm";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";

import { SetupSection } from "@/features/setup/components/shared/SetupSection";
import { EmptyState } from "@/features/setup/components/shared/EmptyState";

import type { SetupProps } from "@/features/setup/types/setup.types";

type AvailabilitySectionProps = Pick<
  SetupProps,
  "section" | "employees" | "holidays" | "leaves"
>;

const selectClass =
  "h-9 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground outline-none transition focus-visible:ring-2 focus-visible:ring-ring";

const darkButtonClass =
  "inline-flex min-h-9 items-center justify-center gap-2 self-end rounded-lg bg-stone-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-stone-800 disabled:cursor-wait disabled:opacity-60";

export function AvailabilitySection({
  section,
  employees,
  holidays,
  leaves,
}: AvailabilitySectionProps) {
  return (
    <div className="space-y-5">
      {(!section || section === "holidays") && (
        <SetupSection
          title="Public holidays"
          eyebrow="Operating calendar"
          description="Sync national holidays, then add regional or company-specific closures."
          id="holidays"
        >
          <div className="mb-4 rounded-xl border border-teal-100 bg-teal-50/60 p-4">
            <div className="mb-3 flex items-center gap-2">
              <CalendarDays className="size-4 text-teal-800" />
              <h3 className="text-sm font-semibold text-teal-900">
                India holiday calendar
              </h3>
            </div>

            <SetupActionForm
              action={syncIndiaHolidaysAction}
              successMessage="India holiday calendar synced."
              submitLabel="Sync India holidays"
              className="flex flex-wrap items-end gap-3"
              buttonClassName="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-teal-800 px-4 py-2 text-sm font-semibold text-white transition hover:bg-teal-900 disabled:opacity-60"
            >
              <label className="text-xs font-medium text-stone-700">
                Holiday year
                <Input
                  type="number"
                  name="year"
                  min={2000}
                  max={2100}
                  defaultValue={new Date().getFullYear()}
                  className="mt-1 w-32 bg-white"
                />
              </label>
            </SetupActionForm>
          </div>

          <SetupActionForm
            action={createHolidayAction}
            successMessage="Holiday saved to the operating calendar."
            submitLabel="Add holiday"
            className="mb-4 grid gap-3 sm:grid-cols-[1fr_1.5fr_auto]"
            buttonClassName={darkButtonClass}
          >
            <Input
              type="date"
              name="date"
              required
              aria-label="Holiday date"
            />

            <Input
              name="name"
              required
              placeholder="Regional or company holiday name"
            />
          </SetupActionForm>

          <ul className="max-h-[380px] divide-y divide-stone-100 overflow-auto rounded-xl border border-stone-200">
            {holidays.map((holiday) => (
              <li
                key={holiday.id}
                className="flex items-center gap-3 px-4 py-3 transition hover:bg-stone-50/70"
              >
                <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-amber-50 text-xs font-bold text-amber-900">
                  {Number(holiday.date.slice(-2))}
                </span>

                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-stone-900">
                    {holiday.name}
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {holiday.date}
                  </p>
                </div>

                <Badge variant="secondary">Public</Badge>
              </li>
            ))}

            {holidays.length === 0 && (
              <li className="px-4 py-10 text-center text-sm text-muted-foreground">
                No holidays configured for this year yet.
              </li>
            )}
          </ul>
        </SetupSection>
      )}

      {section === "leave" && (
        <SetupSection
          title="Planned leave / comp-off"
          eyebrow="Availability"
          description="Record a known employee absence so roster generation can treat them as unavailable."
          id="leave"
        >
          {employees.length === 0 ? (
            <EmptyState
              title="No employees available"
              description="Add employees before recording availability."
            />
          ) : (
            <SetupActionForm
              action={createLeaveAction}
              successMessage="Availability record saved."
              submitLabel="Save availability"
              className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-[1.2fr_1fr_1fr_1.5fr_auto]"
              buttonClassName={darkButtonClass}
            >
              <select
                name="employeeId"
                required
                aria-label="Employee"
                className={selectClass}
              >
                {employees.map((employee) => (
                  <option key={employee.id} value={employee.id}>
                    {employee.name}
                  </option>
                ))}
              </select>

              <Input
                type="date"
                name="date"
                required
                aria-label="Date"
              />

              <select
                name="kind"
                aria-label="Availability type"
                className={selectClass}
                defaultValue="LEAVE"
              >
                <option value="LEAVE">Leave</option>
                <option value="COMP_OFF">Comp-off</option>
                <option value="UNAVAILABLE">Unavailable</option>
              </select>

              <Input
                name="note"
                placeholder="Note (optional)"
              />
            </SetupActionForm>
          )}

          <ul className="max-h-[380px] divide-y divide-stone-100 overflow-auto rounded-xl border border-stone-200">
            {leaves.map((leave) => (
              <li
                key={leave.id}
                className="flex items-center gap-3 px-4 py-3 transition hover:bg-stone-50/70"
              >
                <span
                  className={`grid size-10 shrink-0 place-items-center rounded-lg ${
                    leave.kind === "LEAVE"
                      ? "bg-rose-50 text-rose-800"
                      : leave.kind === "COMP_OFF"
                        ? "bg-amber-50 text-amber-900"
                        : "bg-stone-100 text-stone-700"
                  }`}
                >
                  <Clock3 className="size-4" />
                </span>

                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-stone-900">
                    {leave.employee.name} · {leave.kind.replaceAll("_", " ")}
                  </p>

                  <p className="mt-0.5 truncate text-xs text-muted-foreground">
                    {leave.date}
                    {leave.note ? ` · ${leave.note}` : ""}
                  </p>
                </div>

                <Badge
                  variant="outline"
                  className={
                    leave.kind === "LEAVE"
                      ? "border-rose-200 text-rose-800"
                      : leave.kind === "COMP_OFF"
                        ? "border-amber-200 text-amber-900"
                        : ""
                  }
                >
                  {leave.kind.replaceAll("_", " ")}
                </Badge>
              </li>
            ))}

            {leaves.length === 0 && (
              <li className="px-4 py-10 text-center text-sm text-muted-foreground">
                No availability records yet.
              </li>
            )}
          </ul>
        </SetupSection>
      )}
    </div>
  );
}
