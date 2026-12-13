
"use client";

import { useMemo, useState } from "react";
import {
  Search,
  Pencil,
  Trash2,
  Archive,
  RotateCcw,
} from "lucide-react";

import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Plus } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import { SetupActionForm } from "@/components/forms/SetupActionForm";

import {
  updateBrandAction,
  deleteBrandAction,
  archiveBrandAction,
  reactivateBrandAction,
} from "@/features/brands/actions";

import type { SetupBrand } from "@/features/setup/types/setup.types";

type ManageBrandsDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  brands: SetupBrand[];
};

export function ManageBrandsDialog({
  open,
  onOpenChange,
  brands,
}: ManageBrandsDialogProps) {
  const [search, setSearch] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);

  const filteredBrands = useMemo(() => {
    const query = search.trim().toLowerCase();

    return brands.filter((brand) =>
      brand.name.toLowerCase().includes(query)
    );
  }, [brands, search]);

  function handleOpenChange(nextOpen: boolean) {
    onOpenChange(nextOpen);

    if (!nextOpen) {
      setSearch("");
      setEditingId(null);
      setConfirmId(null);
    }
  }

  const activeCount = brands.filter((brand) => brand.isActive).length;

  const actionButtonClass =
    "inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-stone-200 px-3 text-xs font-medium text-stone-700 transition hover:bg-stone-50 disabled:opacity-60";

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        className="!w-[min(94vw,760px)] !max-w-[760px] gap-0 overflow-hidden p-0"
      >
        {/* Header */}
        <DialogHeader className="border-b border-stone-100 px-6 py-5 text-left">
          <DialogTitle className="text-lg font-semibold text-stone-900">
            Manage Brands
          </DialogTitle>

          <DialogDescription className="text-sm text-stone-500">
            Search, rename and manage brands configured in your workspace.
          </DialogDescription>
        </DialogHeader>

        {/* Search */}
        <div className="space-y-4 px-6 py-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-stone-400" />

            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search brands..."
              className="h-10 pl-9"
            />
          </div>

          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-stone-800">
              All brands
            </h3>

            <span className="text-xs text-stone-500">
              {filteredBrands.length} of {brands.length}
            </span>
          </div>
        </div>

        {/* Brand list */}
        <div className="min-h-0 max-h-[55vh] space-y-2 overflow-y-auto overflow-x-hidden px-6 pb-5">
          {filteredBrands.length === 0 ? (
            <div className="rounded-xl border border-dashed border-stone-300 px-4 py-10 text-center">
              <p className="text-sm font-medium text-stone-700">
                No brands found.
              </p>

              <p className="mt-1 text-xs text-stone-500">
                Try another search term.
              </p>
            </div>
          ) : (
            filteredBrands.map((brand) => (
              <div
                key={brand.id}
                className="flex min-w-0 flex-col gap-3 rounded-xl border border-stone-200 bg-white px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                {/* Brand name / inline editing */}
                <div className="min-w-0 flex-1">
                  {editingId === brand.id ? (
                    <SetupActionForm
                      action={updateBrandAction}
                      successMessage="Brand renamed successfully."
                      submitLabel="Save"
                      showSubmitIcon={false}
                      submitIcon={<Plus className="size-4" />}
                      className="flex w-full min-w-0 items-center gap-2"
                      footerClassName="!static !z-auto !flex !shrink-0 !items-center !justify-end !gap-0 !border-0 !bg-transparent !p-0"
                      buttonClassName="inline-flex h-9 shrink-0 items-center justify-center rounded-lg bg-stone-900 px-4 text-xs font-semibold text-white transition hover:bg-stone-800 disabled:opacity-60"
                      onSuccess={() => setEditingId(null)}
                    >
                      <input
                        type="hidden"
                        name="brandId"
                        value={brand.id}
                      />

                      <Input
                        name="name"
                        required
                        maxLength={120}
                        defaultValue={brand.name}
                        className="h-9 min-w-0 flex-1"
                        autoFocus
                      />

                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="h-9 shrink-0 rounded-lg border border-stone-200 px-3 text-xs font-medium text-stone-600 hover:bg-stone-50"
                      >
                        Cancel
                      </button>
                    </SetupActionForm>
                  ) : (
                    <>
                      <p className="break-words text-sm font-semibold text-stone-900">
                        {brand.name}
                      </p>

                      <p className="mt-1 text-xs text-stone-500">
                        {brand._count.processes} configured{" "}
                        {brand._count.processes === 1
                          ? "process"
                          : "processes"}
                      </p>
                    </>
                  )}
                </div>

                {/* Status and actions */}
                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <Badge
                    variant="outline"
                    className={
                      brand.isActive
                        ? "border-emerald-100 bg-emerald-50 text-emerald-700"
                        : "border-stone-200 bg-stone-100 text-stone-600"
                    }
                  >
                    {brand.isActive ? "Active" : "Archived"}
                  </Badge>

                  {editingId !== brand.id && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmId(null);
                          setEditingId(brand.id);
                        }}
                        className={actionButtonClass}
                      >
                        <Pencil className="size-3.5" />
                        Rename
                      </button>

                      {confirmId === brand.id ? (
                        <div className="flex items-center gap-2">
                          <SetupActionForm
                            action={
                              !brand.isActive
                                ? reactivateBrandAction
                                : brand._count.processes > 0
                                  ? archiveBrandAction
                                  : deleteBrandAction
                            }
                            successMessage={
                              !brand.isActive
                                ? "Brand reactivated."
                                : brand._count.processes > 0
                                  ? "Brand archived."
                                  : "Brand permanently deleted."
                            }
                            submitLabel={
                              !brand.isActive
                                ? "Confirm"
                                : brand._count.processes > 0
                                  ? "Confirm"
                                  : "Delete"
                            }
                            showSubmitIcon={false}
                            submitIcon={<Plus className="size-4" />}
                            className="flex"
                            footerClassName="!static !z-auto !flex !items-center !justify-end !gap-0 !border-0 !bg-transparent !p-0"
                            buttonClassName="inline-flex h-9 items-center justify-center rounded-lg bg-rose-600 px-3 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
                            onSuccess={() => setConfirmId(null)}
                          >
                            <input
                              type="hidden"
                              name="brandId"
                              value={brand.id}
                            />
                          </SetupActionForm>

                          <button
                            type="button"
                            onClick={() => setConfirmId(null)}
                            className="h-9 rounded-lg border border-stone-200 px-3 text-xs text-stone-600 hover:bg-stone-50"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmId(brand.id)}
                          className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition ${
                            brand.isActive
                              ? "border-rose-200 text-rose-700 hover:bg-rose-50"
                              : "border-stone-200 text-stone-700 hover:bg-stone-50"
                          }`}
                        >
                          {brand.isActive ? (
                            brand._count.processes > 0 ? (
                              <>
                                <Archive className="size-3.5" />
                                Archive
                              </>
                            ) : (
                              <>
                                <Trash2 className="size-3.5" />
                                Delete
                              </>
                            )
                          ) : (
                            <>
                              <RotateCcw className="size-3.5" />
                              Reactivate
                            </>
                          )}
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        <DialogFooter className="border-t border-stone-100 px-6 py-4">
          <div className="mr-auto self-center text-xs text-stone-500">
            {activeCount} active · {brands.length - activeCount} archived
          </div>

          <button
            type="button"
            onClick={() => handleOpenChange(false)}
            className="rounded-lg border border-stone-200 px-4 py-2 text-sm font-medium text-stone-700 hover:bg-stone-50"
          >
            Close
          </button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
