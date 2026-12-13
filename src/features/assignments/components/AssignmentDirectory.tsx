
"use client";

import { useState } from "react";
import {
  BriefcaseBusiness,
  Search,
  UserRound,
  Trash2,
  X,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

type AssignmentRow = {
  id: string;
  employee: string;
  pod: string;
  brand: string;
  process: string;
};

type AssignmentDirectoryProps = {
  assignments: AssignmentRow[];
  removeAction: (formData: FormData) => Promise<void>;
};

export function AssignmentDirectory({
  assignments,
  removeAction,
}: AssignmentDirectoryProps) {
  const [query, setQuery] = useState("");

  const normalized = query.trim().toLowerCase();

  const filtered = assignments.filter((item) =>
    [
      item.employee,
      item.pod,
      item.brand,
      item.process,
    ].some((value) => value.toLowerCase().includes(normalized)),
  );

  const hasQuery = Boolean(query.trim());

  return (
    <Card className="overflow-hidden rounded-xl border-stone-200 shadow-sm">
      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-stone-100 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-teal-50 text-teal-800">
            <BriefcaseBusiness className="size-5" />
          </span>

          <div>
            <h3 className="font-semibold text-stone-900">
              Current assignments
            </h3>

            <p className="mt-1 text-xs text-muted-foreground">
              {filtered.length} of {assignments.length} allocations
            </p>
          </div>
        </div>

        {/* Search */}
        <label className="relative w-full sm:w-72">
          <span className="sr-only">Search assignments</span>

          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />

          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search employee, brand, process..."
            className="h-9 pl-9 pr-9"
          />

          {query && (
            <button
              type="button"
              aria-label="Clear search"
              onClick={() => setQuery("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground transition hover:text-foreground"
            >
              <X className="size-4" />
            </button>
          )}
        </label>
      </div>

      {/* Assignment list */}
      <CardContent className="p-0">
        <ul className="max-h-[440px] divide-y divide-stone-100 overflow-auto">
          {filtered.map((assignment) => (
            <li
              key={assignment.id}
              className="group flex items-center gap-3 px-4 py-3 transition hover:bg-stone-50/80"
            >
              <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-stone-100 text-stone-600">
                <BriefcaseBusiness className="size-4" />
              </span>

              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-stone-900">
                  {assignment.employee}

                  <span className="mx-1.5 text-stone-300">
                    →
                  </span>

                  {assignment.brand}

                  <span className="text-stone-500">
                    {" "}
                    / {assignment.process}
                  </span>
                </p>

                <p className="mt-1 flex items-center gap-1 text-xs text-muted-foreground">
                  <UserRound className="size-3" />
                  {assignment.pod}
                </p>
              </div>

              {/* Remove assignment */}
              <form action={removeAction} className="shrink-0">
                <input
                  type="hidden"
                  name="id"
                  value={assignment.id}
                />

                <Button
                  type="submit"
                  variant="ghost"
                  size="sm"
                  className="h-8 text-rose-700 hover:bg-rose-50 hover:text-rose-800"
                >
                  <Trash2 className="mr-1.5 size-3.5" />
                  Remove
                </Button>
              </form>
            </li>
          ))}

          {/* Empty state */}
          {filtered.length === 0 && (
            <li className="px-4 py-12">
              <div className="flex flex-col items-center justify-center text-center">
                <span className="grid size-11 place-items-center rounded-xl bg-stone-100 text-stone-500">
                  <Search className="size-5" />
                </span>

                <h4 className="mt-3 text-sm font-semibold text-stone-900">
                  No assignments found
                </h4>

                <p className="mt-1 max-w-xs text-xs text-muted-foreground">
                  {hasQuery
                    ? "Try another search term."
                    : "There are no assignments configured yet."}
                </p>

                {hasQuery && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setQuery("")}
                    className="mt-3"
                  >
                    Clear search
                  </Button>
                )}
              </div>
            </li>
          )}
        </ul>
      </CardContent>
    </Card>
  );
}
