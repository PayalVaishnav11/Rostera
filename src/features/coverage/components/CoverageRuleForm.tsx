
"use client";

import { useState } from "react";
import {
  CalendarDays,
  Info,
  Minus,
  Plus,
} from "lucide-react";

import { createBrandProcessAction } from "../actions";
import { SetupActionForm } from "@/components/forms/SetupActionForm";
import { Input } from "@/components/ui/input";

import type { SetupProps } from "@/features/setup/types/setup.types";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";

type CoverageRuleFormProps = Pick<
  SetupProps,
  "brands" | "processes"
>;

const selectClass =
  "h-10 w-full rounded-lg border border-stone-200 bg-white px-3 text-sm text-stone-800 outline-none transition focus:border-teal-700 focus:ring-2 focus:ring-teal-700/10";

const fieldLabelClass = "block text-sm font-semibold text-stone-800";

const fieldDescriptionClass =
  "mt-1 min-h-10 text-xs leading-5 text-stone-500";

export function CoverageRuleForm({
  brands,
  processes,
}: CoverageRuleFormProps) {
  const [minStaff, setMinStaff] = useState(1);

  const activeBrands = brands.filter((brand) => brand.isActive);
  const activeProcesses = processes.filter((process) => process.isActive);

  const calendarOptions = [
    { value: "ALWAYS_ON", label: "Every day (365 days)" },
    { value: "HOLIDAYS_OFF", label: "Holidays off" },
    {
        value: "SUNDAY_AND_HOLIDAYS_OFF",
        label: "Sundays and holidays off",
    },
 ];

  return (
    <div className="overflow-hidden rounded-xl border border-stone-200 bg-white">
      <div className="flex items-center gap-3 border-b border-stone-100 bg-stone-50/70 px-5 py-4">
        <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-800">
          <CalendarDays className="size-5" />
        </div>

        <div>
          <h3 className="text-sm font-semibold text-stone-900">
            Configure a coverage rule
          </h3>
          <p className="mt-0.5 text-xs text-stone-500">
            Connect a brand to a service, operating calendar, and staffing
            requirement.
          </p>
        </div>
      </div>

      <SetupActionForm
        action={createBrandProcessAction}
        successMessage="Coverage rule saved successfully."
        submitLabel="Save rule"
        onSuccess={() => setMinStaff(1)}
        className="space-y-5 p-5"
        buttonClassName="inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-lg bg-teal-800 px-5 py-2 text-sm font-semibold text-white transition hover:bg-teal-900 disabled:cursor-wait disabled:opacity-60"
        footerClassName="flex flex-col gap-3 border-t border-stone-100 pt-4 sm:flex-row sm:items-center sm:justify-between"
        secondaryAction={
          <div className="flex flex-1 items-start gap-2 rounded-lg bg-teal-50/80 px-3 py-2.5 text-xs leading-5 text-teal-950">
            <Info className="mt-0.5 size-4 shrink-0 text-teal-700" />
            <p>
              This sets the default staffing requirement. You can configure
              more specific weekday or date-based staffing rules later.
            </p>
          </div>
        }
      >
        <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          <div className="min-w-0 space-y-2">
            <label htmlFor="coverage-brand" className={fieldLabelClass}>
              Brand
            </label>
            <Select
            name="brandId"
            required
            items={activeBrands.map((brand) => ({
                value: brand.id,
                label: brand.name,
            }))}
            >
                <SelectTrigger className="h-10 w-full">
                    <SelectValue placeholder="Select brand..." />
                </SelectTrigger>

                <SelectContent side="bottom" align="start">
                    {activeBrands.map((brand) => (
                    <SelectItem key={brand.id} value={brand.id}>
                        {brand.name}
                    </SelectItem>
                    ))}
                </SelectContent>
            </Select>
          </div>

          <div className="min-w-0 space-y-2">
            <label htmlFor="coverage-process" className={fieldLabelClass}>
              Process / Service
            </label>

            <Select
            name="processId"
            required
            items={activeProcesses.map((process) => ({
                value: process.id,
                label: `${process.name} (${process.code})`,
            }))}
            >
                <SelectTrigger className="h-10 w-full">
                    <SelectValue placeholder="Select process..." />
                </SelectTrigger>

                <SelectContent side="bottom" align="start">
                    {activeProcesses.map((process) => (
                    <SelectItem key={process.id} value={process.id}>
                        {process.name} ({process.code})
                    </SelectItem>
                    ))}
            </SelectContent>
            </Select>
        

          </div>

          {/* Operating calendar */}
          <div className="min-w-0 space-y-2">
                <label htmlFor="coverage-calendar" className={fieldLabelClass}>
                    Operating calendar
                </label>

                <Select
                name="calendarType"
                required
                defaultValue="SUNDAY_AND_HOLIDAYS_OFF"
                items={calendarOptions}
                >
                <SelectTrigger className="h-10 w-full">
                    <SelectValue placeholder="Select operating calendar..." />
                </SelectTrigger>

                <SelectContent side="bottom" align="start">
                    {calendarOptions.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                        {option.label}
                    </SelectItem>
                    ))}
                </SelectContent>
                </Select>
           </div>

          <div className="min-w-0 space-y-2">
            <label htmlFor="coverage-min-staff" className={fieldLabelClass}>
              Minimum staff
            </label>

            <div className="flex h-8 overflow-hidden rounded-lg border border-stone-200">
              <button
                type="button"
                aria-label="Decrease minimum staff"
                disabled={minStaff <= 1}
                onClick={() =>
                  setMinStaff((value) => Math.max(1, value - 1))
                }
                className="flex w-11 shrink-0 items-center justify-center border-r border-stone-200 text-stone-600 transition hover:bg-stone-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Minus className="size-4" />
              </button>

              <Input
                id="coverage-min-staff"
                type="number"
                min={1}
                max={500}
                required
                value={minStaff}
                onChange={(event) => {
                  const nextValue = Number(event.target.value);
                  setMinStaff(
                    Number.isFinite(nextValue)
                      ? Math.max(1, Math.min(500, nextValue))
                      : 1,
                  );
                }}
                className="h-full min-w-0 flex-1 rounded-none border-0 text-center font-semibold shadow-none focus-visible:ring-0"
                aria-label="Minimum number of employees"
              />

              <button
                type="button"
                aria-label="Increase minimum staff"
                disabled={minStaff >= 500}
                onClick={() =>
                  setMinStaff((value) => Math.min(500, value + 1))
                }
                className="flex w-11 shrink-0 items-center justify-center border-l border-stone-200 text-stone-600 transition hover:bg-stone-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Plus className="size-4" />
              </button>
            </div>

            <input type="hidden" name="minStaff" value={minStaff} />
          </div>
        </div>
      </SetupActionForm>
    </div>
  );
}
