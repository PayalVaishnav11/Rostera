
"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  CalendarDays,
  Check,
  Pencil,
  Search,
  SlidersHorizontal,
  Trash2,
  Users,
  Workflow,
  X,
} from "lucide-react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";

import {
  updateBrandProcessAction,
  deleteBrandProcessAction,
} from "@/features/coverage/actions";

import type { SetupProps } from "@/features/setup/types/setup.types";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

type CoverageRulesTableProps = Pick<SetupProps, "brandProcesses">;

type CalendarType =
  | "ALWAYS_ON"
  | "HOLIDAYS_OFF"
  | "SUNDAY_AND_HOLIDAYS_OFF";

type EditValues = {
  calendarType: CalendarType;
  minStaff: number;
};

const calendarLabels: Record<CalendarType, string> = {
  ALWAYS_ON: "Every day · 365 days",
  HOLIDAYS_OFF: "Holidays off",
  SUNDAY_AND_HOLIDAYS_OFF: "Sundays & holidays off",
};

const calendarOptions: {
  value: CalendarType;
  label: string;
}[] = [
  { value: "ALWAYS_ON", label: "Every day (365 days)" },
  { value: "HOLIDAYS_OFF", label: "Holidays off" },
  {
    value: "SUNDAY_AND_HOLIDAYS_OFF",
    label: "Sundays and holidays off",
  },
];

const selectClass =
  "h-9 w-full rounded-lg border border-stone-200 bg-white px-3 text-sm text-stone-700 outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-700/10";

