
"use client";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  UserRound,
  BriefcaseBusiness,
  CalendarDays,
} from "lucide-react";

import {
  createEmployeeAction,
  updateEmployeeAction,
} from "@/features/employees/actions";
import { SetupActionForm } from "@/components/forms/SetupActionForm";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

import type {
  SetupDesignation,
  SetupPod,
  SetupEmployee,
} from "@/features/setup/types/setup.types";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import {
  WEEKDAYS,
  WEEKLY_OFF_POLICY_OPTIONS,
  calculateMaxConsecutiveWorkDays,
} from "@/lib/utils/dates";


type Weekday = (typeof WEEKDAYS)[number]["value"];

type WeeklyOffPolicy =
  (typeof WEEKLY_OFF_POLICY_OPTIONS)[number]["value"];

type AddEmployeeFormProps = {
  pods: SetupPod[];
  designations: SetupDesignation[];
  mode: "create" | "edit";
  employee: SetupEmployee | null;
  onCancel: () => void;
  onSuccess: () => void;
};

type EmployeeRole = "EMPLOYEE" | "POD_LEAD";

const selectTriggerClass =
  "h-10 w-full rounded-lg border border-input bg-background px-3 text-sm";

const labelClass =
  "mb-1.5 block text-sm font-medium text-foreground";

