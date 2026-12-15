
"use client";

import type { DayStatus } from "@prisma/client";
import { useTransition } from "react";
import {
  Check,
  ChevronDown,
  Loader2,
  Lock,
} from "lucide-react";
import { toast } from "sonner";

import { updateDayAction } from "@/features/roster/actions";
import { StatusBadge } from "@/components/shared/StatusBadge";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

const OPTIONS: Array<{
  value: DayStatus;
  label: string;
}> = [
  { value: "WORKING", label: "Working" },
  { value: "WEEKLY_OFF", label: "Weekly off" },
  { value: "LEAVE", label: "Leave" },
  { value: "COMP_OFF", label: "Comp-off" },
  { value: "HOLIDAY", label: "Holiday" },
  { value: "UNAVAILABLE", label: "Unavailable" },
];

type DayEditFormProps = {
  year: number;
  month: number;
  employeeId: string;
  date: string;
  status: DayStatus;
  hasGap: boolean;
  isLocked?: boolean;
};

export function DayEditForm({
  year,
  month,
  employeeId,
  date,
  status,
  hasGap,
  isLocked = false,
}: DayEditFormProps) {
  const [pending, startTransition] = useTransition();

  const handleSelect = (nextStatus: DayStatus) => {
    if (pending || isLocked || nextStatus === status) return;

    const formData = new FormData();

    formData.set("year", String(year));
    formData.set("month", String(month));
    formData.set("employeeId", employeeId);
    formData.set("date", date);
    formData.set("status", nextStatus);

    startTransition(async () => {
      try {
        await updateDayAction(formData);

        toast.success("Roster day updated.", {
          description: `${date} is now marked as ${OPTIONS.find((option) => option.value === nextStatus)?.label ?? nextStatus}.`,
        });
      } catch (error) {
        toast.error("Unable to update roster day.", {
          description:
            error instanceof Error
              ? error.message
              : "Something went wrong. Please try again.",
        });
      }
    });
  };

  const selectedOption = OPTIONS.find(
    (option) => option.value === status,
  );

  const trigger = (
    <button
      type="button"
      disabled={pending || isLocked}
      aria-label={
        isLocked
          ? `${date}: ${selectedOption?.label ?? status}, locked`
          : `Change status for ${date}, currently ${selectedOption?.label ?? status}`
      }
      title={
        isLocked
          ? `${date}: This roster day is locked`
          : `${date}: ${selectedOption?.label ?? status}`
      }
      className="group inline-flex items-center gap-1 rounded-md outline-none transition
        focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2
        disabled:cursor-not-allowed disabled:opacity-80"
    >
      <StatusBadge status={status} hasGap={hasGap} />

      {isLocked ? (
        <Lock className="size-3 text-muted-foreground" />
      ) : pending ? (
        <Loader2 className="size-3 animate-spin text-muted-foreground" />
      ) : (
        <ChevronDown className="size-3 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100" />
      )}
    </button>
  );

  if (isLocked) {
    return trigger;
  }
    
return (
  <DropdownMenu>
    <DropdownMenuTrigger render={trigger} />

    <DropdownMenuContent
      align="start"
      side="bottom"
      sideOffset={5}
      className="w-48"
    >
      <DropdownMenuGroup>
        <DropdownMenuLabel className="text-xs font-medium text-muted-foreground">
          Change day status
        </DropdownMenuLabel>

        <DropdownMenuSeparator />

        {OPTIONS.map((option) => {
          const active = option.value === status;

          return (
            <DropdownMenuItem
              key={option.value}
              onClick={() => handleSelect(option.value)}
              disabled={pending}
              className="flex cursor-pointer items-center justify-between gap-3 text-sm"
            >
              <span
                className={
                  active
                    ? "font-semibold text-foreground"
                    : ""
                }
              >
                {option.label}
              </span>

              {active && (
                <Check className="size-4 text-teal-700" />
              )}
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuGroup>
    </DropdownMenuContent>
  </DropdownMenu>
);

}
