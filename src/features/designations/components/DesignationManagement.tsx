
"use client";

import { useState } from "react";

import { Plus, Settings2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { SetupActionForm } from "@/components/forms/SetupActionForm";

import { createDesignationAction } from "@/features/designations/actions";
import { ManageDesignationsDialog } from "./ManageDesignationsDialog";

type Designation = {
  id: string;
  name: string;
  isActive: boolean;
  _count: {
    employees: number;
  };
};

type DesignationManagementProps = {
  designations: Designation[];
};

export function DesignationManagement({
  designations,
}: DesignationManagementProps) {
  const [dialogOpen, setDialogOpen] = useState(false);

  const activeCount = designations.filter(
    (designation) => designation.isActive,
  ).length;

  const inputClass =
    "min-w-0 w-full rounded-lg border border-stone-200 bg-white px-3 py-2 text-sm text-stone-800 outline-none transition focus:border-teal-700 focus:ring-2 focus:ring-teal-700/10";

  const buttonClass =
    "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-stone-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-stone-700 disabled:cursor-wait disabled:opacity-60";

  return (
    <>
      <section className="space-y-5 rounded-2xl border border-stone-200 bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-stone-900">
              Designation Management
            </h3>

            <p className="mt-1 text-sm text-stone-500">
              Manage employee designations for your workspace.
            </p>
          </div>

          <Button
            type="button"
            variant="outline"
            onClick={() => setDialogOpen(true)}
            className="h-9 gap-2 rounded-lg border-stone-200"
          >
            <Settings2 className="size-4" />
            Manage designations

            <span className="rounded-md bg-teal-50 px-2 py-1 text-xs font-semibold text-teal-800">
              {activeCount} active
            </span>
          </Button>
        </div>

        {/* Add designation */}
        <div className="rounded-xl bg-stone-50 p-4">
          <p className="mb-3 text-sm font-semibold text-stone-800">
            Add new designation
          </p>

          <SetupActionForm
            action={createDesignationAction}
            successMessage="Designation created successfully."
            submitLabel="Add designation"
            className="grid gap-3 sm:grid-cols-[1fr_auto]"
            buttonClassName={buttonClass}
          >
            <input
              name="name"
              required
              maxLength={120}
              placeholder="e.g. Senior Associate"
              className={inputClass}
            />

            <Plus className="hidden" />
          </SetupActionForm>
        </div>
      </section>

      <ManageDesignationsDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        designations={designations}
      />
    </>
  );
}
