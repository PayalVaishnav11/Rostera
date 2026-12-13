
"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { CalendarDays, Loader2, UserRound, FileText } from "lucide-react";

import { markAvailabilityAction } from "@/features/roster/actions";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type ChangeDemoProps = {
  year: number;
  month: number;
  employees: Array<{
    id: string;
    name: string;
  }>;
};

export function ChangeDemo({
  year,
  month,
  employees,
}: ChangeDemoProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const defaultDate = `${year}-${String(month).padStart(2, "0")}-01`;

  return (
    <form
      action={(formData) => {
        startTransition(async () => {
          await markAvailabilityAction(formData);
          router.refresh();
        });
      }}
      className="rounded-xl border border-stone-200 bg-white p-5 shadow-sm"
    >
      <input type="hidden" name="year" value={year} />
      <input type="hidden" name="month" value={month} />

      <div className="mb-5">
        <h3 className="text-sm font-semibold text-stone-900">
          Record availability change
        </h3>
        <p className="mt-1 text-sm text-stone-500">
          Update an employee's availability and recalculate their schedule
          for the selected date.
        </p>
      </div>

      {employees.length === 0 ? (
        <p className="rounded-lg bg-stone-50 p-4 text-sm text-stone-500">
          No employees are available to update.
        </p>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <label className="flex items-center gap-2 text-xs font-medium text-stone-600">
                <UserRound className="h-3.5 w-3.5" />
                Employee
              </label>

              <Select
                name="employeeId"
                required
                defaultValue={employees[0].id}
              >
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Select employee" />
                </SelectTrigger>

                <SelectContent>
                  {employees.map((employee) => (
                    <SelectItem key={employee.id} value={employee.id}>
                      {employee.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <label
                htmlFor="availability-date"
                className="flex items-center gap-2 text-xs font-medium text-stone-600"
              >
                <CalendarDays className="h-3.5 w-3.5" />
                Date
              </label>

              <Input
                id="availability-date"
                name="date"
                type="date"
                required
                defaultValue={defaultDate}
              />
            </div>

            <div className="space-y-2 sm:col-span-2">
              <label className="text-xs font-medium text-stone-600">
                Availability type
              </label>

              <Select name="kind" required defaultValue="LEAVE">
                <SelectTrigger className="w-full">
                  <SelectValue placeholder="Select availability type" />
                </SelectTrigger>

                <SelectContent>
                  <SelectItem value="LEAVE">Leave</SelectItem>
                  <SelectItem value="COMP_OFF">Compensatory Off</SelectItem>
                  <SelectItem value="UNAVAILABLE">Unavailable</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2 sm:col-span-2">
              <label
                htmlFor="availability-note"
                className="flex items-center gap-2 text-xs font-medium text-stone-600"
              >
                <FileText className="h-3.5 w-3.5" />
                Reason / Note
                <span className="font-normal text-stone-400">
                  (Optional)
                </span>
              </label>

              <Textarea
                id="availability-note"
                name="note"
                maxLength={1000}
                rows={3}
                placeholder="Enter the reason for this availability change..."
                className="resize-none"
              />
            </div>
          </div>

          <div className="mt-5 flex flex-col gap-3 border-t border-stone-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-stone-500">
              This updates the employee's availability and schedule.
            </p>

            <Button type="submit" disabled={pending}>
              {pending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Updating...
                </>
              ) : (
                "Save availability"
              )}
            </Button>
          </div>
        </>
      )}
    </form>
  );
}
