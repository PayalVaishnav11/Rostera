
"use client";

import { useState } from "react";
import { Settings2 } from "lucide-react";

import { createBrandAction } from "@/features/brands/actions";
import { createProcessAction } from "@/features/processes/actions";
import { ManageBrandsDialog } from "@/features/brands/components/ManageBrandsDialog";
import { ManageProcessesDialog } from "@/features/processes/components/ManageProcessesDialog";

import { SetupActionForm } from "@/components/forms/SetupActionForm";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Plus } from "lucide-react";
import { SetupSection } from "@/features/setup/components/shared/SetupSection";

import type {
  SetupBrand,
  SetupProcess,
} from "@/features/setup/types/setup.types";

type BrandProcessCatalogProps = {
  brands: SetupBrand[];
  processes: SetupProcess[];
};

const darkButtonClass =
  "inline-flex min-h-9 items-center justify-center gap-2 self-end rounded-lg bg-stone-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-stone-800 disabled:cursor-not-allowed disabled:opacity-60";

export function BrandProcessCatalog({
  brands,
  processes,
}: BrandProcessCatalogProps) {
  const [manageBrandsOpen, setManageBrandsOpen] = useState(false);
  const [manageProcessesOpen, setManageProcessesOpen] = useState(false);

  const activeBrandCount = brands.filter(
    (brand) => brand.isActive,
  ).length;

  const activeProcesses = processes.filter(
    (process) => process.isActive,
  );

  return (
    <>
      <div className="grid gap-4 xl:grid-cols-2">
        {/* BRAND MANAGEMENT */}
        <SetupSection
          title="Add brand"
          eyebrow="Clients"
          description={`${activeBrandCount} active brands`}
          headerAction={
            <button
              type="button"
              onClick={() => setManageBrandsOpen(true)}
              className="inline-flex min-h-9 items-center justify-center gap-2 rounded-lg border border-stone-200 bg-white px-3 py-2 text-xs font-semibold text-stone-800 transition hover:bg-stone-50"
            >
              <Settings2 className="size-4" />
              Existing Brands
              <Badge
                variant="secondary"
                className="ml-0.5 bg-teal-50 text-teal-800"
              >
                {brands.length}
              </Badge>
            </button>
          }
        >
          <SetupActionForm
            action={createBrandAction}
            successMessage="Brand added."
            submitLabel="Add brand"
            className="flex flex-wrap gap-2"
            buttonClassName={darkButtonClass}
            showSubmitIcon={true}
            submitIcon={<Plus className="size-4 shrink-0" />}
            footerClassName="!static !z-auto !flex !items-center !justify-end !gap-0 !border-0 !bg-transparent !p-0"
          >
            <Input
              name="name"
              required
              maxLength={120}
              placeholder="e.g. Northstar Goods"
              className="min-w-0 flex-1"
            />
          </SetupActionForm>
          <div className="mt-4 flex flex-wrap gap-1.5">

            {activeBrandCount === 0 && (
              <p className="text-xs text-stone-500">
                No active Brands yet.
              </p>
            )}
          </div>
        </SetupSection>

        {/* PROCESS MANAGEMENT */}
        <SetupSection
          title="Add process"
          eyebrow="Service catalog"
          description={`${activeProcesses.length} active process types`}
          headerAction={
            <button
              type="button"
              onClick={() => setManageProcessesOpen(true)}
              className="inline-flex min-h-9 items-center justify-center gap-2 rounded-lg border border-stone-200 bg-white px-3 py-2 text-xs font-semibold text-stone-800 transition hover:bg-stone-50"
            >
              <Settings2 className="size-4" />
              Existing Processes
              <Badge
                variant="secondary"
                className="ml-0.5 bg-teal-50 text-teal-800"
              >
                {processes.length}
              </Badge>
            </button>
          }
        >
          <SetupActionForm
            action={createProcessAction}
            successMessage="Process type added."
            submitLabel="Add process"
            className="flex flex-wrap gap-2"
            buttonClassName={darkButtonClass}
            showSubmitIcon={true}
            submitIcon={<Plus className="size-4 shrink-0" />}
            footerClassName="!static !z-auto !flex !items-center !justify-end !gap-0 !border-0 !bg-transparent !p-0"
          >
            <Input
              name="name"
              required
              maxLength={120}
              placeholder="e.g. Customer Support"
              className="min-w-0 flex-1"
            />

            <Input
              name="code"
              required
              maxLength={40}
              placeholder="CS"
              aria-label="Process code"
              className="w-20 uppercase"
            />
          </SetupActionForm>

          <div className="mt-4 flex flex-wrap gap-1.5">

            {activeProcesses.length === 0 && (
              <p className="text-xs text-stone-500">
                No active processes yet.
              </p>
            )}
          </div>
        </SetupSection>
      </div>

      <ManageBrandsDialog
        open={manageBrandsOpen}
        onOpenChange={setManageBrandsOpen}
        brands={brands}
      />

      <ManageProcessesDialog
        open={manageProcessesOpen}
        onOpenChange={setManageProcessesOpen}
        processes={processes}
      />
    </>
  );
}
