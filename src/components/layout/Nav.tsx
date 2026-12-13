
"use client";

import Link from "next/link";
import { usePathname,useRouter, useSearchParams } from "next/navigation";
import { UserButton, useUser } from "@clerk/nextjs";
import {
    CalendarDays,
    Clock3,
    Grid2X2,
    LayoutDashboard,
    Link2,
    SlidersHorizontal,
    Users,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import type { AppRole } from "@prisma/client";

import { Button } from "@/components/ui/button";

type NavLink = {
    href: string;
    label: string;
    icon: LucideIcon;
    tab?: string;
    section?: string;
    view?: string;
    workspace?: string;
};

const primaryLinks: NavLink[] = [
    { href: "/", label: "Overview", icon: LayoutDashboard },
    { href: "/roster", label: "Roster", icon: CalendarDays },
];

const adminLinks: NavLink[] = [
    {
        href: "/setup?tab=workforce",
        tab: "workforce",
        label: "Employees",
        icon: Users,
    },
    {
        href: "/setup?tab=coverage&section=rules",
        tab: "coverage",
        section: "rules",
        label: "Coverage",
        icon: SlidersHorizontal,
    },
    {
        href: "/setup?tab=coverage&section=assignments",
        tab: "coverage",
        section: "assignments",
        label: "Assignments",
        icon: Link2,
    },
    {
        href: "/setup?tab=availability&section=holidays",
        tab: "availability",
        section: "holidays",
        label: "Holidays",
        icon: CalendarDays,
    },
    {
        href: "/setup?tab=availability&section=leave",
        tab: "availability",
        section: "leave",
        label: "Availability",
        icon: Clock3,
    },
];

const reportingLinks: NavLink[] = [
    {
        href: "/roster?workspace=schedule&view=brand",
        workspace: "schedule",
        view: "brand",
        label: "Brand coverage",
        icon: Grid2X2,
    },
    {
        href: "/api/export",
        label: "Exports",
        icon: CalendarDays,
    },
];

const requestLinks: NavLink[] = [
    {
        href: "/roster?workspace=changes",
        workspace: "changes",
        label: "Leave requests",
        icon: Clock3,
    },
];

function SidebarGroup({
    label,
    children,
}: {
    label: string;
    children: ReactNode;
}) {
    return (
        <section className="mb-6">
            <h2 className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-[0.16em] text-stone-400">
                {label}
            </h2>

            <div className="space-y-1">{children}</div>
        </section>
    );
}

function SidebarLink({
    href,
    label,
    icon: Icon,
    active,
}: {
    href: string;
    label: string;
    icon: LucideIcon;
    active: boolean;
}) {
    const router = useRouter();

    return (
        <Button
            type="button"
            variant="ghost"
            onClick={() => router.push(href)}
            aria-current={active ? "page" : undefined}
            className={`h-10 w-full justify-start gap-3 rounded-lg px-3 text-sm font-medium transition-colors ${
                active
                    ? "bg-teal-800 text-white shadow-sm hover:bg-teal-900 hover:text-white"
                    : "text-stone-600 hover:bg-stone-200/70 hover:text-stone-900"
            }`}
        >
            <Icon className="h-4 w-4 shrink-0" />
            <span>{label}</span>
        </Button>
    );
}


function MobileNavLink({
    link,
    active,
}: {
    link: NavLink;
    active: boolean;
}) {
    const router = useRouter();
    const Icon = link.icon;

    return (
        <Button
            type="button"
            size="sm"
            variant="ghost"
            onClick={() => router.push(link.href)}
            aria-current={active ? "page" : undefined}
            className={`h-9 shrink-0 gap-1.5 rounded-lg px-3 text-xs ${
                active
                    ? "bg-teal-800 text-white hover:bg-teal-900 hover:text-white"
                    : "text-stone-600 hover:bg-stone-200/70 hover:text-stone-900"
            }`}
        >
            <Icon className="h-3.5 w-3.5" />
            {link.label}
        </Button>
    );
}

export function Nav({
    current,
    role,
}: {
    current?: string;
    role: AppRole;
}) {
    const pathname = usePathname();
    const searchParams = useSearchParams();
    const { user } = useUser();

    const activeTab = searchParams.get("tab");
    const activeSection = searchParams.get("section") || "";
    const activeWorkspace = searchParams.get("workspace");
    const activeView = searchParams.get("view");

    const isSetup = pathname.startsWith("/setup");
    const isRoster = pathname.startsWith("/roster");
    const isOverview = pathname === "/";

    const isAdmin = role === "ADMIN";
    const isPodLead = role === "POD_LEAD";

    const roleLabel = isAdmin
        ? "Company admin"
        : isPodLead
          ? "Pod lead"
          : "Employee";

    const roleRosterLabel = isAdmin
        ? "Company roster"
        : isPodLead
          ? "My pod"
          : "My schedule";

    const isLinkActive = (link: NavLink) => {
        if (link.href === "/") {
            return isOverview;
        }

        if (link.href === "/roster") {
            return isRoster && !activeWorkspace;
        }

        if (link.tab) {
            return (
                isSetup &&
                activeTab === link.tab &&
                activeSection === (link.section || "")
            );
        }

        if (link.workspace) {
            return (
                isRoster &&
                activeWorkspace === link.workspace &&
                (!link.view || activeView === link.view)
            );
        }

        if (link.href === "/api/export") {
            return pathname.startsWith("/api/export");
        }

        return pathname === link.href;
    };

    const mobileLinks: NavLink[] = [
        {
            href: "/",
            label: "Overview",
            icon: LayoutDashboard,
        },
        {
            href: "/roster",
            label: roleRosterLabel,
            icon: CalendarDays,
        },
        ...(isAdmin
            ? [
                  {
                      href: "/setup?tab=workforce",
                      label: "Setup",
                      icon: SlidersHorizontal,
                  },
              ]
            : requestLinks),
    ];

    const userName =
        user?.fullName ||
        user?.primaryEmailAddress?.emailAddress ||
        "Account";

    return (
        <>
            {/* Desktop sidebar */}
            <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-stone-200 bg-[#f8f6f1] lg:flex">
                {/* Brand */}
                <div className="flex h-16 items-center border-b border-stone-200 px-5">
                    <Link href="/" className="flex items-center gap-3">
                        <span className="grid h-9 w-9 place-items-center rounded-xl bg-teal-800 text-sm font-bold text-white shadow-sm">
                            R
                        </span>

                        <div>
                            <div className="font-semibold leading-none text-stone-900">
                                Rostera
                            </div>

                            <div className="mt-1 text-[10px] font-medium uppercase tracking-[0.16em] text-stone-500">
                                Smart Roster
                            </div>
                        </div>
                    </Link>
                </div>

                {/* Navigation links */}
                <nav
                    aria-label="Main navigation"
                    className="flex-1 overflow-y-auto px-3 py-5"
                >
                    <SidebarGroup label="Workspace">
                        {primaryLinks.map((link) => {
                            const updatedLink =
                                link.href === "/roster"
                                    ? {
                                          ...link,
                                          label: roleRosterLabel,
                                      }
                                    : link;

                            return (
                                <SidebarLink
                                    key={link.href}
                                    {...updatedLink}
                                    active={isLinkActive(link)}
                                />
                            );
                        })}

                        {requestLinks.map((link) => (
                            <SidebarLink
                                key={link.href}
                                {...link}
                                active={isLinkActive(link)}
                            />
                        ))}
                    </SidebarGroup>

                    {isAdmin && (
                        <SidebarGroup label="Manage">
                            {adminLinks.map((link) => (
                                <SidebarLink
                                    key={link.href}
                                    {...link}
                                    active={isLinkActive(link)}
                                />
                            ))}
                        </SidebarGroup>
                    )}

                    {isAdmin && (
                        <SidebarGroup label="Reporting">
                            {reportingLinks.map((link) => (
                                <SidebarLink
                                    key={link.href}
                                    {...link}
                                    active={isLinkActive(link)}
                                />
                            ))}
                        </SidebarGroup>
                    )}
                </nav>

                {/* User account */}
                <div className="border-t border-stone-200 p-3">
                    <div className="flex items-center gap-3 rounded-xl px-2 py-2">
                        <UserButton />

                        <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-stone-900">
                                {userName}
                            </p>

                            <p className="text-xs text-stone-500">
                                {roleLabel}
                            </p>
                        </div>
                    </div>
                </div>
            </aside>

            {/* Mobile navigation */}
            <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-3 border-b border-stone-200 bg-[#f8f6f1]/95 px-3 backdrop-blur lg:hidden">
                <Link
                    href="/"
                    className="flex shrink-0 items-center gap-2 font-semibold text-stone-900"
                >
                    <span className="grid h-8 w-8 place-items-center rounded-lg bg-teal-800 text-xs text-white">
                        R
                    </span>

                    Rostera
                </Link>

                <nav
                    aria-label="Mobile navigation"
                    className="flex min-w-0 items-center gap-1 overflow-x-auto"
                >
                    {mobileLinks.map((link) => (
                        <MobileNavLink
                            key={link.href}
                            link={link}
                            active={isLinkActive(link)}
                        />
                    ))}
                </nav>
            </header>
        </>
    );
}
