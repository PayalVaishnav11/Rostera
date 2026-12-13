
import {
  createAssignmentAction,
  deleteAssignmentAction,
} from "@/features/assignments/actions";

import { AssignmentDirectory } from "./AssignmentDirectory";

import { SetupActionForm } from "@/components/forms/SetupActionForm";
import { SetupSection } from "@/features/setup/components/shared/SetupSection";
import { EmptyState } from "@/features/setup/components/shared/EmptyState";

import type { SetupProps } from "@/features/setup/types/setup.types";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

type AssignmentSectionProps = Pick<
  SetupProps,
  "employees" | "pods" | "brandProcesses" | "assignments"
>;

const selectClass =
  "h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground outline-none transition focus-visible:ring-2 focus-visible:ring-ring";

const darkButtonClass =
  "inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-stone-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-stone-800 disabled:cursor-wait disabled:opacity-60";

export function AssignmentSection({
  employees,
  pods,
  brandProcesses,
  assignments,
}: AssignmentSectionProps) {
  return (
    <SetupSection
      title="Employee assignments"
      eyebrow="Resource allocation"
      description="Connect employees to the brand-process services they are trained and authorized to cover."
      id="assignments"
    >
      {employees.length === 0 || brandProcesses.length === 0 ? (
        <EmptyState
          title="Nothing to assign yet"
          description="Add employees and configure brand-process rules before creating assignments."
        />
      ) : (
        <SetupActionForm
          action={createAssignmentAction}
          successMessage="Assignment added successfully."
          submitLabel="Assign employee"
          className="mb-5 grid gap-4 sm:grid-cols-[1fr_1.5fr_auto]"
          buttonClassName={darkButtonClass}
        >
          <div className="space-y-1.5">
            <label
              htmlFor="assignment-employee"
              className="text-sm font-medium text-stone-700"
            >
              Employee
            </label>

            <Select
            name="employeeId"
            required
            items={employees.map((employee) => ({
                value: employee.id,
                label: employee.name,
            }))}
            >
                <SelectTrigger className="h-10 w-full">
                    <SelectValue placeholder="Select brand..." />
                </SelectTrigger>

                <SelectContent side="bottom" align="start">
                    {employees.map((employee) => (
                    <SelectItem key={employee.id} value={employee.id}>
                        {employee.name}
                    </SelectItem>
                    ))}
                </SelectContent>
            </Select>

          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="assignment-brand-process"
              className="text-sm font-medium text-stone-700"
            >
              Brand and process
            </label>

            <Select
            name="brandProcessId"
            required
            items={brandProcesses.map((rule) => ({
                value: rule.id,
                label: `${rule.brand.name} / ${rule.process.code}`,
            }))}
            >
                <SelectTrigger className="h-10 w-full">
                    <SelectValue placeholder="Select brand and process..." />
                </SelectTrigger>

                <SelectContent side="bottom" align="start">
                    {brandProcesses.map((rule) => (
                    <SelectItem key={rule.id} value={rule.id}>
                        {rule.brand.name} / {rule.process.code}
                    </SelectItem>
                    ))}
                </SelectContent>
            </Select>
            
          </div>
        </SetupActionForm>
      )}

      <AssignmentDirectory
        assignments={assignments.map((assignment) => ({
          id: assignment.id,
          employee: assignment.employee.name,
          pod: assignment.employee.podId
            ? pods.find(
                (pod) => pod.id === assignment.employee.podId,
              )?.name ?? "Unassigned pod"
            : "Unassigned pod",
          brand: assignment.brandProcess.brand.name,
          process: assignment.brandProcess.process.code,
        }))}
        removeAction={deleteAssignmentAction}
      />
    </SetupSection>
  );
}
