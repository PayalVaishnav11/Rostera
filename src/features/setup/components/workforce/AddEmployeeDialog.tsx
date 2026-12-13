
"use client";

import type {  ReactNode } from "react";
import {  UserRound } from "lucide-react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

type AddEmployeeDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode: "create" | "edit";
  children: (closeDialog: () => void) => ReactNode;
};

export function AddEmployeeDialog({
  open,
  onOpenChange,
  mode,
  children,
}: AddEmployeeDialogProps) {

  function closeDialog() {
    onOpenChange(false);
  }

  const isEditing = mode === "edit";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[90dvh] w-[calc(100vw-2rem)] max-w-none flex-col gap-0 overflow-hidden rounded-2xl p-0 sm:max-w-3xl">
        <DialogHeader className="border-b border-border px-6 py-5 text-left">
          <div className="flex items-center gap-3">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-teal-800">
              <UserRound className="size-5" />
            </div>

            <DialogTitle className="text-xl font-semibold tracking-tight">
              {isEditing ? "Edit employee" : "Add employee"}
            </DialogTitle>
          </div>

          <DialogDescription className="mt-2">
            {isEditing
              ? "Update employee information, work assignment and schedule preferences."
              : "Add a team member and configure their role, Pod and schedule."}
          </DialogDescription>
        </DialogHeader>

        <div className="min-h-0 flex-1 overflow-y-auto">
          {children(closeDialog)}
        </div>
      </DialogContent>
    </Dialog>
  );
}
