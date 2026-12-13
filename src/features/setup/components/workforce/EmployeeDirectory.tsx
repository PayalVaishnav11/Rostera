
"use client";

import { useMemo, useState } from "react";
import {Search,UsersRound,FilterX,X,Pencil,Plus,} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { SetupEmployee } from "../../types/setup.types";

type EmployeeDirectoryProps = {
  employees: SetupEmployee[];
  onAdd: () => void;
  onEdit: (employee: SetupEmployee) => void;
};

export function EmployeeDirectory({
  employees,
  onAdd,
  onEdit,
}: EmployeeDirectoryProps) {
  const [query, setQuery] = useState("");
  const [pod, setPod] = useState("all");

  const pods = useMemo(
    () =>
      [
        ...new Set(
          employees
            .map((employee) => employee.pod?.name ?? null)
            .filter((name): name is string => Boolean(name)),
        ),
      ].sort((a, b) => a.localeCompare(b)),
    [employees],
  );

  const normalized = query.trim().toLowerCase();

  const filtered = employees.filter((employee) => {
    const podName = employee.pod?.name ?? "";
    const role = employee.membership?.role ?? (employee.ledPods.length > 0 ? "POD_LEAD" : "EMPLOYEE");
    const matchesText =
      !normalized ||
      [
        employee.name,
        employee.email,
        employee.designation.name,
        role,
        podName,
      ].some((value) => value.toLowerCase().includes(normalized));

    const matchesPod =
      pod === "all" ||
      (pod === "unassigned"
        ? !podName
        : podName === pod);

    return matchesText && matchesPod;
  });

  const hasFilters = Boolean(query.trim()) || pod !== "all";

  function clearFilters() {
    setQuery("");
    setPod("all");
  }

   return (
    <Card className="overflow-hidden rounded-xl border-stone-200 shadow-sm">
      <div className="flex flex-col gap-4 border-b border-stone-100 px-4 py-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-teal-50 text-teal-800">
            <UsersRound className="size-5" />
          </span>

          <div>
            <h3 className="font-semibold text-stone-900">
              Employee directory
            </h3>
            <p className="mt-1 text-xs text-muted-foreground">
              {filtered.length} of {employees.length} team members
            </p>
          </div>
        </div>

        <div className="flex w-full flex-col gap-2 sm:flex-row lg:w-auto">
          <div className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row">
            <label className="relative min-w-0 flex-1 sm:min-w-48">
              <span className="sr-only">Search employees</span>

              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />

              <Input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search employees..."
                className="h-9 pl-9 pr-9"
              />

              {query && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => setQuery("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                  <X className="size-4" />
                </button>
              )}
            </label>

            <label>
              <span className="sr-only">Filter by pod</span>

              <select
                aria-label="Filter by pod"
                value={pod}
                onChange={(event) => setPod(event.target.value)}
                className="h-9 w-full rounded-md border border-input bg-background px-3 text-sm sm:w-40"
              >
                <option value="all">All pods</option>
                <option value="unassigned">Unassigned</option>

                {pods.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </label>

            {hasFilters && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={clearFilters}
                className="h-9 shrink-0 text-muted-foreground"
              >
                <FilterX className="mr-1.5 size-4" />
                Clear
              </Button>
            )}
          </div>

          <Button
            type="button"
            onClick={onAdd}
            className="h-9 shrink-0 bg-teal-800 text-white hover:bg-teal-900"
          >
            <Plus className="mr-1.5 size-4" />
            Add employee
          </Button>
        </div>
      </div>

      <CardContent className="p-0">
        <div className="max-h-[420px] overflow-auto">
          <table className="min-w-full text-left text-sm">
            <thead className="sticky top-0 z-10 bg-stone-50 text-[11px] uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-4 py-3 font-semibold">Employee</th>
                <th className="px-4 py-3 font-semibold">Designation</th>
                <th className="px-4 py-3 font-semibold">Pod</th>
                <th className="px-4 py-3 font-semibold">Role</th>
                <th className="px-4 py-3 font-semibold">Weekly off</th>
                <th className="px-4 py-3 text-right font-semibold">
                  Assignments
                </th>
                <th className="px-4 py-3 text-right font-semibold">
                  Action
                </th>
              </tr>
            </thead>

            <tbody className="divide-y divide-stone-100">
              {filtered.map((employee) => {
                const role =
                  employee.membership?.role ??
                  (employee.ledPods.length > 0
                    ? "POD_LEAD"
                    : "EMPLOYEE");

                return (
                  <tr
                    key={employee.id}
                    className="transition hover:bg-stone-50/80"
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-teal-50 text-xs font-semibold text-teal-800">
                          {initials(employee.name)}
                        </span>

                        <div className="min-w-0">
                          <p className="truncate font-medium text-stone-900">
                            {employee.name}
                          </p>
                          <p className="mt-0.5 truncate text-xs text-muted-foreground">
                            {employee.email}
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="px-4 py-3 text-stone-700">
                      {employee.designation.name}
                    </td>

                    <td className="px-4 py-3">
                      {employee.pod ? (
                        <Badge
                          variant="secondary"
                          className="border-0 bg-stone-100 font-medium text-stone-700"
                        >
                          {employee.pod.name}
                        </Badge>
                      ) : (
                        <span className="text-xs text-muted-foreground">
                          Unassigned
                        </span>
                      )}
                    </td>

                    <td className="px-4 py-3">
                      <Badge
                        variant="outline"
                        className={
                          role === "POD_LEAD"
                            ? "border-teal-200 bg-teal-50 text-teal-800"
                            : "border-stone-200 text-stone-600"
                        }
                      >
                        {role === "POD_LEAD" ? "Pod Lead" : "Employee"}
                      </Badge>
                    </td>

                    <td className="px-4 py-3 text-muted-foreground">
                      <div>
                        {employee.weeklyOffDays
                          .map(
                            (day) =>
                              day.charAt(0) +
                              day.slice(1).toLowerCase(),
                          )
                          .join(", ")}
                      </div>
                      <span className="text-xs">
                        {employee.weeklyOffPolicy === "MANDATORY"
                          ? "Mandatory"
                          : "Preferred"}
                      </span>
                    </td>

                    <td className="px-4 py-3 text-right">
                      <span className="font-medium tabular-nums text-stone-700">
                        {employee._count.assignments}
                      </span>
                    </td>

                    <td className="px-4 py-3 text-right">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => onEdit(employee)}
                        className="h-8"
                      >
                        <Pencil className="mr-1.5 size-3.5" />
                        Edit
                      </Button>
                    </td>
                  </tr>
                );
              })}

              {filtered.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-12">
                    <EmptyDirectoryState
                      title="No employees found"
                      description={
                        hasFilters
                          ? "Try changing your search or filters."
                          : "Employees will appear here once they are added to your workspace."
                      }
                      onClear={hasFilters ? clearFilters : undefined}
                    />
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );


}

function EmptyDirectoryState({
  title,
  description,
  onClear,
}: {
  title: string;
  description: string;
  onClear?: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center text-center">
      <span className="grid size-11 place-items-center rounded-xl bg-stone-100 text-stone-500">
        <Search className="size-5" />
      </span>

      <h4 className="mt-3 text-sm font-semibold text-stone-900">
        {title}
      </h4>

      <p className="mt-1 max-w-xs text-xs text-muted-foreground">
        {description}
      </p>

      {onClear && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={onClear}
          className="mt-3"
        >
          Clear filters
        </Button>
      )}
    </div>
  );
}

function initials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}