export function CoverageRulesTable({
  brandProcesses,
}: CoverageRulesTableProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  const [query, setQuery] = useState("");
  const [selectedBrand, setSelectedBrand] = useState("all");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(
    null,
  );

  const [editValues, setEditValues] = useState<EditValues>({
    calendarType: "SUNDAY_AND_HOLIDAYS_OFF",
    minStaff: 1,
  });

  const brandOptions = useMemo(
    () =>
      Array.from(
        new Map(
          brandProcesses.map((rule) => [
            rule.brand.id,
            {
              id: rule.brand.id,
              name: rule.brand.name,
            },
          ]),
        ).values(),
      ).sort((a, b) => a.name.localeCompare(b.name)),
    [brandProcesses],
  );

  const filteredRules = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();

    return brandProcesses.filter((rule) => {
      const matchesBrand =
        selectedBrand === "all" ||
        rule.brand.id === selectedBrand;

      const matchesSearch =
        !normalizedQuery ||
        [
          rule.brand.name,
          rule.process.name,
          rule.process.code,
        ].some((value) =>
          value.toLowerCase().includes(normalizedQuery),
        );

      return matchesBrand && matchesSearch;
    });
  }, [brandProcesses, query, selectedBrand]);

  function startEditing(rule: (typeof brandProcesses)[number]) {
    setEditingId(rule.id);
    setConfirmDeleteId(null);

    setEditValues({
      calendarType: rule.calendarType as CalendarType,
      minStaff: rule.minStaff,
    });
  }

  function cancelEditing() {
    setEditingId(null);
  }

  function saveChanges(brandProcessId: string) {
    if (
      !Number.isInteger(editValues.minStaff) ||
      editValues.minStaff < 1 ||
      editValues.minStaff > 1000
    ) {
      toast.error("Minimum staff must be between 1 and 1000.");
      return;
    }

    const formData = new FormData();
    formData.set("brandProcessId", brandProcessId);
    formData.set("calendarType", editValues.calendarType);
    formData.set("minStaff", String(editValues.minStaff));

    startTransition(async () => {
      try {
        await updateBrandProcessAction(formData);

        toast.success("Coverage rule updated.");
        setEditingId(null);
        router.refresh();
      } catch (error) {
        toast.error(
          error instanceof Error
            ? error.message
            : "Could not update coverage rule.",
        );
      }
    });
  }

  function deleteRule(brandProcessId: string) {
    const formData = new FormData();
    formData.set("brandProcessId", brandProcessId);

    startTransition(async () => {
      try {
        await deleteBrandProcessAction(formData);

        toast.success("Coverage rule deleted.");
        setConfirmDeleteId(null);
        router.refresh();
      } catch (error) {
        toast.error(
          error instanceof Error
            ? error.message
            : "Could not delete coverage rule.",
        );
      }
    });
  }

  return (
    <section className="overflow-hidden rounded-xl border border-stone-200 bg-white">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-100 px-5 py-4">
        <div>
          <h3 className="text-sm font-semibold text-stone-900">
            Configured rules
          </h3>
          <p className="mt-1 text-xs text-stone-500">
            Manage brand-level operating calendars and staffing requirements.
          </p>
        </div>

        <Badge
          variant="secondary"
          className="border-0 bg-teal-50 px-3 py-1 text-teal-800"
        >
          {filteredRules.length}{" "}
          {filteredRules.length === 1 ? "rule" : "rules"}
        </Badge>
      </div>

      {/* Search and filters */}
      <div className="flex flex-col gap-3 border-b border-stone-100 bg-stone-50/50 p-4 sm:flex-row sm:items-center">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-stone-400" />

          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search brand or process..."
            className="h-10 border-stone-200 bg-white pl-9 pr-9"
            aria-label="Search coverage rules"
          />

          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="Clear search"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700"
            >
              <X className="size-4" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <SlidersHorizontal className="size-4 shrink-0 text-stone-500" />

            <Select
            value={selectedBrand}
            onValueChange={(value) => setSelectedBrand(value ?? "all")}
            items={[
                { value: "all", label: "All brands" },
                ...brandOptions.map((brand) => ({
                value: brand.id,
                label: brand.name,
                })),
            ]}
            >
                <SelectTrigger className="h-10 w-[185px] bg-white">
                    <SelectValue placeholder="All brands" />
                </SelectTrigger>

                <SelectContent
                    side="bottom"
                    align="end"
                    sideOffset={4}
                    alignItemWithTrigger={false}
                >
                    <SelectItem value="all">All brands</SelectItem>

                    {brandOptions.map((brand) => (
                    <SelectItem key={brand.id} value={brand.id}>
                        {brand.name}
                    </SelectItem>
                    ))}
                </SelectContent>
            </Select>
        </div>
      </div>

      {/* Empty state */}
      {filteredRules.length === 0 ? (
        <div className="flex flex-col items-center justify-center px-5 py-12 text-center">
          <div className="flex size-12 items-center justify-center rounded-xl bg-stone-100 text-stone-500">
            <Workflow className="size-5" />
          </div>

          <h4 className="mt-4 text-sm font-semibold text-stone-800">
            {brandProcesses.length === 0
              ? "No coverage rules yet"
              : "No matching rules"}
          </h4>

          <p className="mt-1 max-w-sm text-xs leading-5 text-stone-500">
            {brandProcesses.length === 0
              ? "Create your first rule above to define the services each brand requires."
              : "Try another search term or change the selected brand filter."}
          </p>

          {(query || selectedBrand !== "all") && (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setSelectedBrand("all");
              }}
              className="mt-4 text-xs font-semibold text-teal-800 hover:text-teal-950"
            >
              Clear filters
            </button>
          )}
        </div>
      ) : (
        /* Rules table */
        <div className="max-h-[460px] overflow-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
             <thead className="sticky top-0 z-10 bg-stone-50 text-[10px] font-semibold uppercase tracking-wider text-stone-500">
              <tr>
                <th className="px-5 py-3">Brand / Process</th>
                <th className="px-5 py-3">Operating calendar</th>
                <th className="px-5 py-3">Minimum staff</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-stone-100">
              {filteredRules.map((rule) => {
                const isEditing = editingId === rule.id;
                const isConfirmingDelete =
                  confirmDeleteId === rule.id;

                return (
                  <tr
                    key={rule.id}
                    className="transition-colors hover:bg-stone-50/70"
                  >
                    {/* Brand and process together */}
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-xs font-bold text-teal-800">
                          {rule.brand.name.slice(0, 2).toUpperCase()}
                        </div>

                        <div className="min-w-0">
                          <p className="font-semibold text-stone-800">
                            {rule.brand.name}
                          </p>

                          <div className="mt-1 flex flex-wrap items-center gap-1.5">
                            <Workflow className="size-3 text-stone-400" />

                            <span className="text-xs text-stone-600">
                              {rule.process.name}
                            </span>

                            <Badge
                              variant="outline"
                              className="border-stone-200 bg-stone-50 px-1.5 py-0 text-[10px] font-medium text-stone-600"
                            >
                              {rule.process.code}
                            </Badge>
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* Operating calendar */}
                    <td className="px-5 py-4">
                      {isEditing ? (
                        <select
                          value={editValues.calendarType}
                          onChange={(event) =>
                            setEditValues((current) => ({
                              ...current,
                              calendarType: event.target.value as CalendarType,
                            }))
                          }
                          className={selectClass}
                          aria-label="Edit operating calendar"
                        >
                          {calendarOptions.map((option) => (
                            <option
                              key={option.value}
                              value={option.value}
                            >
                              {option.label}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <div className="flex items-center gap-2 text-stone-600">
                          <CalendarDays className="size-4 shrink-0 text-stone-400" />
                          <span className="text-xs">
                            {calendarLabels[
                              rule.calendarType as CalendarType
                            ] ?? rule.calendarType.replaceAll("_", " ")}
                          </span>
                        </div>
                      )}
                    </td>

                    {/* Minimum staff */}
                    <td className="px-5 py-4">
                      {isEditing ? (
                        <Input
                          type="number"
                          min={1}
                          max={1000}
                          value={editValues.minStaff}
                          onChange={(event) =>
                            setEditValues((current) => ({
                              ...current,
                              minStaff: Number(event.target.value),
                            }))
                          }
                          className="h-9 w-24 border-stone-200"
                          aria-label="Edit minimum staff"
                        />
                      ) : (
                        <span className="inline-flex items-center gap-2 rounded-lg bg-teal-50 px-3 py-2 text-xs font-semibold text-teal-800">
                          <Users className="size-3.5" />
                          {rule.minStaff}{" "}
                          {rule.minStaff === 1
                            ? "employee"
                            : "employees"}
                        </span>
                      )}
                    </td>

                    {/* Actions */}
                    <td className="px-5 py-4">
                      {isEditing ? (
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() => saveChanges(rule.id)}
                            className="inline-flex size-9 items-center justify-center rounded-lg bg-teal-800 text-white transition hover:bg-teal-900 disabled:opacity-50"
                            aria-label="Save changes"
                            title="Save changes"
                          >
                            <Check className="size-4" />
                          </button>

                          <button
                            type="button"
                            disabled={isPending}
                            onClick={cancelEditing}
                            className="inline-flex size-9 items-center justify-center rounded-lg border border-stone-200 bg-white text-stone-600 transition hover:bg-stone-100"
                            aria-label="Cancel editing"
                            title="Cancel"
                          >
                            <X className="size-4" />
                          </button>
                        </div>
                      ) : isConfirmingDelete ? (
                        <div className="flex items-center justify-end gap-2">
                          <span className="text-xs text-stone-500">
                            Delete?
                          </span>

                          <button
                            type="button"
                            disabled={isPending}
                            onClick={() => deleteRule(rule.id)}
                            className="rounded-lg bg-red-600 px-3 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                          >
                            Confirm
                          </button>

                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="inline-flex size-9 items-center justify-center rounded-lg border border-stone-200 bg-white text-stone-600 hover:bg-stone-100"
                            aria-label="Cancel deletion"
                          >
                            <X className="size-4" />
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => startEditing(rule)}
                            className="inline-flex size-9 items-center justify-center rounded-lg border border-stone-200 bg-white text-stone-600 transition hover:border-teal-200 hover:bg-teal-50 hover:text-teal-800"
                            aria-label={`Edit ${rule.brand.name} ${rule.process.name}`}
                            title="Edit rule"
                          >
                            <Pencil className="size-4" />
                          </button>

                          <button
                            type="button"
                            onClick={() => {
                              setEditingId(null);
                              setConfirmDeleteId(rule.id);
                            }}
                            className="inline-flex size-9 items-center justify-center rounded-lg border border-stone-200 bg-white text-stone-500 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                            aria-label={`Delete ${rule.brand.name} ${rule.process.name}`}
                            title="Delete rule"
                          >
                            <Trash2 className="size-4" />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
