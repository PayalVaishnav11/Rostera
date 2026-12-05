"use client";

import { useState } from "react";
import { Search, BriefcaseBusiness, UserRound, X } from "lucide-react";

type EmployeeRow = {
    id: string;
    name: string;
    role: string;
    podName: string | null;
    preferredWeeklyOff: number;
    assignments: number;
    accountStatus: string | null;
};

type AssignmentRow = {
    id: string;
    employee: string;
    pod: string;
    brand: string;
    process: string;
};

const weekdays = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export function EmployeeDirectory({ employees }: { employees: EmployeeRow[] }) {
    const [query, setQuery] = useState("");
    const [pod, setPod] = useState("all");
    const pods = [...new Set(employees.map((employee) => employee.podName).filter(Boolean))] as string[];
    const normalized = query.trim().toLowerCase();
    const filtered = employees.filter((employee) => {
        const matchesText = !normalized || [employee.name, employee.role, employee.podName ?? ""]
            .some((value) => value.toLowerCase().includes(normalized));
        const matchesPod = pod === "all" || (pod === "unassigned" ? !employee.podName : employee.podName === pod);
        return matchesText && matchesPod;
    });

    return (
        <section className="overflow-hidden rounded-xl border border-stone-200 bg-white shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-100 px-4 py-4">
                <div>
                    <h3 className="font-semibold text-stone-900">Employee directory</h3>
                    <p className="mt-1 text-xs text-stone-500">{filtered.length} of {employees.length} team members</p>
                </div>
                <div className="flex w-full flex-wrap gap-2 sm:w-auto">
                    <label className="relative min-w-48 flex-1 sm:flex-none">
                        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                        <span className="sr-only">Search employees</span>
                        <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search people" className="w-full rounded-lg border border-stone-200 bg-white py-2 pl-9 pr-8 text-sm outline-none transition focus:border-teal-700 focus:ring-2 focus:ring-teal-100" />
                        {query && <button type="button" aria-label="Clear search" onClick={() => setQuery("")} className="absolute right-2 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700"><X className="h-4 w-4" /></button>}
                    </label>
                    <select aria-label="Filter by pod" value={pod} onChange={(event) => setPod(event.target.value)} className="rounded-lg border border-stone-200 bg-white px-3 py-2 text-sm text-stone-700">
                        <option value="all">All pods</option>
                        <option value="unassigned">Unassigned</option>
                        {pods.map((name) => <option key={name} value={name}>{name}</option>)}
                    </select>
                </div>
            </div>
            <div className="max-h-105 overflow-auto">
                <table className="min-w-full text-left text-sm">
                    <thead className="sticky top-0 z-10 bg-stone-50 text-[11px] uppercase tracking-wide text-stone-500">
                        <tr><th className="px-4 py-3 font-semibold">Employee</th><th className="px-4 py-3 font-semibold">Pod</th><th className="px-4 py-3 font-semibold">Weekly off</th><th className="px-4 py-3 text-right font-semibold">Assignments</th><th className="px-4 py-3 font-semibold">Login</th></tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100">
                        {filtered.map((employee) => (
                            <tr key={employee.id} className="transition hover:bg-stone-50/80">
                                <td className="px-4 py-3">
                                    <div className="flex items-center gap-3">
                                        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-teal-50 text-xs font-semibold text-teal-800">{initials(employee.name)}</span>
                                        <span><span className="block font-medium text-stone-900">{employee.name}</span><span className="block text-xs text-stone-500">{employee.role}</span></span>
                                    </div>
                                </td>
                                <td className="px-4 py-3 text-stone-600">{employee.podName ?? <span className="text-stone-400">Unassigned</span>}</td>
                                <td className="px-4 py-3 text-stone-600">{weekdays[employee.preferredWeeklyOff]}</td>
                                <td className="px-4 py-3 text-right tabular-nums text-stone-700">{employee.assignments}</td>
                                <td className="px-4 py-3"><span className={`inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-[10px] font-semibold ${employee.accountStatus === "Active" ? "bg-emerald-50 text-emerald-800" : employee.accountStatus === "Invitation pending" ? "bg-amber-50 text-amber-900" : "bg-stone-100 text-stone-500"}`}><span className="h-1.5 w-1.5 rounded-full bg-current" />{employee.accountStatus ?? "No login"}</span></td>
                            </tr>
                        ))}
                        {filtered.length === 0 && <tr><td colSpan={5} className="px-4 py-10 text-center text-sm text-stone-500">No employees match this search.</td></tr>}
                    </tbody>
                </table>
            </div>
        </section>
    );
}

export function AssignmentDirectory({
    assignments,
    removeAction,
}: {
    assignments: AssignmentRow[];
    removeAction: (formData: FormData) => Promise<void>;
}) {
    const [query, setQuery] = useState("");
    const normalized = query.trim().toLowerCase();
    const filtered = assignments.filter((item) => [item.employee, item.pod, item.brand, item.process].some((value) => value.toLowerCase().includes(normalized)));

    return (
        <section className="overflow-hidden rounded-xl border border-stone-200 bg-white shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-100 px-4 py-4">
                <div>
                    <h3 className="font-semibold text-stone-900">Current assignments</h3>
                    <p className="mt-1 text-xs text-stone-500">{filtered.length} of {assignments.length} allocations</p>
                </div>
                <label className="relative w-full sm:w-64">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                    <span className="sr-only">Search assignments</span>
                    <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search employee, brand, process" className="w-full rounded-lg border border-stone-200 bg-white py-2 pl-9 pr-3 text-sm outline-none transition focus:border-teal-700 focus:ring-2 focus:ring-teal-100" />
                </label>
            </div>
            <ul className="max-h-110 divide-y divide-stone-100 overflow-auto">
                {filtered.map((assignment) => (
                    <li key={assignment.id} className="group flex items-center gap-3 px-4 py-3 transition hover:bg-stone-50">
                        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-stone-100 text-stone-600"><BriefcaseBusiness className="h-4 w-4" /></span>
                        <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium text-stone-900">{assignment.employee}<span className="mx-1.5 text-stone-300">→</span>{assignment.brand} <span className="text-stone-500">/ {assignment.process}</span></span><span className="mt-0.5 flex items-center gap-1 text-xs text-stone-500"><UserRound className="h-3 w-3" />{assignment.pod}</span></span>
                        <form action={removeAction} className="shrink-0">
                            <input type="hidden" name="id" value={assignment.id} />
                            <button className="rounded-md px-2.5 py-1.5 text-xs font-medium text-rose-700 opacity-70 transition hover:bg-rose-50 hover:opacity-100">Remove</button>
                        </form>
                    </li>
                ))}
                {!filtered.length && <li className="px-4 py-10 text-center text-sm text-stone-500">No assignments match this search.</li>}
            </ul>
        </section>
    );
}

function initials(name: string) {
    return name.split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase() ?? "").join("");
}
