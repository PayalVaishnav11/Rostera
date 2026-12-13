
import Link from "next/link";
import {
  CalendarDays,
  Clock3,
  Link2,
  SlidersHorizontal,
  UsersRound,
} from "lucide-react";

import type {
  SetupSectionKey,
  SetupTab,
} from "@/features/setup/types/setup.types";

type SetupNavigationProps = {
  tab: SetupTab;
  section?: SetupSectionKey;
};

const navigationItems = [
  {
    key: "workforce",
    label: "Workforce",
    section: undefined,
    icon: UsersRound,
  },
  {
    key: "coverage",
    label: "Coverage",
    section: "rules",
    icon: SlidersHorizontal,
  },
  {
    key: "coverage",
    label: "Assignments",
    section: "assignments",
    icon: Link2,
  },
  {
    key: "availability",
    label: "Holidays",
    section: "holidays",
    icon: CalendarDays,
  },
  {
    key: "availability",
    label: "Availability",
    section: "leave",
    icon: Clock3,
  },
] as const;

export function SetupNavigation({
  tab,
  section,
}: SetupNavigationProps) {
  return (
    <nav
      aria-label="Setup sections"
      className="sticky top-14 z-10 -mx-1 flex gap-1 overflow-x-auto rounded-xl border border-stone-200 bg-white p-1 shadow-sm lg:top-0"
    >
      {navigationItems.map((item) => {
        const active =
          tab === item.key && section === item.section;

        const href = `/setup?tab=${item.key}${
          item.section ? `&section=${item.section}` : ""
        }`;

        const Icon = item.icon;

        return (
          <Link
            key={`${item.key}-${item.label}`}
            href={href}
            aria-current={active ? "page" : undefined}
            className={`inline-flex shrink-0 items-center gap-2 rounded-lg px-3.5 py-2.5 text-sm font-medium transition ${
              active
                ? "bg-teal-800 text-white shadow-sm"
                : "text-stone-600 hover:bg-stone-100 hover:text-stone-900"
            }`}
          >
            <Icon className="size-4" />
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
