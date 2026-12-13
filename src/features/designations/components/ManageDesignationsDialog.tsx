
"use client";

import { useMemo, useState } from "react";
import { Search, Pencil, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import { SetupActionForm } from "@/components/forms/SetupActionForm";

import {
  updateDesignationAction,
  deactivateDesignationAction,
  reactivateDesignationAction,
} from "@/features/designations/actions";

type Designation = {
  id: string;
  name: string;
  isActive: boolean;
  _count: {
    employees: number;
  };
};

type ManageDesignationsDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  designations: Designation[];
};

const inputClass =
  "min-w-0 w-full rounded-lg border border-stone-200 bg-white px-3 py-2 text-sm text-stone-800 outline-none transition focus:border-teal-700 focus:ring-2 focus:ring-teal-700/10";

const buttonClass =
  "inline-flex min-h-9 items-center justify-center rounded-lg bg-stone-900 px-3 py-2 text-xs font-semibold text-white transition hover:bg-stone-700 disabled:cursor-wait disabled:opacity-60";

export function ManageDesignationsDialog({
  open,
  onOpenChange,
  designations,
}: ManageDesignationsDialogProps) {
  const [query, setQuery] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);

  const filteredDesignations = useMemo(() => {
    const normalized = query.trim().toLowerCase();

    return designations.filter((designation) =>
      designation.name.toLowerCase().includes(normalized),
    );
  }, [designations, query]);

  function handleOpenChange(nextOpen: boolean) {
    onOpenChange(nextOpen);

    if (!nextOpen) {
      setQuery("");
      setEditingId(null);
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="flex max-h-[85vh] flex-col gap-0 overflow-hidden p-0 sm:max-w-2xl">
        <DialogHeader className="border-b border-stone-100 px-6 py-5 text-left">
          <DialogTitle className="text-lg font-semibold text-stone-900">
            Manage Designations
          </DialogTitle>

          <DialogDescription className="text-sm text-stone-500">
            Search, rename and manage employee designations in your workspace.
          </DialogDescription>
        </DialogHeader>

        <div className="flex min-h-0 flex-col">
          <div className="border-b border-stone-100 px-6 py-4">
            <label className="relative block">
              <span className="sr-only">Search designations</span>

              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-stone-400" />

              <Input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search designations..."
                className="h-10 rounded-lg pl-9 pr-9"
              />

              {query && (
                <button
                  type="button"
                  aria-label="Clear search"
                  onClick={() => setQuery("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700"
                >
                  <X className="size-4" />
                </button>
              )}
            </label>

            <div className="mt-3 flex items-center justify-between">
              <p className="text-sm font-semibold text-stone-800">
                All designations
              </p>

              <span className="text-xs text-stone-500">
                {filteredDesignations.length} of {designations.length}
              </span>
            </div>
          </div>

          <div className="min-h-0 space-y-2 overflow-y-auto px-6 py-4">
            {filteredDesignations.length === 0 ? (
              <div className="rounded-xl border border-dashed border-stone-300 px-4 py-10 text-center">
                <p className="text-sm font-medium text-stone-700">
                  No designations found
                </p>
                <p className="mt-1 text-xs text-stone-500">
                  Try another search term.
                </p>
              </div>
            ) : (
              filteredDesignations.map((designation) => {
                const isEditing = editingId === designation.id;

                return (
                  
                    <div
                    key={designation.id}
                    className="rounded-xl border border-stone-200 px-4 py-3"
                    >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        {/* Designation name / Rename form */}
                        <div className="min-w-0 flex-1">
                        {isEditing ? (
                            <SetupActionForm
                            action={updateDesignationAction}
                            successMessage="Designation updated successfully."
                            submitLabel="Save"
                            onSuccess={() => setEditingId(null)}
                            className="grid gap-2 sm:grid-cols-[1fr_auto]"
                            buttonClassName={buttonClass}
                            >
                            <input
                                type="hidden"
                                name="designationId"
                                value={designation.id}
                            />

                            <Input
                                name="name"
                                required
                                maxLength={120}
                                defaultValue={designation.name}
                                className="h-9 rounded-lg"
                            />
                            </SetupActionForm>
                        ) : (
                            <>
                            <p className="truncate text-sm font-semibold text-stone-900">
                                {designation.name}
                            </p>

                            <p className="mt-1 text-xs text-stone-500">
                                {designation._count.employees}{" "}
                                {designation._count.employees === 1
                                ? "employee"
                                : "employees"}
                            </p>
                            </>
                        )}
                        </div>

                        {/* Status and actions */}
                        <div className="flex shrink-0 items-center gap-2">
                        <span
                            className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                            designation.isActive
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-stone-100 text-stone-600"
                            }`}
                        >
                            {designation.isActive ? "Active" : "Inactive"}
                        </span>

                        {!isEditing && (
                            <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setEditingId(designation.id)}
                            className="h-8"
                            >
                            <Pencil className="mr-1.5 size-3.5" />
                            Rename
                            </Button>
                        )}

                        {isEditing && (
                            <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setEditingId(null)}
                            className="h-8"
                            >
                            Cancel
                            </Button>
                        )}

                        {/* Deactivate / Reactivate */}
                        {designation.isActive ? (
                            <SetupActionForm
                            action={deactivateDesignationAction}
                            successMessage="Designation deactivated."
                            submitLabel="Deactivate"
                            showSubmitIcon={false}
                            footerClassName="!static !border-0 !bg-transparent !p-0"
                            className="flex"
                            buttonClassName="h-8 rounded-lg border border-rose-200 px-3 text-xs font-medium text-rose-700 transition hover:bg-rose-50 disabled:opacity-50"
                            >
                            <input
                                type="hidden"
                                name="designationId"
                                value={designation.id}
                            />
                            </SetupActionForm>
                        ) : (
                            <SetupActionForm
                            action={reactivateDesignationAction}
                            successMessage="Designation reactivated."
                            submitLabel="Reactivate"
                            showSubmitIcon={false}
                            footerClassName="!static !border-0 !bg-transparent !p-0"
                            className="flex"
                            buttonClassName="h-8 rounded-lg bg-stone-900 px-3 text-xs font-medium text-white transition hover:bg-stone-700 disabled:opacity-50"
                            >
                            <input
                                type="hidden"
                                name="designationId"
                                value={designation.id}
                            />
                            </SetupActionForm>
                        )}
                        </div>
                    </div>
                    </div>

                );
              })
            )}
          </div>

          <div className="flex justify-end border-t border-stone-100 px-6 py-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => handleOpenChange(false)}
            >
              Close
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
