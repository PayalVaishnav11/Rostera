"use client";

import type { DayStatus } from "@prisma/client";
import { useEffect, useRef, useState, useTransition } from "react";
import { updateDayAction } from "@/app/actions";
import { StatusBadge } from "./StatusBadge";

const OPTIONS: Array<{ value: DayStatus; label: string }> = [
  { value: "WORKING", label: "Working" },
  { value: "WEEKLY_OFF", label: "Weekly off" },
  { value: "LEAVE", label: "Leave" },
  { value: "COMP_OFF", label: "Comp-off" },
  { value: "HOLIDAY", label: "Holiday" },
  { value: "UNAVAILABLE", label: "Unavailable" },
];

export function DayEditForm({
  year,
  month,
  employeeId,
  date,
  status,
  hasGap,
}: {
  year: number;
  month: number;
  employeeId: string;
  date: string;
  status: DayStatus;
  hasGap: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number }>({
    top: 0,
    left: 0,
  });
  const [pending, startTransition] = useTransition();

  const formRef = useRef<HTMLFormElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const updatePosition = () => {
    const el = triggerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const menuWidth = 156;
    const menuHeight = 224;
    const padding = 8;

    // Place below the cell by default; flip above if near bottom of viewport
    const openAbove =
      rect.bottom + menuHeight + padding > window.innerHeight &&
      rect.top - menuHeight - padding > 0;

    const top = openAbove
      ? Math.max(padding, rect.top - menuHeight - 4)
      : Math.min(window.innerHeight - menuHeight - padding, rect.bottom + 4);

    // Align left edge with the cell, clamped inside the viewport
    const left = Math.min(
      window.innerWidth - menuWidth - padding,
      Math.max(padding, rect.left),
    );

    setCoords({ top, left });
  };

  const handleToggle = () => {
    if (pending) return;
    if (!open) {
      updatePosition();
      setOpen(true);
    } else {
      setOpen(false);
    }
  };

  const handleSelect = (nextStatus: DayStatus) => {
    setOpen(false);
    if (nextStatus === status) return;

    const form = formRef.current;
    if (!form) return;

    const fd = new FormData(form);
    fd.set("status", nextStatus);

    startTransition(() => {
      void updateDayAction(fd);
    });
  };

  useEffect(() => {
    if (!open) return;

    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (
        !triggerRef.current?.contains(target) &&
        !menuRef.current?.contains(target)
      ) {
        setOpen(false);
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };

    const onReposition = () => updatePosition();

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    window.addEventListener("resize", onReposition);
    // Capture scroll on any ancestor (such as the overflow-auto roster table)
    document.addEventListener("scroll", onReposition, true);

    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("resize", onReposition);
      document.removeEventListener("scroll", onReposition, true);
    };
  }, [open]);

  return (
    <form
      ref={formRef}
      className={`inline-block ${pending ? "opacity-50" : ""}`}
      onSubmit={(e) => e.preventDefault()}
    >
      <input type="hidden" name="year" value={year} />
      <input type="hidden" name="month" value={month} />
      <input type="hidden" name="employeeId" value={employeeId} />
      <input type="hidden" name="date" value={date} />
      <input type="hidden" name="status" value={status} />

      <button
        ref={triggerRef}
        type="button"
        disabled={pending}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={`Change status for ${date} (currently ${status})`}
        onClick={handleToggle}
        className="cursor-pointer rounded focus:outline-none focus:ring-2 focus:ring-teal-700"
      >
        <StatusBadge status={status} hasGap={hasGap} title={`${date}: ${status}`} />
      </button>

      {open && (
        <div
          ref={menuRef}
          role="listbox"
          aria-label={`Select status for ${date}`}
          style={{ top: `${coords.top}px`, left: `${coords.left}px` }}
          className="fixed z-50 w-[156px] rounded-lg border border-stone-200 bg-white p-1 text-left shadow-lg"
        >
          {OPTIONS.map((opt) => {
            const active = opt.value === status;
            return (
              <button
                key={opt.value}
                type="button"
                role="option"
                aria-selected={active}
                onClick={() => handleSelect(opt.value)}
                className={`flex w-full items-center justify-between rounded-md px-2.5 py-1.5 text-xs transition ${
                  active
                    ? "bg-teal-50 font-semibold text-teal-900"
                    : "text-stone-700 hover:bg-stone-100"
                }`}
              >
                <span>{opt.label}</span>
                {active && <span className="text-[10px] text-teal-700">✓</span>}
              </button>
            );
          })}
        </div>
      )}
    </form>
  );
}