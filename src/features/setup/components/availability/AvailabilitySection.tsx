
import {
  CalendarDays,
  Clock3,
} from "lucide-react";

import {
  createHolidayAction,
  syncIndiaHolidaysAction,
} from "@/features/holidays/actions";

import { createLeaveAction } from "@/features/leaves/actions";

import { SetupActionForm } from "@/components/forms/SetupActionForm";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import { SetupSection } from "@/features/setup/components/shared/SetupSection";
import { EmptyState } from "@/features/setup/components/shared/EmptyState";

import type { SetupProps } from "@/features/setup/types/setup.types";

type AvailabilitySectionProps = Pick<
  SetupProps,
  "section" | "employees" | "holidays" | "leaves"
>;

type LeaveRecord = SetupProps["leaves"][number];

type AvailabilityGroup = {
  employee: LeaveRecord["employee"];
  kind: LeaveRecord["kind"];
  note: LeaveRecord["note"];
  startDate: string;
  endDate: string;
  totalDays: number;
  ids: string[];
};

const darkButtonClass =
  "inline-flex min-h-9 items-center justify-center gap-2 self-end rounded-lg bg-stone-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-stone-800 disabled:cursor-wait disabled:opacity-60";

const fieldLabelClass =
  "space-y-1.5 text-xs font-medium text-stone-600";

const selectTriggerClass =
  "h-9 w-full bg-background text-sm";

function addOneDay(date: string): string {
  const value = new Date(`${date}T00:00:00.000Z`);
  value.setUTCDate(value.getUTCDate() + 1);

  return value.toISOString().slice(0, 10);
}

function formatDate(date: string): string {
  const value = new Date(`${date}T00:00:00.000Z`);

  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(value);
}

/**
 * Groups consecutive daily availability records.
 *
 * The database remains unchanged: each day is still stored
 * as an individual Availability record.
 */
function groupAvailabilityRecords(
  records: SetupProps["leaves"],
): AvailabilityGroup[] {
  const sortedRecords = [...records].sort((a, b) => {
    const employeeComparison = a.employee.name.localeCompare(
      b.employee.name,
    );

    if (employeeComparison !== 0) {
      return employeeComparison;
    }

    return a.date.localeCompare(b.date);
  });

  const groups: AvailabilityGroup[] = [];

  for (const record of sortedRecords) {
    const previous = groups[groups.length - 1];

    const sameEmployee =
      previous?.employee.id === record.employee.id;

    const sameKind = previous?.kind === record.kind;
    const sameNote = previous?.note === record.note;

    const consecutive =
      previous !== undefined &&
      addOneDay(previous.endDate) === record.date;

    if (
      previous &&
      sameEmployee &&
      sameKind &&
      sameNote &&
      consecutive
    ) {
      previous.endDate = record.date;
      previous.totalDays += 1;
      previous.ids.push(record.id);
    } else {
      groups.push({
        employee: record.employee,
        kind: record.kind,
        note: record.note,
        startDate: record.date,
        endDate: record.date,
        totalDays: 1,
        ids: [record.id],
      });
    }
  }

  return groups;
}

function getAvailabilityStyles(kind: string) {
  switch (kind) {
    case "LEAVE":
      return {
        icon: "bg-rose-50 text-rose-800",
        badge: "border-rose-200 text-rose-800",
      };

    case "COMP_OFF":
      return {
        icon: "bg-amber-50 text-amber-900",
        badge: "border-amber-200 text-amber-900",
      };

    default:
      return {
        icon: "bg-stone-100 text-stone-700",
        badge: "border-stone-200 text-stone-700",
      };
  }
}

function formatAvailabilityKind(kind: string) {
  return kind.replaceAll("_", " ");
}

