
"use client";

import { useMemo, useState } from "react";
import {
  Search,
  Pencil,
  Trash2,
  Archive,
  RotateCcw,
  Plus,
} from "lucide-react";

import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";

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
  updateProcessAction,
  deleteUnusedProcessAction,
  archiveProcessAction,
  reactivateProcessAction,
} from "@/features/processes/actions";

import type { SetupProcess } from "@/features/setup/types/setup.types";

type ManageProcessesDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  processes: SetupProcess[];
};

export function ManageProcessesDialog({
  open,
  onOpenChange,
  processes,
}: ManageProcessesDialogProps) {
  const [search, setSearch] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);

  const filteredProcesses = useMemo(() => {
    const query = search.trim().toLowerCase();

    return processes.filter(
      (process) =>
        process.name.toLowerCase().includes(query) ||
        process.code.toLowerCase().includes(query),
    );
  }, [processes, search]);

  function handleOpenChange(nextOpen: boolean) {
    onOpenChange(nextOpen);

    if (!nextOpen) {
      setSearch("");
      setEditingId(null);
      setConfirmId(null);
    }
  }

  const activeCount = processes.filter(
    (process) => process.isActive,
  ).length;

  const actionButtonClass =
    "inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-stone-200 px-3 text-xs font-medium text-stone-700 transition hover:bg-stone-50 disabled:opacity-60";

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="!w-[min(94vw,760px)] !max-w-[760px] gap-0 overflow-hidden p-0">
        {/* Header */}
        <DialogHeader className="border-b border-stone-100 px-6 py-5 text-left">
          <DialogTitle className="text-lg font-semibold text-stone-900">
            Manage Processes
          </DialogTitle>

          <DialogDescription className="text-sm text-stone-500">
            Search, rename and manage processes configured in your workspace.
          </DialogDescription>
        </DialogHeader>

        {/* Search */}
        <div className="space-y-4 px-6 py-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-stone-400" />

            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search by process name or code..."
              className="h-10 pl-9"
            />
          </div>

          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-stone-800">
              All processes
            </h3>

            <span className="text-xs text-stone-500">
              {filteredProcesses.length} of {processes.length}
            </span>
          </div>
        </div>

        {/* Process list */}
        <div className="min-h-0 max-h-[55vh] space-y-2 overflow-y-auto overflow-x-hidden px-6 pb-5">
          {filteredProcesses.length === 0 ? (
            <div className="rounded-xl border border-dashed border-stone-300 px-4 py-10 text-center">
              <p className="text-sm font-medium text-stone-700">
                No processes found.
              </p>

              <p className="mt-1 text-xs text-stone-500">
                Try another search term.
              </p>
            </div>
          ) : (
            filteredProcesses.map((process) => (
              <div
                key={process.id}
                className="flex min-w-0 flex-col gap-3 rounded-xl border border-stone-200 bg-white px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                {/* Process name / inline editing */}
                <div className="min-w-0 flex-1">
                  {editingId === process.id ? (
                    <SetupActionForm
                      action={updateProcessAction}
                      successMessage="Process updated successfully."
                      submitLabel="Save"
                      showSubmitIcon
                      submitIcon={<Plus className="size-4" />}
                      className="flex w-full min-w-0 items-center gap-2"
                      footerClassName="!static !z-auto !flex !shrink-0 !items-center !justify-end !gap-0 !border-0 !bg-transparent !p-0"
                      buttonClassName="inline-flex h-9 shrink-0 items-center justify-center rounded-lg bg-stone-900 px-4 text-xs font-semibold text-white transition hover:bg-stone-800 disabled:opacity-60"
                      onSuccess={() => setEditingId(null)}
                    >
                      <input
                        type="hidden"
                        name="processId"
                        value={process.id}
                      />

                      <Input
                        name="name"
                        required
                        maxLength={120}
                        defaultValue={process.name}
                        placeholder="Process name"
                        className="h-9 min-w-0 flex-1"
                        autoFocus
                      />

                      <Input
                        name="code"
                        required
                        maxLength={40}
                        defaultValue={process.code}
                        placeholder="Code"
                        className="h-9 w-24 shrink-0 uppercase"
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
                        {process.name}
                      </p>

                      <p className="mt-1 text-xs text-stone-500">
                        {process._count.brandProcesses} configured{" "}
                        {process._count.brandProcesses === 1
                          ? "brand"
                          : "brands"}
                      </p>
                    </>
                  )}
                </div>

                {/* Status and actions */}
                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <Badge
                    variant="outline"
                    className={
                      process.isActive
                        ? "border-emerald-100 bg-emerald-50 text-emerald-700"
                        : "border-stone-200 bg-stone-100 text-stone-600"
                    }
                  >
                    {process.isActive ? "Active" : "Archived"}
                  </Badge>

                  <Badge
                    variant="secondary"
                    className="font-mono"
                  >
                    {process.code}
                  </Badge>

                  {editingId !== process.id && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmId(null);
                          setEditingId(process.id);
                        }}
                        className={actionButtonClass}
                      >
                        <Pencil className="size-3.5" />
                        Rename
                      </button>

                      {confirmId === process.id ? (
                        <div className="flex items-center gap-2">
                          <SetupActionForm
                            action={
                              !process.isActive
                                ? reactivateProcessAction
                                : process._count.brandProcesses > 0
                                  ? archiveProcessAction
                                  : deleteUnusedProcessAction
                            }
                            successMessage={
                              !process.isActive
                                ? "Process reactivated."
                                : process._count.brandProcesses > 0
                                  ? "Process archived."
                                  : "Process permanently deleted."
                            }
                            submitLabel={
                              !process.isActive
                                ? "Confirm"
                                : process._count.brandProcesses > 0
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
                              name="processId"
                              value={process.id}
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
                          onClick={() => setConfirmId(process.id)}
                          className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition ${
                            process.isActive
                              ? "border-rose-200 text-rose-700 hover:bg-rose-50"
                              : "border-stone-200 text-stone-700 hover:bg-stone-50"
                          }`}
                        >
                          {process.isActive ? (
                            process._count.brandProcesses > 0 ? (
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
            {activeCount} active · {processes.length - activeCount} archived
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
