
"use client";

import { useState } from "react";

import { EmployeeDirectory } from "./EmployeeDirectory";
import { AddEmployeeDialog } from "./AddEmployeeDialog";
import { AddEmployeeForm } from "./AddEmployeeForm";

import type {
  SetupEmployee,
  SetupPod,
  SetupDesignation,
} from "@/features/setup/types/setup.types";

type EmployeeManagementProps = {
  employees: SetupEmployee[];
  pods: SetupPod[];
  designations: SetupDesignation[];
};

type DialogMode = "create" | "edit";

export function EmployeeManagement({
  employees,
  pods,
  designations,
}: EmployeeManagementProps) {
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<DialogMode>("create");
  const [selectedEmployee, setSelectedEmployee] = useState<SetupEmployee | null>(null);

  function openCreateDialog() {
    setSelectedEmployee(null);
    setMode("create");
    setOpen(true);
  }

  function openEditDialog(employee: SetupEmployee) {
    setSelectedEmployee(employee);
    setMode("edit");
    setOpen(true);
  }

  return (
    <>
      <EmployeeDirectory
        employees={employees}
        onAdd={openCreateDialog}
        onEdit={openEditDialog}
      />

      <AddEmployeeDialog
        open={open}
        onOpenChange={setOpen}
        mode={mode}
      >
        {(closeDialog) => (
          <AddEmployeeForm
            key={`${mode}-${selectedEmployee?.id ?? "new"}`}
            pods={pods}
            designations={designations}
            mode={mode}
            employee={selectedEmployee}
            onCancel={closeDialog}
            onSuccess={closeDialog}
          />
        )}
      </AddEmployeeDialog>
    </>
  );
}
