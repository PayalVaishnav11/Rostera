
"use client";

import Link from "next/link";
import { useState } from "react";
import {
    AnimatePresence,
    motion,
    useMotionTemplate,
    useMotionValue,
} from "framer-motion";
import {
    AlertTriangle,
    ArrowRight,
    CalendarDays,
    CheckCircle2,
    Clock3,
    FileSpreadsheet,
    Layers,
    RefreshCw,
    ShieldCheck,
    Sparkles,
    UserCheck,
    UsersRound,
    Workflow,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";

type Stats = {
    employees: number;
    brands: number;
    pods: number;
    processes: number;
};

type ScenarioId = "single" | "multi" | "soft";

const SCENARIOS: Array<{
    id: ScenarioId;
    tab: string;
    brand: string;
    process: string;
    calendar: string;
    rule: string;
    statusTone: "rose" | "emerald" | "amber";
    statusLabel: string;
    coverage: string;
    headline: string;
    explanation: string;
    backup: string | null;
    cells: Array<{
        name: string;
        pod: string;
        days: Array<"W" | "O" | "L" | "C" | "H">;
    }>;
}> = [
    {
        id: "single",
        tab: "Single-Resource Brand",
        brand: "VelvetNest",
        process: "Customer Support (CS)",
        calendar: "365 Always On",
        rule: "minStaff: 1 · Sole assignee",
        statusTone: "rose",
        statusLabel: "Hard Gap Flagged",
        coverage: "0 / 1 staffed on Dec 10",
        headline: "VelvetNest / CS needs 1 on Dec 10 but 0 available.",
        explanation:
            "Aisha Khan is on planned leave and is the only assignee for VelvetNest. Instead of silently generating an invalid shift, Rostera flags every affected process and ranks cross-brand backups.",
        backup:
            "Suggested backups: Vikram Rao (Pod Beta · CS), Ananya Iyer (Pod Beta · CS)",
        cells: [
            {
                name: "Aisha Khan",
                pod: "Pod Alpha",
                days: ["W", "W", "L", "W", "W", "W", "W"],
            },
            {
                name: "Vikram Rao",
                pod: "Pod Beta (Backup)",
                days: ["W", "W", "W", "W", "W", "W", "O"],
            },
        ],
    },
    {
        id: "multi",
        tab: "Shared Process",
        brand: "CedarKitchen",
        process: "Customer Support (CS) + Retention",
        calendar: "365 CS · Sun/Hol Off RET",
        rule: "minStaff: 2 on CS · 1 on RET",
        statusTone: "rose",
        statusLabel: "Process-Level Check",
        coverage: "CS 1/2 (gap) · RET 1/1 (met)",
        headline: "Only impacted processes turn red when one person is off.",
        explanation:
            "When a shared CS assignee takes comp-off on Dec 12, CS drops below minStaff 2 and flags a hard conflict, while Retention stays green with its dedicated owner.",
        backup:
            "Suggested backups: Farhan Ali (Pod Beta · CS), Priya Nair (Pod Alpha · CS)",
        cells: [
            {
                name: "Nikhil Bose",
                pod: "Pod Beta · CS",
                days: ["W", "W", "W", "W", "C", "W", "W"],
            },
            {
                name: "Pooja Reddy",
                pod: "Pod Beta · CS",
                days: ["W", "W", "W", "W", "W", "W", "O"],
            },
            {
                name: "Sameer Q.",
                pod: "Pod Gamma · RET",
                days: ["W", "W", "W", "W", "W", "O", "W"],
            },
        ],
    },
    {
        id: "soft",
        tab: "Preference vs Coverage",
        brand: "GlowKart",
        process: "Customer Support (CS)",
        calendar: "365 Always On",
        rule: "minStaff: 1 · Soft Tue off",
        statusTone: "amber",
        statusLabel: "Soft Note Recorded",
        coverage: "1 / 1 staffed · Coverage preserved",
        headline: "Preferred weekly off yielded to client SLA.",
        explanation:
            "Rohan Mehta prefers Tuesdays off, but he is the sole CS owner for GlowKart on Dec 8. Hard coverage wins automatically and records a soft preference note for manager review.",
        backup: null,
        cells: [
            {
                name: "Rohan Mehta",
                pod: "Pod Alpha · CS",
                days: ["W", "W", "W", "W", "W", "W", "W"],
            },
        ],
    },
];

const CALENDAR_RULES = [
    {
        id: "ALWAYS_ON",
        label: "365 Always On",
        summary:
            "Operates every single day including Sundays and national holidays (ideal for frontline CS).",
        days: [
            { d: "Mon 21", open: true, tag: "Operating" },
            { d: "Tue 22", open: true, tag: "Operating" },
            { d: "Wed 23", open: true, tag: "Operating" },
            { d: "Thu 24", open: true, tag: "Operating" },
            { d: "Fri 25 · Xmas", open: true, tag: "Required" },
            { d: "Sat 26 · Box", open: true, tag: "Required" },
            { d: "Sun 27", open: true, tag: "Required" },
        ],
    },
    {
        id: "HOLIDAYS_OFF",
        label: "Daily Except Holidays",
        summary:
            "Runs 7 days a week including Sundays, pausing only on configured public holidays.",
        days: [
            { d: "Mon 21", open: true, tag: "Operating" },
            { d: "Tue 22", open: true, tag: "Operating" },
            { d: "Wed 23", open: true, tag: "Operating" },
            { d: "Thu 24", open: true, tag: "Operating" },
            { d: "Fri 25 · Xmas", open: false, tag: "Holiday Off" },
            { d: "Sat 26 · Box", open: false, tag: "Holiday Off" },
            { d: "Sun 27", open: true, tag: "Operating" },
        ],
    },
    {
        id: "SUNDAY_AND_HOLIDAYS_OFF",
        label: "Sunday + Holidays Off",
        summary:
            "Standard back-office schedule for ACC, NDR, and Retention workflows.",
        days: [
            { d: "Mon 21", open: true, tag: "Operating" },
            { d: "Tue 22", open: true, tag: "Operating" },
            { d: "Wed 23", open: true, tag: "Operating" },
            { d: "Thu 24", open: true, tag: "Operating" },
            { d: "Fri 25 · Xmas", open: false, tag: "Holiday Off" },
            { d: "Sat 26 · Box", open: false, tag: "Holiday Off" },
            { d: "Sun 27", open: false, tag: "Sunday Off" },
        ],
    },
] as const;

const CAPABILITIES = [
    {
        icon: Workflow,
        title: "Decoupled Brand & Employee Calendars",
        detail:
            "Every brand-process runs its own operating rule (365, Holidays Off, or Sun + Holidays Off) completely independent from individual weekly-off preferences and leaves.",
        accent: "text-teal-800 bg-teal-50",
    },
    {
        icon: AlertTriangle,
        title: "Zero Silent Failures",
        detail:
            "When leaves or unavailable blocks drop staffing below minStaff, the scheduler flags exact dates, affected brands, blocked assignees, and sole-resource warnings.",
        accent: "text-rose-700 bg-rose-50",
    },
    {
        icon: Layers,
        title: "5 Operational Views, 1 Source of Truth",
        detail:
            "Inspect Company, Pod, Brand, Process, and Employee schedules on a single synchronized grid with per-process daily coverage status rows.",
        accent: "text-sky-800 bg-sky-50",
    },
    {
        icon: RefreshCw,
        title: "Instant Mid-Month Revalidation",
        detail:
            "Record emergency leave or toggle a cell directly on the grid—only affected coverage is revalidated while unrelated weekly offs stay intact.",
        accent: "text-amber-800 bg-amber-50",
    },
    {
        icon: UserCheck,
        title: "Smart Backup Suggestions",
        detail:
            "Automatically surfaces available colleagues who already operate the same process on another brand, prioritizing members inside the same pod.",
        accent: "text-emerald-800 bg-emerald-50",
    },
    {
        icon: FileSpreadsheet,
        title: "Admin Control, CSV Export & REST API",
        detail:
            "Admins control setup, India holiday sync, draft-to-publish transitions, CSV downloads, and authenticated /api/v1 OpenAPI endpoints.",
        accent: "text-violet-800 bg-violet-50",
    },
];

const PIPELINE_STEPS = [
    {
        step: "01",
        title: "Model Workforce & SLAs",
        body: "Configure pods, employees, weekly-off preferences, brands, processes, and per-process minStaff rules directly in PostgreSQL.",
    },
    {
        step: "02",
        title: "Pass 1: Lock Hard Blocks",
        body: "Apply approved leaves, comp-offs, and explicit unavailable dates so blocked staff never count toward coverage.",
    },
    {
        step: "03",
        title: "Pass 2: Coverage-First Offs",
        body: "Grant preferred weekly offs and holidays only when every covered brand-process still satisfies minStaff.",
    },
    {
        step: "04",
        title: "Pass 3: Audit & Backups",
        body: "Emit plain-language hard gaps, soft preference notes, and ranked backup candidates ready for Admin review.",
    },
];

export function ProductLanding({ stats }: { stats: Stats }) {
    const [activeScenario, setActiveScenario] =
        useState<ScenarioId>("single");

    const [activeRule, setActiveRule] =
        useState<(typeof CALENDAR_RULES)[number]["id"]>("ALWAYS_ON");

    const scenario =
        SCENARIOS.find((item) => item.id === activeScenario) ?? SCENARIOS[0];

    const calendarRule =
        CALENDAR_RULES.find((item) => item.id === activeRule) ??
        CALENDAR_RULES[0];

    return (
        <div className="relative min-h-screen overflow-x-clip bg-[#f3efe7] text-stone-900">
            {/* Background decoration */}
            <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 opacity-45"
                style={{
                    backgroundImage:
                        "radial-gradient(#a8a29e 1px, transparent 1px)",
                    backgroundSize: "24px 24px",
                }}
            />

            <motion.div
                aria-hidden="true"
                animate={{
                    opacity: [0.45, 0.7, 0.45],
                    scale: [1, 1.06, 1],
                }}
                transition={{
                    duration: 9,
                    repeat: Infinity,
                    ease: "easeInOut",
                }}
                className="pointer-events-none absolute -top-36 left-1/2 h-[480px] w-[760px] -translate-x-1/2 rounded-full bg-[radial-gradient(circle,rgba(15,118,110,0.18)_0%,rgba(217,119,6,0.08)_45%,transparent_75%)] blur-3xl"
            />

            {/* Header */}
            <header className="sticky top-0 z-40 border-b border-stone-200/80 bg-[#f3efe7]/85 backdrop-blur-md">
                <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
                    <Link href="/" className="flex items-center gap-3">
                        <span className="grid h-9 w-9 place-items-center rounded-xl bg-teal-800 text-sm font-bold text-white shadow-sm">
                            R
                        </span>

                        <div>
                            <div className="text-sm font-semibold leading-none text-stone-900">
                                Rostera
                            </div>
                            <div className="mt-1 text-[10px] font-medium uppercase tracking-[0.16em] text-stone-500">
                                Smart Roster
                            </div>
                        </div>
                    </Link>

                    <nav className="hidden items-center gap-6 text-sm font-medium text-stone-600 md:flex">
                        <a href="#simulator" className="transition hover:text-stone-900">
                            Live Simulator
                        </a>
                        <a href="#capabilities" className="transition hover:text-stone-900">
                            Capabilities
                        </a>
                        <a href="#calendars" className="transition hover:text-stone-900">
                            Operating Calendars
                        </a>
                        <a href="#how-it-works" className="transition hover:text-stone-900">
                            Scheduler Engine
                        </a>
                    </nav>

                    <div className="flex items-center gap-2.5">
                        <Button
                            variant="outline"
                            size="sm"
                            className="border-stone-300 bg-white/90 text-stone-800 hover:bg-white"
                        >
                            <Link
                                href="/sign-in"
                                className="inline-flex h-auto items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/20"
                            >
                                Sign in
                            </Link>
                        </Button>

                        <ShimmerSignUpLink
                            href="/sign-up"
                            label="Sign up"
                            compact
                        />
                    </div>
                </div>
            </header>

            <main className="relative z-10">
                {/* Hero */}
                <section className="mx-auto max-w-7xl px-4 pb-16 pt-12 sm:px-6 lg:px-8 lg:pb-24 lg:pt-16">
                    <div className="grid items-center gap-10 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
                        <div>
                            <motion.div
                                initial={{ opacity: 0, y: 14 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ duration: 0.45 }}
                                className="inline-flex items-center gap-2 rounded-full border border-teal-800/20 bg-white/90 px-3.5 py-1.5 text-xs font-semibold text-teal-900 shadow-sm"
                            >
                                <Sparkles className="h-3.5 w-3.5 text-teal-700" />
                                Coverage-First CX & Operations Roster Engine · Admin Controlled
                            </motion.div>

                            <motion.h1
                                initial={{ opacity: 0, y: 18 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ duration: 0.55, delay: 0.08 }}
                                className="mt-5 text-4xl font-semibold tracking-tight text-stone-900 sm:text-5xl lg:leading-[1.08]"
                            >
                                Plan monthly rosters without leaving a single{" "}
                                <span className="relative inline-block text-teal-800">
                                    brand uncovered
                                    <motion.span
                                        initial={{ scaleX: 0 }}
                                        animate={{ scaleX: 1 }}
                                        transition={{
                                            duration: 0.65,
                                            delay: 0.45,
                                        }}
                                        className="absolute -bottom-1 left-0 h-1 w-full origin-left rounded-full bg-teal-700/35"
                                    />
                                </span>
                                .
                            </motion.h1>

                            <motion.p
                                initial={{ opacity: 0, y: 16 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ duration: 0.55, delay: 0.16 }}
                                className="mt-5 max-w-xl text-base leading-relaxed text-stone-600 sm:text-lg"
                            >
                                Rostera separates client operating calendars
                                from employee availability—solving multi-brand,
                                multi-process scheduling across pods, surfacing
                                hard gaps with backup suggestions before you
                                ever publish.
                            </motion.p>

                            <motion.div
                                initial={{ opacity: 0, y: 16 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ duration: 0.55, delay: 0.24 }}
                                className="mt-8 flex flex-wrap items-center gap-3.5"
                            >
                                <ShimmerSignUpLink
                                    href="/sign-up"
                                    label="Create Admin Account"
                                />

                                <Button
                                    variant="outline"
                                    className="h-auto rounded-xl border-stone-300 bg-white px-5 py-3 text-sm font-semibold text-stone-800 shadow-sm hover:bg-stone-50"
                                >
                                    <Link href="/sign-in">
                                        Sign in to Workspace
                                        <ArrowRight className="h-4 w-4 text-stone-500" />
                                    </Link>
                                </Button>
                            </motion.div>

                            {/* Live metrics */}
                            <motion.div
                                initial={{ opacity: 0, y: 16 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ duration: 0.55, delay: 0.32 }}
                                className="mt-10 grid grid-cols-2 gap-3 sm:grid-cols-4"
                            >
                                <StatPill
                                    icon={UsersRound}
                                    value={stats.employees}
                                    label="Employees"
                                />
                                <StatPill
                                    icon={Workflow}
                                    value={stats.brands}
                                    label="D2C Brands"
                                />
                                <StatPill
                                    icon={Layers}
                                    value={stats.pods}
                                    label="Ops Pods"
                                />
                                <StatPill
                                    icon={CalendarDays}
                                    value={stats.processes}
                                    label="Processes"
                                />
                            </motion.div>
                        </div>

                        {/* Interactive simulator */}
                        <motion.div
                            id="simulator"
                            initial={{ opacity: 0, y: 24, scale: 0.98 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            transition={{ duration: 0.6, delay: 0.2 }}
                        >
                            <Card className="relative overflow-hidden border-stone-200/90 bg-white/95 p-5 shadow-xl shadow-stone-900/5 backdrop-blur">
                                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 pb-4">
                                    <div>
                                        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-teal-800">
                                            Interactive Conflict Preview
                                        </p>
                                        <CardTitle className="mt-0.5 text-base">
                                            Test how Rostera evaluates real constraints
                                        </CardTitle>
                                    </div>

                                    <Badge variant="secondary" className="font-mono text-[11px]">
                                        Dec 2026 Demo
                                    </Badge>
                                </div>

                                {/* Scenario tabs */}
                                <div className="mt-4 flex flex-wrap gap-1.5 rounded-xl bg-stone-100 p-1">
                                    {SCENARIOS.map((item) => {
                                        const selected =
                                            item.id === activeScenario;

                                        return (
                                            <Button
                                                key={item.id}
                                                type="button"
                                                variant="ghost"
                                                onClick={() =>
                                                    setActiveScenario(item.id)
                                                }
                                                className={`relative h-auto min-h-9 flex-1 rounded-lg px-3 py-2 text-xs font-semibold ${
                                                    selected
                                                        ? "bg-white text-stone-900 shadow-sm hover:bg-white"
                                                        : "text-stone-600 hover:text-stone-900"
                                                }`}
                                            >
                                                {item.tab}
                                            </Button>
                                        );
                                    })}
                                </div>

                                <AnimatePresence mode="wait">
                                    <motion.div
                                        key={scenario.id}
                                        initial={{ opacity: 0, y: 10 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        exit={{ opacity: 0, y: -8 }}
                                        transition={{ duration: 0.22 }}
                                        className="mt-4 space-y-4"
                                    >
                                        <div className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-stone-200 bg-stone-50/70 p-3.5">
                                            <div>
                                                <div className="text-sm font-semibold text-stone-900">
                                                    {scenario.brand} ·{" "}
                                                    <span className="text-teal-800">
                                                        {scenario.process}
                                                    </span>
                                                </div>
                                                <div className="mt-1 flex flex-wrap gap-2 text-[11px] text-stone-500">
                                                    <span>{scenario.calendar}</span>
                                                    <span>·</span>
                                                    <span>{scenario.rule}</span>
                                                </div>
                                            </div>

                                            <Badge
                                                variant="outline"
                                                className={
                                                    scenario.statusTone === "rose"
                                                        ? "border-rose-200 bg-rose-100 text-rose-800"
                                                        : scenario.statusTone === "amber"
                                                          ? "border-amber-200 bg-amber-100 text-amber-900"
                                                          : "border-emerald-200 bg-emerald-100 text-emerald-800"
                                                }
                                            >
                                                {scenario.statusTone === "rose" ? (
                                                    <AlertTriangle className="mr-1 h-3 w-3" />
                                                ) : (
                                                    <Clock3 className="mr-1 h-3 w-3" />
                                                )}
                                                {scenario.statusLabel}
                                            </Badge>
                                        </div>

                                        {/* Mini roster */}
                                        <div className="overflow-hidden rounded-xl border border-stone-200">
                                            <div className="grid grid-cols-[1.4fr_repeat(7,minmax(0,1fr))] border-b border-stone-200 bg-stone-50 px-3 py-2 text-[10px] font-semibold uppercase tracking-wide text-stone-500">
                                                <span>Assignee</span>
                                                {["M", "T", "W", "T", "F", "S", "S"].map(
                                                    (day, index) => (
                                                        <span
                                                            key={`${day}-${index}`}
                                                            className="text-center"
                                                        >
                                                            {day}
                                                        </span>
                                                    ),
                                                )}
                                            </div>

                                            <div className="divide-y divide-stone-100 bg-white">
                                                {scenario.cells.map((row) => (
                                                    <div
                                                        key={row.name}
                                                        className="grid grid-cols-[1.4fr_repeat(7,minmax(0,1fr))] items-center px-3 py-2.5 text-xs"
                                                    >
                                                        <div className="min-w-0 pr-2">
                                                            <p className="truncate font-medium text-stone-900">
                                                                {row.name}
                                                            </p>
                                                            <p className="truncate text-[10px] text-stone-500">
                                                                {row.pod}
                                                            </p>
                                                        </div>

                                                        {row.days.map((code, index) => (
                                                            <div
                                                                key={`${row.name}-${index}`}
                                                                className="flex justify-center"
                                                            >
                                                                <MiniCell code={code} />
                                                            </div>
                                                        ))}
                                                    </div>
                                                ))}
                                            </div>
                                        </div>

                                        {/* Conflict note */}
                                        <div
                                            className={`rounded-xl border p-3.5 text-xs leading-relaxed ${
                                                scenario.statusTone === "rose"
                                                    ? "border-rose-200 bg-rose-50/70 text-rose-950"
                                                    : scenario.statusTone === "amber"
                                                      ? "border-amber-200 bg-amber-50/70 text-amber-950"
                                                      : "border-emerald-200 bg-emerald-50/70 text-emerald-950"
                                            }`}
                                        >
                                            <div className="flex flex-wrap items-center justify-between gap-2 font-semibold">
                                                <span>{scenario.headline}</span>
                                                <span className="shrink-0 font-mono text-[11px]">
                                                    {scenario.coverage}
                                                </span>
                                            </div>
                                            <p className="mt-1.5 text-stone-700">
                                                {scenario.explanation}
                                            </p>

                                            {scenario.backup && (
                                                <div className="mt-2.5 rounded-lg bg-teal-900/5 px-2.5 py-2 font-medium text-teal-900">
                                                    {scenario.backup}
                                                </div>
                                            )}
                                        </div>
                                    </motion.div>
                                </AnimatePresence>
                            </Card>
                        </motion.div>
                    </div>
                </section>

                {/* Capabilities */}
                <section
                    id="capabilities"
                    className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8"
                >
                    <div className="max-w-2xl">
                        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-teal-800">
                            Built for real CX operations
                        </p>
                        <h2 className="mt-2 text-3xl font-semibold tracking-tight text-stone-900">
                            Solve the scheduling problem, not just a calendar view
                        </h2>
                        <p className="mt-2.5 text-sm leading-relaxed text-stone-600 sm:text-base">
                            Every rule is stored in PostgreSQL—brands,
                            processes, pod leads, staffing minimums, public
                            holidays, and leaves—so operations managers adapt
                            schedules without touching code.
                        </p>
                    </div>

                    <div className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                        {CAPABILITIES.map((item, index) => (
                            <SpotlightCard
                                key={item.title}
                                delay={index * 0.05}
                            >
                                <span
                                    className={`inline-flex h-10 w-10 items-center justify-center rounded-xl ${item.accent}`}
                                >
                                    <item.icon className="h-5 w-5" />
                                </span>
                                <h3 className="mt-4 text-base font-semibold text-stone-900">
                                    {item.title}
                                </h3>
                                <p className="mt-2 text-sm leading-relaxed text-stone-600">
                                    {item.detail}
                                </p>
                            </SpotlightCard>
                        ))}
                    </div>
                </section>

                {/* Operating calendars */}
                <section
                    id="calendars"
                    className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8"
                >
                    <Card className="border-stone-200 bg-white p-6 shadow-sm sm:p-8">
                        <div className="flex flex-wrap items-end justify-between gap-4">
                            <div>
                                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-teal-800">
                                    Client-Specific Operating Rules
                                </p>
                                <CardTitle className="mt-1.5 text-2xl">
                                    Different processes on the same brand follow different calendars
                                </CardTitle>
                            </div>

                            <div className="flex flex-wrap gap-1.5 rounded-xl bg-stone-100 p-1">
                                {CALENDAR_RULES.map((rule) => {
                                    const active = rule.id === activeRule;

                                    return (
                                        <Button
                                            key={rule.id}
                                            type="button"
                                            variant="ghost"
                                            onClick={() =>
                                                setActiveRule(rule.id)
                                            }
                                            className={`h-auto rounded-lg px-3 py-2 text-xs font-semibold ${
                                                active
                                                    ? "bg-white text-stone-900 shadow-sm hover:bg-white"
                                                    : "text-stone-600 hover:text-stone-900"
                                            }`}
                                        >
                                            {rule.label}
                                        </Button>
                                    );
                                })}
                            </div>
                        </div>

                        <p className="mt-4 text-sm text-stone-600">
                            {calendarRule.summary}
                        </p>

                        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
                            {calendarRule.days.map((day, index) => (
                                <motion.div
                                    key={`${calendarRule.id}-${day.d}`}
                                    initial={{ opacity: 0, y: 8 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{
                                        duration: 0.25,
                                        delay: index * 0.03,
                                    }}
                                >
                                    <Card
                                        className={`gap-0 rounded-xl p-3.5 shadow-none ${
                                            day.open
                                                ? "border-teal-200 bg-teal-50/60"
                                                : "border-stone-200 bg-stone-100/80"
                                        }`}
                                    >
                                        <CardContent className="p-0">
                                            <p className="text-xs font-semibold text-stone-800">
                                                {day.d}
                                            </p>
                                            <div className="mt-3 flex items-center gap-1.5 text-xs font-semibold">
                                                {day.open ? (
                                                    <>
                                                        <CheckCircle2 className="h-3.5 w-3.5 text-teal-700" />
                                                        <span className="text-teal-900">
                                                            {day.tag}
                                                        </span>
                                                    </>
                                                ) : (
                                                    <>
                                                        <Clock3 className="h-3.5 w-3.5 text-stone-500" />
                                                        <span className="text-stone-600">
                                                            {day.tag}
                                                        </span>
                                                    </>
                                                )}
                                            </div>
                                        </CardContent>
                                    </Card>
                                </motion.div>
                            ))}
                        </div>
                    </Card>
                </section>

                {/* Scheduler pipeline */}
                <section
                    id="how-it-works"
                    className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8"
                >
                    <div className="max-w-2xl">
                        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-teal-800">
                            Deterministic Coverage Engine
                        </p>
                        <h2 className="mt-2 text-3xl font-semibold tracking-tight text-stone-900">
                            How every monthly roster is generated & verified
                        </h2>
                    </div>

                    <div className="mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                        {PIPELINE_STEPS.map((item, index) => (
                            <motion.div
                                key={item.step}
                                initial={{ opacity: 0, y: 20 }}
                                whileInView={{ opacity: 1, y: 0 }}
                                viewport={{ once: true, amount: 0.3 }}
                                transition={{
                                    duration: 0.45,
                                    delay: index * 0.08,
                                }}
                                whileHover={{ y: -4 }}
                            >
                                <Card className="h-full overflow-hidden border-stone-200 bg-white p-5 shadow-sm transition-shadow hover:shadow-md">
                                    <CardContent className="p-0">
                                        <span className="font-mono text-xs font-semibold text-teal-800">
                                            STEP {item.step}
                                        </span>
                                        <CardTitle className="mt-2.5 text-base">
                                            {item.title}
                                        </CardTitle>
                                        <CardDescription className="mt-2 text-sm leading-relaxed">
                                            {item.body}
                                        </CardDescription>
                                    </CardContent>
                                </Card>
                            </motion.div>
                        ))}
                    </div>
                </section>

                {/* Bottom CTA */}
                <section className="mx-auto max-w-7xl px-4 pb-20 pt-6 sm:px-6 lg:px-8">
                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        whileInView={{ opacity: 1, y: 0 }}
                        viewport={{ once: true, amount: 0.3 }}
                        transition={{ duration: 0.5 }}
                    >
                        <Card className="relative overflow-hidden rounded-3xl border-stone-900 bg-stone-900 px-6 py-12 text-white shadow-2xl sm:px-12">
                            <motion.div
                                aria-hidden="true"
                                animate={{
                                    x: ["-10%", "15%", "-10%"],
                                    opacity: [0.35, 0.55, 0.35],
                                }}
                                transition={{
                                    duration: 10,
                                    repeat: Infinity,
                                    ease: "easeInOut",
                                }}
                                className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-teal-500/30 blur-3xl"
                            />

                            <CardContent className="relative z-10 flex flex-col items-start justify-between gap-8 p-0 lg:flex-row lg:items-center">
                                <div className="max-w-2xl">
                                    <Badge
                                        variant="outline"
                                        className="border-white/15 bg-white/10 text-teal-200"
                                    >
                                        <ShieldCheck className="mr-1 h-3.5 w-3.5" />
                                        Single Admin Role · Full Operations Control
                                    </Badge>

                                    <h2 className="mt-4 text-3xl font-semibold tracking-tight sm:text-4xl">
                                        Ready to generate and audit your December 2026 roster?
                                    </h2>

                                    <p className="mt-3 text-sm leading-relaxed text-stone-300 sm:text-base">
                                        Create an Admin account in seconds to
                                        explore the live seeded workforce, test
                                        leave impacts, inspect conflicts, and
                                        export schedules to CSV.
                                    </p>
                                </div>

                                <div className="flex flex-wrap items-center gap-3">
                                    <ShimmerSignUpLink
                                        href="/sign-up"
                                        label="Sign up as Admin"
                                        darkSurface
                                    />

                                    <Button
                                        variant="outline"
                                        className="h-auto rounded-xl border-white/20 bg-white/10 px-5 py-3 text-sm font-semibold text-white hover:bg-white/20 hover:text-white"
                                    >
                                      <Link
                                          href="/sign-in"
                                          className="inline-flex h-auto items-center gap-2 rounded-xl border border-white/20 bg-white/10 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/20"
                                      >
                                          Sign in
                                      </Link>
                                    </Button>
                                </div>
                            </CardContent>
                        </Card>
                    </motion.div>
                </section>
            </main>
        </div>
    );
}

function ShimmerSignUpLink({
    href,
    label,
    compact = false,
    darkSurface = false,
}: {
    href: string;
    label: string;
    compact?: boolean;
    darkSurface?: boolean;
}) {
    return (
        <motion.div
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
            className="inline-block"
        >
            <Link
                href={href}
                className={`group relative inline-flex items-center gap-2 overflow-hidden font-semibold transition ${
                    compact
                        ? "rounded-lg px-3.5 py-2 text-xs sm:text-sm"
                        : "rounded-xl px-5 py-3 text-sm"
                } ${
                    darkSurface
                        ? "bg-teal-500 text-stone-950 shadow-lg shadow-teal-500/20 hover:bg-teal-400"
                        : "bg-teal-800 text-white shadow-md shadow-teal-900/15 hover:bg-teal-900"
                }`}
            >
                <motion.span
                    aria-hidden="true"
                    animate={{ x: ["-120%", "220%"] }}
                    transition={{
                        duration: 2.8,
                        repeat: Infinity,
                        ease: "easeInOut",
                        repeatDelay: 1.5,
                    }}
                    className="pointer-events-none absolute inset-y-0 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-white/25 to-transparent"
                />
                <span className="relative z-10">{label}</span>
                <ArrowRight className="relative z-10 h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            </Link>
        </motion.div>
    );
}

function SpotlightCard({
    children,
    delay = 0,
}: {
    children: React.ReactNode;
    delay?: number;
}) {
    const mouseX = useMotionValue(-200);
    const mouseY = useMotionValue(-200);

    const background = useMotionTemplate`
        radial-gradient(
            260px circle at ${mouseX}px ${mouseY}px,
            rgba(15, 118, 110, 0.11),
            transparent 80%
        )
    `;

    return (
        <motion.div
            initial={{ opacity: 0, y: 18 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.25 }}
            transition={{ duration: 0.45, delay }}
            onMouseMove={(event) => {
                const rect = event.currentTarget.getBoundingClientRect();
                mouseX.set(event.clientX - rect.left);
                mouseY.set(event.clientY - rect.top);
            }}
            onMouseLeave={() => {
                mouseX.set(-200);
                mouseY.set(-200);
            }}
            className="group relative"
        >
            <Card className="relative h-full overflow-hidden border-stone-200 bg-white p-6 shadow-sm transition hover:border-teal-700/30 hover:shadow-md">
                <motion.div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100"
                    style={{ background }}
                />
                <CardContent className="relative z-10 p-0">
                    {children}
                </CardContent>
            </Card>
        </motion.div>
    );
}

function StatPill({
    icon: Icon,
    value,
    label,
}: {
    icon: React.ComponentType<{ className?: string }>;
    value: number;
    label: string;
}) {
    return (
        <Card className="gap-0 rounded-xl border-stone-200/90 bg-white/90 px-3.5 py-3 shadow-sm">
            <CardContent className="flex items-center gap-3 p-0">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-teal-50 text-teal-800">
                    <Icon className="h-4 w-4" />
                </span>

                <div className="min-w-0">
                    <p className="text-lg font-semibold leading-none tabular-nums text-stone-900">
                        {value.toLocaleString()}
                    </p>
                    <p className="mt-1 truncate text-[11px] font-medium text-stone-500">
                        {label}
                    </p>
                </div>
            </CardContent>
        </Card>
    );
}

function MiniCell({
    code,
}: {
    code: "W" | "O" | "L" | "C" | "H";
}) {
    const styles = {
        W: "bg-emerald-50 text-emerald-800 border-emerald-200",
        O: "bg-stone-100 text-stone-600 border-stone-200",
        L: "bg-rose-100 text-rose-800 border-rose-300 ring-2 ring-rose-500/30",
        C: "bg-amber-100 text-amber-900 border-amber-300 ring-2 ring-amber-500/30",
        H: "bg-sky-50 text-sky-800 border-sky-200",
    };

    return (
        <span
            className={`grid h-6 w-6 place-items-center rounded-md border font-mono text-[10px] font-semibold ${styles[code]}`}
        >
            {code}
        </span>
    );
}