export function AddEmployeeForm({
  pods,
  designations,
  mode,
  employee,
  onCancel,
  onSuccess,
}: AddEmployeeFormProps) {
  
  const [role, setRole] = useState<EmployeeRole>("EMPLOYEE");

  const [weeklyOffDays, setWeeklyOffDays] = useState<Weekday[]>(["SUNDAY"]);

  const [weeklyOffPolicy, setWeeklyOffPolicy] = useState<WeeklyOffPolicy>("MANDATORY");

  useEffect(() => {
    if (mode === "edit" && employee) {
      setRole(
        employee.membership?.role === "POD_LEAD" ||
          employee.ledPods.length > 0
          ? "POD_LEAD"
          : "EMPLOYEE",
      );

      setWeeklyOffDays(employee.weeklyOffDays);
      setWeeklyOffPolicy(employee.weeklyOffPolicy);
    } else {
      setRole("EMPLOYEE");
      setWeeklyOffDays(["SUNDAY"]);
      setWeeklyOffPolicy("MANDATORY");
    }
  }, [mode, employee]);

  const activeDesignations = designations.filter(
    (designation) => designation.isActive,
  );

  // Designation options
  const designationItems = activeDesignations.map((designation) => ({
    value: designation.id,
    label: designation.name,
  }));

  // Home Pod options
  const podItems = [
    { value: null, label: "No pod" },
    ...pods.map((pod) => ({
      value: pod.id,
      label: pod.name,
    })),
  ];

  // Workspace role options
  const roleItems = [
    { value: "EMPLOYEE", label: "Employee" },
    { value: "POD_LEAD", label: "Pod Lead" },
  ];

  return (
            <SetupActionForm
            
              action={ 
                mode === "edit"
                ? updateEmployeeAction
                : createEmployeeAction
              }
              successMessage={ 
                mode === "edit" 
                ? "Employee updated successfully."
                : "Employee created successfully."
              }
              submitLabel={
                mode === "edit"
                  ? "Save changes"
                  : "Create employee"
              }
              secondaryAction={
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-11 min-w-24 rounded-lg"
                  onClick={onCancel}
                >
                  Cancel
                </Button>
              }
              onSuccess={() => {
                setRole("EMPLOYEE");
                setWeeklyOffDays(["SUNDAY"]);
                setWeeklyOffPolicy("MANDATORY");

                toast.success(
                  mode === "edit"
                    ? "Employee updated successfully."
                    : "Employee created successfully.",
                );

                onSuccess();
              }}
              className="flex flex-col"
              buttonClassName="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-teal-800 px-6 py-2 text-sm font-semibold text-white transition hover:bg-teal-900 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {/* Employee ID - required only when editing */}
              {mode === "edit" && employee && (
                <input
                  type="hidden"
                  name="employeeId"
                  value={employee.id}
                />
              )}
            <div className="grid grid-cols-1 gap-6 px-6 py-6 md:grid-cols-2">

                {/* 01. Personal Information */}
                <section className="space-y-4">
                  <div className="flex items-center gap-2">
                    <UserRound className="size-4 text-teal-800" />
                    <h3 className="text-sm font-semibold">
                      Personal information
                    </h3>
                  </div>

                  <div>
                    <label
                      className={labelClass}
                      htmlFor="employee-name"
                    >
                      Full name
                    </label>

                    <Input
                      id="employee-name"
                      name="name"
                      required
                      maxLength={120}
                      defaultValue={employee?.name ?? ""}
                      placeholder="Enter employee name"
                      className="h-10 rounded-lg"
                    />
                  </div>

                  <div>
                    <label
                      className={labelClass}
                      htmlFor="employee-email"
                    >
                      Work email
                    </label>

                    <Input
                      id="employee-email"
                      name="email"
                      type="email"
                      required={mode === "create"}
                      readOnly={mode === "edit"}
                      maxLength={254}
                      defaultValue={employee?.email ?? ""}
                      placeholder="name@gmail.com"
                      className="h-10 rounded-lg"
                    />
                  </div>
                </section>

                

                {/* 02. Work Assignment */}
                <section className="space-y-4">
                  <div className="flex items-center gap-2">
                    <BriefcaseBusiness className="size-4 text-teal-800" />
                    <h3 className="text-sm font-semibold">
                      Work assignment
                    </h3>
                  </div>

                  {/* Designation */}
                  <div>
                    <label className={labelClass}>
                      Designation
                    </label>

                    <Select
                      name="designationId"
                      items={designationItems}
                      defaultValue={employee?.designationId ?? null}
                      required
                      disabled={activeDesignations.length === 0}
                    >
                      <SelectTrigger className={selectTriggerClass}>
                        <SelectValue
                          placeholder={
                            activeDesignations.length === 0
                              ? "Add a designation first"
                              : "Select designation"
                          }
                        />
                      </SelectTrigger>

                      <SelectContent
                        side="bottom"
                        sideOffset={6}
                        align="start"
                        alignItemWithTrigger={false}
                      >
                        {activeDesignations.map((designation) => (
                          <SelectItem
                            key={designation.id}
                            value={designation.id}
                          >
                            {designation.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Home Pod */}
                  <div>
                    <label className={labelClass}>
                      Home Pod
                    </label>

                    <Select
                      name="podId"
                      items={podItems}
                      defaultValue={employee?.podId ?? null}
                    >
                      <SelectTrigger className={selectTriggerClass}>
                        <SelectValue placeholder="No pod" />
                      </SelectTrigger>

                      <SelectContent
                        side="bottom"
                        sideOffset={6}
                        align="start"
                        alignItemWithTrigger={false}
                      >
                        <SelectItem value={null}>
                          No pod
                        </SelectItem>

                        {pods.map((pod) => (
                          <SelectItem key={pod.id} value={pod.id}>
                            {pod.name}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>

                    <p className="mt-1 text-xs text-muted-foreground">
                      The employee's primary team.
                    </p>
                  </div>

                  {/* Workspace Role */}
                  <div>
                    <label className={labelClass}>
                      Workspace role
                    </label>

                    <Select
                      name="role"
                      items={roleItems}
                      value={role}
                      onValueChange={(value) => {
                        setRole(
                          value === "POD_LEAD"
                            ? "POD_LEAD"
                            : "EMPLOYEE",
                        );
                      }}
                      required
                    >
                      <SelectTrigger className={selectTriggerClass}>
                        <SelectValue placeholder="Select role" />
                      </SelectTrigger>

                      <SelectContent
                        side="bottom"
                        sideOffset={6}
                        align="start"
                        alignItemWithTrigger={false}
                      >
                        <SelectItem value="EMPLOYEE">
                          Employee
                        </SelectItem>

                        <SelectItem value="POD_LEAD">
                          Pod Lead
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Leadership Pods */}
                  {role === "POD_LEAD" && (
                    <div className="space-y-3 rounded-xl border border-teal-200 bg-teal-50/50 p-4">
                      <div>
                        <p className="text-sm font-semibold text-foreground">
                          Leadership Pods
                        </p>

                        <p className="mt-1 text-xs text-muted-foreground">
                          Select one or more Pods this employee will
                          lead. This is separate from their Home Pod.
                        </p>
                      </div>

                      {pods.length === 0 ? (
                        <p className="text-sm text-muted-foreground">
                          Create a Pod before assigning a Pod Lead.
                        </p>
                      ) : (
                        <div className="grid gap-2 sm:grid-cols-2">
                          {pods.map((pod) => (
                            <label
                              key={pod.id}
                              className={`flex items-center gap-2 rounded-lg border bg-background px-3 py-2.5 text-sm ${
                                pod.leadId
                                  ? "cursor-not-allowed opacity-50"
                                  : "cursor-pointer hover:border-teal-500"
                              }`}
                            >
                              <input
                                type="checkbox"
                                name="ledPodIds"
                                value={pod.id}
                                defaultChecked={
                                  employee?.ledPods.some(
                                    (ledPod) => ledPod.id === pod.id,
                                  ) ?? false
                                }
                                disabled={
                                  Boolean(pod.leadId) &&
                                  pod.leadId !== employee?.id
                                }
                                className="size-4 accent-teal-800"
                              />

                              <span>{pod.name}</span>

                              {pod.leadId && (
                                <span className="ml-auto text-xs text-muted-foreground">
                                  Assigned
                                </span>
                              )}
                            </label>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </section>

               
                {/* 03. Schedule Preferences */}
                
               {/* 03. Schedule Preferences */}
              <section className="space-y-5 border-t border-border pt-6 md:col-span-2">
                <div className="flex items-center gap-2">
                  <CalendarDays className="size-4 text-teal-800" />
                  <h3 className="text-sm font-semibold">
                    Schedule preferences
                  </h3>
                </div>

                {/* Weekly off days */}
                <div className="space-y-3">
                  <div>
                    <label className={labelClass}>
                      Weekly off days
                    </label>
                    <p className="text-xs text-muted-foreground">
                      Select the days this employee should have off each week.
                    </p>
                  </div>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
                    {WEEKDAYS.map((day) => {
                      const checked = weeklyOffDays.includes(day.value);
                      const limitReached = weeklyOffDays.length >= 6;

                      return (
                        <label
                          key={day.value}
                          className={`flex min-w-0 items-center gap-2 rounded-lg border px-2.5 py-3 text-sm transition ${
                              checked
                                ? "border-teal-700 bg-teal-50 text-teal-900"
                                : "border-border bg-background hover:border-teal-500"
                            } ${
                              !checked && limitReached
                                ? "cursor-not-allowed opacity-50"
                                : "cursor-pointer"
                          }`}
                        >
                          <input
                            type="checkbox"
                            name="weeklyOffDays"
                            value={day.value}
                            checked={checked}
                            disabled={!checked && limitReached}
                            onChange={(event) => {
                              setWeeklyOffDays((current) =>
                                event.target.checked
                                  ? [...current, day.value]
                                  : current.filter((value) => value !== day.value),
                              );
                            }}
                            className="size-4 accent-teal-800"
                          />

                          <span className="font-medium">
                            {day.label}
                          </span>
                        </label>
                      );
                    })}
                  </div>

                  <p className="text-xs text-muted-foreground">
                    {weeklyOffDays.length} of 6 maximum weekly off days selected.
                    At least one day is required.
                  </p>
                </div>
              
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {/* Weekly off policy */}
                  <div>
                    <label className={labelClass}>
                      Weekly off policy
                    </label>

                    <Select
                        name="weeklyOffPolicy"
                        items={WEEKLY_OFF_POLICY_OPTIONS}
                        value={weeklyOffPolicy}
                        onValueChange={(value) =>
                          setWeeklyOffPolicy(value as WeeklyOffPolicy)
                        }
                    >
                      <SelectTrigger className={selectTriggerClass}>
                        <SelectValue placeholder="Select policy" />
                      </SelectTrigger>

                      <SelectContent
                        side="bottom"
                        sideOffset={6}
                        align="start"
                        alignItemWithTrigger={false}
                      >
                        <SelectItem value="MANDATORY">Mandatory</SelectItem>
                        <SelectItem value="PREFERRED">Preferred</SelectItem>

                      </SelectContent>
                    </Select>

                    <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                      {weeklyOffPolicy === "MANDATORY"
                        ? "These days are protected. The scheduler cannot assign regular work on them."
                        : "These days are preferred. The scheduler may assign work when coverage requires it."}
                    </p>
                  </div>

                  {/* Automatically calculated consecutive working days */}
                  <div className="flex min-h-36 flex-col justify-between rounded-xl border border-border bg-teal-50/40 p-4">
                      <div>
                        <p className="text-sm font-semibold">
                          Maximum consecutive working days
                        </p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          Automatically calculated from the selected weekly off days.
                        </p>
                      </div>

                      <div className="mt-4 flex items-end gap-2">
                        <span className="text-3xl font-semibold tracking-tight text-teal-800">
                          {calculateMaxConsecutiveWorkDays(weeklyOffDays) ?? "—"}
                        </span>
                        <span className="pb-1 text-sm text-muted-foreground">days</span>
                      </div>
                  </div>
              </div>


              </section>




            </div>


            </SetupActionForm>
      
  );
}
