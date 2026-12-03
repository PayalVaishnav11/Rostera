"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { UserButton, useUser } from "@clerk/nextjs";
import type { AppRole } from "@prisma/client";

const primaryLinks = [
  { href: "/", label: "Overview", icon: "grid" },
  { href: "/roster", label: "Roster", icon: "calendar" },
];

const manageLinks = [
  { href: "/setup?tab=workforce", tab: "workforce", section: "", label: "Employees", icon: "users" },
  { href: "/setup?tab=coverage&section=rules", tab: "coverage", section: "rules", label: "Coverage", icon: "sliders" },
  { href: "/setup?tab=coverage&section=assignments", tab: "coverage", section: "assignments", label: "Assignments", icon: "link" },
  { href: "/setup?tab=availability&section=holidays", tab: "availability", section: "holidays", label: "Holidays", icon: "calendar" },
  { href: "/setup?tab=availability&section=leave", tab: "availability", section: "leave", label: "Availability", icon: "clock" },
];

function Icon({ name }: { name: string }) {
  const paths: Record<string, React.ReactNode> = {
    grid: (
      <>
        <rect x="3" y="3" width="7" height="7" rx="1" />
        <rect x="14" y="3" width="7" height="7" rx="1" />
        <rect x="3" y="14" width="7" height="7" rx="1" />
        <rect x="14" y="14" width="7" height="7" rx="1" />
      </>
    ),
    calendar: (
      <>
        <rect x="3" y="5" width="18" height="16" rx="2" />
        <path d="M16 3v4M8 3v4M3 10h18" />
      </>
    ),
    users: (
      <>
        <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />
      </>
    ),
    link: (
      <>
        <path d="M10 13a5 5 0 0 0 7.54.54l2-2a5 5 0 0 0-7.07-7.07l-1.15 1.15" />
        <path d="M14 11a5 5 0 0 0-7.54-.54l-2 2a5 5 0 0 0 7.07 7.07l1.15-1.15" />
      </>
    ),
    sliders: (
      <>
        <path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6" />
      </>
    ),
    clock: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 2" />
      </>
    ),
  };

  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className="h-4 w-4"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {paths[name]}
    </svg>
  );
}

export function Nav({ current, role }: { current?: string; role: AppRole }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { user } = useUser();
  const activeTab = searchParams.get("tab");
  const activeSection = searchParams.get("section") || "";
  const rosterActive = pathname.startsWith("/roster");
  const setupActive = pathname.startsWith("/setup");

  return (
    <>
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-stone-200 bg-[#f8f6f1] lg:flex">
        <div className="flex h-16 items-center border-b border-stone-200 px-5">
          <Link href="/" className="flex items-center gap-3">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-teal-800 text-sm font-bold text-white shadow-sm">
              DS
            </span>
            <div>
              <div className="font-semibold leading-none text-stone-900">
                DataStraw
              </div>
              <div className="mt-1 text-[10px] font-medium uppercase tracking-[0.16em] text-stone-500">
                Smart Roster
              </div>
            </div>
          </Link>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-5">
          <SidebarGroup label="Workspace">
            {primaryLinks.map((link) => (
              <SidebarLink
                key={link.href}
                {...link}
                active={
                  link.href === "/"
                    ? current === "/"
                    : rosterActive
                }
              />
            ))}
          </SidebarGroup>

          {role === "ADMIN" && (
            <SidebarGroup label="Manage">
              {manageLinks.map((link) => (
                <SidebarLink
                  key={link.href}
                  href={link.href}
                  label={link.label}
                  icon={link.icon}
                  active={setupActive && activeTab === link.tab && activeSection === (link.section || "")}
                />
              ))}
            </SidebarGroup>
          )}

          {role === "ADMIN" && (
            <SidebarGroup label="Reporting">
              <SidebarLink
                href="/roster?view=brand"
                label="Brand coverage"
                icon="grid"
                active={false}
              />
              <SidebarLink
                href="/api/export"
                label="Exports"
                icon="calendar"
                active={false}
              />
            </SidebarGroup>
          )}
        </nav>

        <div className="border-t border-stone-200 p-3">
          <div className="flex items-center gap-3 rounded-xl px-2 py-2">
            <UserButton />
            <div className="min-w-0">
              <div className="truncate text-sm font-medium text-stone-900">
                {user?.fullName || user?.primaryEmailAddress?.emailAddress || "Account"}
              </div>
              <div className="text-xs text-stone-500">
                {role === "ADMIN" ? "Company admin" : role === "POD_LEAD" ? "Pod lead" : "Employee"}
              </div>
            </div>
          </div>
        </div>
      </aside>

      <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-stone-200 bg-[#f8f6f1]/95 px-4 backdrop-blur lg:hidden">
        <Link
          href="/"
          className="flex items-center gap-2 font-semibold text-stone-900"
        >
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-teal-800 text-xs text-white">
            DS
          </span>
          DataStraw
        </Link>
        <nav className="flex gap-1 text-xs">
          {[
            ...primaryLinks,
            ...(role === "ADMIN" ? [{ href: "/setup?tab=workforce", label: "Setup", icon: "sliders" }] : []),
          ].map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={`rounded-lg px-2.5 py-2 ${link.href === current ||
                (link.href === "/setup" && setupActive)
                ? "bg-stone-900 text-white"
                : "text-stone-600"
                }`}
            >
              {link.label}
            </Link>
          ))}
        </nav>
      </header>
    </>
  );
}

function SidebarGroup({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="mb-6">
      <div className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-stone-400">
        {label}
      </div>
      <div className="space-y-1">{children}</div>
    </div>
  );
}

function SidebarLink({
  href,
  label,
  icon,
  active,
}: {
  href: string;
  label: string;
  icon: string;
  active: boolean;
}) {
  return (
    <Link
      href={href}
      className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition ${active
        ? "bg-teal-800 text-white shadow-sm"
        : "text-stone-600 hover:bg-stone-200/70 hover:text-stone-900"
        }`}
    >
      <Icon name={icon} />
      <span>{label}</span>
    </Link>
  );
}