export function AvailabilitySection({
  section,
  employees,
  holidays,
  leaves,
}: AvailabilitySectionProps) {
  const groupedLeaves = groupAvailabilityRecords(leaves);

  return (
    <div className="space-y-5">
      {/* PUBLIC HOLIDAYS */}

      {(!section || section === "holidays") && (
        <SetupSection
          title="Public holidays"
          eyebrow="Operating calendar"
          description="Sync national holidays, then add regional or company-specific closures."
          id="holidays"
        >
          <div className="mb-4 rounded-xl border border-teal-100 bg-teal-50/60 p-4">
            <div className="mb-3 flex items-center gap-2">
              <CalendarDays className="size-4 text-teal-800" />

              <h3 className="text-sm font-semibold text-teal-900">
                India holiday calendar
              </h3>
            </div>

            <SetupActionForm
              action={syncIndiaHolidaysAction}
              successMessage="India holiday calendar synced."
              submitLabel="Sync India holidays"
              className="flex flex-wrap items-end gap-3"
              buttonClassName="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-teal-800 px-4 py-2 text-sm font-semibold text-white transition hover:bg-teal-900 disabled:opacity-60"
            >
              <label className="text-xs font-medium text-stone-700">
                Holiday year

                <Input
                  type="number"
                  name="year"
                  min={2000}
                  max={2100}
                  defaultValue={new Date().getFullYear()}
                  className="mt-1 w-32 bg-white"
                />
              </label>
            </SetupActionForm>
          </div>

          <SetupActionForm
            action={createHolidayAction}
            successMessage="Holiday saved to the operating calendar."
            submitLabel="Add holiday"
            className="mb-4 grid gap-3 sm:grid-cols-[1fr_1.5fr_auto]"
            buttonClassName={darkButtonClass}
          >
            <Input
              type="date"
              name="date"
              required
              aria-label="Holiday date"
            />

            <Input
              name="name"
              required
              placeholder="Regional or company holiday name"
            />
          </SetupActionForm>

          <ul className="max-h-[380px] divide-y divide-stone-100 overflow-auto rounded-xl border border-stone-200">
            {holidays.map((holiday) => (
              <li
                key={holiday.id}
                className="flex items-center gap-3 px-4 py-3 transition hover:bg-stone-50/70"
              >
                <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-amber-50 text-xs font-bold text-amber-900">
                  {Number(holiday.date.slice(-2))}
                </span>

                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-stone-900">
                    {holiday.name}
                  </p>

                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {formatDate(holiday.date)}
                  </p>
                </div>

                <Badge variant="secondary">Public</Badge>
              </li>
            ))}

            {holidays.length === 0 && (
              <li className="px-4 py-10 text-center text-sm text-muted-foreground">
                No holidays configured for this year yet.
              </li>
            )}
          </ul>
        </SetupSection>
      )}

      {/* EMPLOYEE AVAILABILITY */}

      {section === "leave" && (
        <SetupSection
          title="Planned leave / comp-off"
          eyebrow="Availability"
          description="Record an employee's planned absence over one or more days. Every date in the range is treated as unavailable during roster generation."
          id="leave"
        >
          {employees.length === 0 ? (
            <EmptyState
              title="No employees available"
              description="Add employees before recording availability."
            />
          ) : (
            <SetupActionForm
              action={createLeaveAction}
              successMessage="Availability date range saved and affected draft rosters revalidated."
              submitLabel="Save availability"
              className="mb-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-[1.2fr_1fr_1fr_1fr_1.5fr_auto]"
              buttonClassName={darkButtonClass}
            >
              {/* EMPLOYEE */}

              <label className={fieldLabelClass}>
                Employee

                <Select
                  name="employeeId"
                  required
                  defaultValue=""
                >
                  <SelectTrigger className={selectTriggerClass}>
                    <SelectValue placeholder="Select employee" />
                  </SelectTrigger>

                  <SelectContent
                    side="bottom"
                    align="start"
                    sideOffset={4}
                    className="max-h-64"
                  >
                    {employees.map((employee) => (
                      <SelectItem
                        key={employee.id}
                        value={employee.id}
                      >
                        {employee.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </label>

              {/* START DATE */}

              <label className={fieldLabelClass}>
                Start date

                <Input
                  type="date"
                  name="startDate"
                  required
                  aria-label="Start date"
                  className="h-9"
                />
              </label>

              {/* END DATE */}

              <label className={fieldLabelClass}>
                End date

                <Input
                  type="date"
                  name="endDate"
                  required
                  aria-label="End date"
                  className="h-9"
                />
              </label>

              {/* AVAILABILITY TYPE */}

              <label className={fieldLabelClass}>
                Availability type

                <Select
                  name="kind"
                  required
                  defaultValue="LEAVE"
                >
                  <SelectTrigger className={selectTriggerClass}>
                    <SelectValue placeholder="Select type" />
                  </SelectTrigger>

                  <SelectContent
                    side="bottom"
                    align="start"
                    sideOffset={4}
                    className="max-h-64"  
                  >
                    <SelectItem value="LEAVE">
                      Leave
                    </SelectItem>

                    <SelectItem value="COMP_OFF">
                      Comp-off
                    </SelectItem>

                    <SelectItem value="UNAVAILABLE">
                      Unavailable
                    </SelectItem>
                  </SelectContent>
                </Select>
              </label>

              {/* NOTE */}

              <label className={fieldLabelClass}>
                Reason / note

                <Input
                  name="note"
                  maxLength={1000}
                  placeholder="Reason / note (optional)"
                  aria-label="Availability note"
                  className="h-9"
                />
              </label>
            </SetupActionForm>
          )}

          <div className="mb-4 space-y-1 text-xs text-muted-foreground">
            <p>
              Both dates are inclusive. Maximum range: 90 calendar days.
            </p>

            <p>
              Approved leave requests cannot be overwritten here.
            </p>
          </div>

          {/* GROUPED AVAILABILITY RECORDS */}

          <div className="mb-3 flex items-center justify-between gap-3">
            <h3 className="text-sm font-semibold text-stone-800">
              Recorded availability
            </h3>

            <Badge variant="secondary">
              {groupedLeaves.length}{" "}
              {groupedLeaves.length === 1 ? "range" : "ranges"}
            </Badge>
          </div>

          <ul className="max-h-[420px] divide-y divide-stone-100 overflow-auto rounded-xl border border-stone-200">
            {groupedLeaves.map((group) => {
              const styles = getAvailabilityStyles(group.kind);

              return (
                <li
                  key={group.ids[0]}
                  className="flex items-center gap-3 px-4 py-3 transition hover:bg-stone-50/70"
                >
                  <span
                    className={`grid size-10 shrink-0 place-items-center rounded-lg ${styles.icon}`}
                  >
                    <Clock3 className="size-4" />
                  </span>

                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-stone-900">
                      {group.employee.name} ·{" "}
                      {formatAvailabilityKind(group.kind)}
                    </p>

                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {group.startDate === group.endDate
                        ? formatDate(group.startDate)
                        : `${formatDate(group.startDate)} – ${formatDate(group.endDate)}`}
                    </p>

                    <p className="mt-1 text-xs text-muted-foreground">
                      {group.totalDays}{" "}
                      {group.totalDays === 1 ? "day" : "days"}
                      {group.note ? ` · ${group.note}` : ""}
                    </p>
                  </div>

                  <Badge
                    variant="outline"
                    className={styles.badge}
                  >
                    {formatAvailabilityKind(group.kind)}
                  </Badge>
                </li>
              );
            })}

            {groupedLeaves.length === 0 && (
              <li className="px-4 py-10 text-center text-sm text-muted-foreground">
                No availability records yet.
              </li>
            )}
          </ul>
        </SetupSection>
      )}
    </div>
  );
}
