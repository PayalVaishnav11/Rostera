import Link from "next/link";
import { AppRole } from "@prisma/client";
import { CalendarDays, Clock3, Link2, SlidersHorizontal, Sparkles, UsersRound } from "lucide-react";
import {
    createAssignmentAction,
    createBrandAction,
    createBrandProcessAction,
    createEmployeeAction,
    createHolidayAction,
    createLeaveAction,
    createProcessAction,
    deleteAssignmentAction,
    inviteAppUserAction,
    syncIndiaHolidaysAction,
} from "@/app/actions";
import { WEEKDAY_NAMES } from "@/lib/dates";
import { SetupActionForm } from "@/components/SetupActionForm";
import { AssignmentDirectory, EmployeeDirectory } from "@/components/SetupDirectories";

type SetupData = {
    employees: Array<{
        id: string;
        name: string;
        role: string;
        podId: string | null;
        preferredWeeklyOff: number;
        pod: { id: string; name: string } | null;
        appUser: { isActive: boolean; clerkUserId: string | null } | null;
        _count: { assignments: number };
    }>;
    pods: Array<{ id: string; name: string; lead: { name: string } | null }>;
    brands: Array<{ id: string; name: string }>;
    processes: Array<{ id: string; name: string; code: string }>;
    brandProcesses: Array<{ id: string; calendarType: string; minStaff: number; brand: { name: string }; process: { code: string } }>;
    holidays: Array<{ id: string; date: string; name: string }>;
    leaves: Array<{ id: string; date: string; kind: string; note: string | null; employee: { name: string } }>;
    assignments: Array<{ id: string; employee: { name: string; podId: string | null }; brandProcess: { brand: { name: string }; process: { code: string } } }>;
    appUsers: Array<{ id: string; email: string; role: AppRole; employee: { name: string } | null; isActive: boolean; clerkUserId: string | null }>;
};

type SetupProps = SetupData & {
    tab: "workforce" | "coverage" | "availability";
    section?: "rules" | "assignments" | "holidays" | "leave";
};

export function SetupWorkspace({
    tab,
    section,
    employees,
    pods,
    brands,
    processes,
    brandProcesses,
    holidays,
    leaves,
    assignments,
    appUsers,
}: SetupProps) {
    return (
        <div className="min-h-screen bg-[#f3efe7]">
            <main className="mx-auto max-w-7xl space-y-5 px-4 py-6 lg:ml-64 lg:px-7 lg:py-8">
                <header className="flex flex-wrap items-end justify-between gap-4">
                    <div>
                        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-teal-800"><Sparkles className="h-3.5 w-3.5" />Workspace administration</div>
                        <h1 className="mt-1.5 text-3xl font-semibold tracking-tight text-stone-900">Setup</h1>
                        <p className="mt-1 text-sm text-stone-600">Manage the people, services, and operating rules behind each roster.</p>
                    </div>
                    <div className="hidden items-center gap-2 rounded-lg border border-stone-200 bg-white px-3 py-2 text-xs text-stone-600 sm:flex"><span className="h-2 w-2 rounded-full bg-emerald-500" />Admin workspace</div>
                </header>

                <div className="grid grid-cols-2 gap-2 xl:grid-cols-4">
                    <SetupMetric icon={<UsersRound className="h-4 w-4" />} label="Employees" value={employees.length} tone="teal" />
                    <SetupMetric icon={<UsersRound className="h-4 w-4" />} label="Pods" value={pods.length} tone="blue" />
                    <SetupMetric icon={<Link2 className="h-4 w-4" />} label="Assignments" value={assignments.length} tone="violet" />
                    <SetupMetric icon={<CalendarDays className="h-4 w-4" />} label="Brand-process rules" value={brandProcesses.length} tone="amber" />
                </div>

                <div className="sticky top-14 z-10 -mx-1 flex gap-1 overflow-x-auto rounded-xl border border-stone-200 bg-white p-1 shadow-sm lg:top-0">
                    {([
                        ["workforce", "Workforce", "", <UsersRound key="workforce-icon" className="h-4 w-4" />],
                        ["coverage", "Coverage", "rules", <SlidersHorizontal key="coverage-icon" className="h-4 w-4" />],
                        ["coverage", "Assignments", "assignments", <Link2 key="assignment-icon" className="h-4 w-4" />],
                        ["availability", "Holidays", "holidays", <CalendarDays key="holiday-icon" className="h-4 w-4" />],
                        ["availability", "Availability", "leave", <Clock3 key="leave-icon" className="h-4 w-4" />],
                    ] as const).map(([key, label, itemSection, icon]) => (
                        <Link key={`${key}-${label}`} href={`/setup?tab=${key}&section=${itemSection}`} className={`inline-flex shrink-0 items-center gap-2 rounded-lg px-3.5 py-2.5 text-sm font-medium transition ${tab === key && (itemSection === "" ? !section : section === itemSection) ? "bg-teal-800 text-white shadow-sm" : "text-stone-600 hover:bg-stone-100 hover:text-stone-900"}`}>
                            {icon}{label}
                        </Link>
                    ))}
                </div>

                {tab === "workforce" && <WorkforceSection employees={employees} pods={pods} brands={brands} processes={processes} appUsers={appUsers} />}
                {tab === "coverage" && <CoverageSection section={section} employees={employees} pods={pods} brands={brands} processes={processes} brandProcesses={brandProcesses} assignments={assignments} />}
                {tab === "availability" && <AvailabilitySection section={section} employees={employees} holidays={holidays} leaves={leaves} />}
            </main>
        </div>
    );
}

function WorkforceSection({ employees, pods, brands, processes, appUsers }: Pick<SetupData, "employees" | "pods" | "brands" | "processes" | "appUsers">) {
    return (
        <div className="space-y-5">
            <Section title="Pods" eyebrow="Team structure" id="pods">
                <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                    {pods.map((pod) => <li key={pod.id} className="rounded-xl border border-stone-200 bg-white p-3 transition hover:-translate-y-0.5 hover:shadow-sm"><div className="flex items-start justify-between gap-2"><span className="grid h-8 w-8 place-items-center rounded-lg bg-teal-50 text-teal-800"><UsersRound className="h-4 w-4" /></span><span className="rounded-full bg-stone-100 px-2 py-1 text-[10px] font-semibold text-stone-600">{employees.filter((employee) => employee.podId === pod.id).length} people</span></div><strong className="mt-3 block text-sm text-stone-900">{pod.name}</strong><span className="mt-0.5 block text-xs text-stone-500">Lead · {pod.lead?.name ?? "Unassigned"}</span></li>)}
                </ul>
            </Section>

            <Section title="Add employee" eyebrow="Workforce" id="employees" description="Add a roster record first. You can invite them to sign in separately below.">
                <SetupActionForm action={createEmployeeAction} successMessage="Employee added to the workforce." submitLabel="Add employee" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[1.4fr_1fr_1fr_1fr_auto]" buttonClassName="inline-flex min-h-10 items-center justify-center gap-2 self-end rounded-lg bg-stone-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-stone-800 disabled:opacity-60">
                    <input name="name" required placeholder="Full name" className="rounded-lg border border-stone-300 bg-white px-3 py-2.5 text-sm" />
                    <input name="role" defaultValue="Associate" aria-label="Job title" className="rounded-lg border border-stone-300 bg-white px-3 py-2.5 text-sm" />
                    <select name="podId" aria-label="Pod" className="rounded-lg border border-stone-300 bg-white px-3 py-2.5 text-sm"><option value="">No pod</option>{pods.map((pod) => <option key={pod.id} value={pod.id}>{pod.name}</option>)}</select>
                    <select name="preferredWeeklyOff" aria-label="Preferred weekly off" className="rounded-lg border border-stone-300 bg-white px-3 py-2.5 text-sm" defaultValue={0}>{WEEKDAY_NAMES.map((day, index) => <option key={day} value={index}>Pref off: {day}</option>)}</select>
                </SetupActionForm>
            </Section>

            <EmployeeDirectory employees={employees.map((employee) => ({ id: employee.id, name: employee.name, role: employee.role, podName: employee.pod?.name ?? null, preferredWeeklyOff: employee.preferredWeeklyOff, assignments: employee._count.assignments, accountStatus: employee.appUser ? employee.appUser.isActive ? employee.appUser.clerkUserId ? "Active" : "Invitation pending" : "Disabled" : null }))} />

            <div className="grid gap-4 xl:grid-cols-2">
                <Section title="Add brand" eyebrow="Clients" description={`${brands.length} brands configured`}>
                    <SetupActionForm action={createBrandAction} successMessage="Brand added." submitLabel="Add brand" className="flex flex-wrap gap-2" buttonClassName="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-stone-900 px-4 py-2 text-sm font-semibold text-white hover:bg-stone-800"><input name="name" required placeholder="e.g. Northstar Goods" className="min-w-0 flex-1 rounded-lg border border-stone-300 bg-white px-3 py-2.5 text-sm" /></SetupActionForm>
                    <div className="mt-4 flex flex-wrap gap-1.5">{brands.slice(0, 10).map((brand) => <span key={brand.id} className="rounded-full border border-stone-200 bg-white px-2.5 py-1 text-[11px] text-stone-600">{brand.name}</span>)}{brands.length > 10 && <span className="px-2 py-1 text-[11px] text-stone-500">+{brands.length - 10} more</span>}</div>
                </Section>
                <Section title="Add process" eyebrow="Service catalog" description={`${processes.length} process types configured`}>
                    <SetupActionForm action={createProcessAction} successMessage="Process type added." submitLabel="Add process" className="flex flex-wrap gap-2" buttonClassName="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-stone-900 px-4 py-2 text-sm font-semibold text-white hover:bg-stone-800"><input name="name" required placeholder="e.g. Customer Support" className="min-w-0 flex-1 rounded-lg border border-stone-300 bg-white px-3 py-2.5 text-sm" /><input name="code" required placeholder="CS" aria-label="Process code" className="w-20 rounded-lg border border-stone-300 bg-white px-3 py-2.5 text-sm uppercase" /></SetupActionForm>
                    <div className="mt-4 flex flex-wrap gap-1.5">{processes.map((process) => <span key={process.id} className="rounded-full border border-stone-200 bg-white px-2.5 py-1 text-[11px] text-stone-600"><strong>{process.code}</strong> · {process.name}</span>)}</div>
                </Section>
            </div>

            <Section title="Invite and assign access" eyebrow="Accounts" description="Only invite people who need to sign in. Existing roster employees do not require accounts.">
                <SetupActionForm action={inviteAppUserAction} successMessage="Invitation sent. The account will activate when the invite is accepted." submitLabel="Send invitation" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[1.2fr_1fr_1.2fr_auto]" buttonClassName="inline-flex min-h-10 items-center justify-center gap-2 self-end rounded-lg bg-teal-800 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-900">
                    <input type="email" name="email" required placeholder="name@company.com" className="rounded-lg border border-stone-300 bg-white px-3 py-2.5 text-sm" />
                    <select name="role" required defaultValue="EMPLOYEE" className="rounded-lg border border-stone-300 bg-white px-3 py-2.5 text-sm"><option value="EMPLOYEE">Employee</option><option value="POD_LEAD">Pod lead</option><option value="ADMIN">Company admin</option></select>
                    <select name="employeeId" defaultValue="" className="rounded-lg border border-stone-300 bg-white px-3 py-2.5 text-sm"><option value="">Link employee record</option>{employees.map((employee) => <option key={employee.id} value={employee.id}>{employee.name}</option>)}</select>
                </SetupActionForm>
                <div className="mt-5 max-h-80 overflow-auto rounded-xl border border-stone-200 bg-white"><table className="min-w-full text-left text-xs"><thead className="sticky top-0 bg-stone-50 text-stone-600"><tr><th className="px-3 py-2">Account</th><th className="px-3 py-2">Role</th><th className="px-3 py-2">Employee</th><th className="px-3 py-2">Status</th></tr></thead><tbody>{appUsers.map((account) => <tr key={account.id} className="border-t border-stone-100"><td className="px-3 py-2">{account.email}</td><td className="px-3 py-2">{account.role.replaceAll("_", " ")}</td><td className="px-3 py-2">{account.employee?.name ?? "—"}</td><td className="px-3 py-2">{!account.isActive ? "Disabled" : account.clerkUserId ? "Active" : "Invitation pending"}</td></tr>)}</tbody></table></div>
            </Section>
        </div>
    );
}

function CoverageSection({ section, employees, pods, brands, processes, brandProcesses, assignments }: Pick<SetupProps, "section" | "employees" | "pods" | "brands" | "processes" | "brandProcesses" | "assignments">) {
    return (
        <div className="space-y-5">
            {(!section || section === "rules") && <Section title="Brand-process rules" eyebrow="Coverage policy" description="Set operating calendars and the minimum number of people required for each service line." id="rules">
                <SetupActionForm action={createBrandProcessAction} successMessage="Coverage rule saved." submitLabel="Save rule" className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-[1.3fr_1fr_1.5fr_100px_auto]" buttonClassName="inline-flex min-h-10 items-center justify-center gap-2 self-end rounded-lg bg-stone-900 px-4 py-2 text-sm font-semibold text-white hover:bg-stone-800">
                    <select name="brandId" required aria-label="Brand" className="rounded-lg border border-stone-300 bg-white px-3 py-2.5 text-sm">{brands.map((brand) => <option key={brand.id} value={brand.id}>{brand.name}</option>)}</select>
                    <select name="processId" required aria-label="Process" className="rounded-lg border border-stone-300 bg-white px-3 py-2.5 text-sm">{processes.map((process) => <option key={process.id} value={process.id}>{process.code}</option>)}</select>
                    <select name="calendarType" aria-label="Operating calendar" className="rounded-lg border border-stone-300 bg-white px-3 py-2.5 text-sm" defaultValue="SUNDAY_AND_HOLIDAYS_OFF"><option value="ALWAYS_ON">365 / always on</option><option value="HOLIDAYS_OFF">Holidays off</option><option value="SUNDAY_AND_HOLIDAYS_OFF">Sunday + holidays off</option></select>
                    <input type="number" name="minStaff" min={1} defaultValue={1} aria-label="Minimum staffing" className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2.5 text-sm" />
                </SetupActionForm>
                <div className="max-h-115 overflow-auto rounded-xl border border-stone-200 bg-white"><table className="min-w-full text-left text-xs"><thead className="bg-stone-50"><tr><th className="px-3 py-2">Brand</th><th className="px-3 py-2">Process</th><th className="px-3 py-2">Calendar</th><th className="px-3 py-2">Min</th></tr></thead><tbody>{brandProcesses.map((rule) => <tr key={rule.id} className="border-t border-stone-100"><td className="px-3 py-2">{rule.brand.name}</td><td className="px-3 py-2">{rule.process.code}</td><td className="px-3 py-2">{rule.calendarType.replaceAll("_", " ")}</td><td className="px-3 py-2">{rule.minStaff}</td></tr>)}</tbody></table></div>
            </Section>}
            {section === "assignments" && <Section title="Assignments" eyebrow="Resource allocation" description="Connect employees to the brand-processes they are trained and scheduled to cover." id="assignments">
                <SetupActionForm action={createAssignmentAction} successMessage="Assignment added." submitLabel="Assign employee" className="mb-5 grid gap-3 sm:grid-cols-[1fr_1.5fr_auto]" buttonClassName="inline-flex min-h-10 items-center justify-center gap-2 self-end rounded-lg bg-stone-900 px-4 py-2 text-sm font-semibold text-white hover:bg-stone-800">
                    <select name="employeeId" required aria-label="Employee" className="rounded-lg border border-stone-300 bg-white px-3 py-2.5 text-sm">{employees.map((employee) => <option key={employee.id} value={employee.id}>{employee.name}</option>)}</select>
                    <select name="brandProcessId" required aria-label="Brand process" className="rounded-lg border border-stone-300 bg-white px-3 py-2.5 text-sm">{brandProcesses.map((rule) => <option key={rule.id} value={rule.id}>{rule.brand.name} / {rule.process.code}</option>)}</select>
                </SetupActionForm>
                <AssignmentDirectory assignments={assignments.map((assignment) => ({ id: assignment.id, employee: assignment.employee.name, pod: assignment.employee.podId ? pods.find((pod) => pod.id === assignment.employee.podId)?.name ?? "Unassigned pod" : "Unassigned pod", brand: assignment.brandProcess.brand.name, process: assignment.brandProcess.process.code }))} removeAction={deleteAssignmentAction} />
            </Section>}
        </div>
    );
}

function AvailabilitySection({ section, employees, holidays, leaves }: Pick<SetupProps, "section" | "employees" | "holidays" | "leaves">) {
    return (
        <div className="space-y-5">
            {(!section || section === "holidays") && <Section title="Public holidays" eyebrow="Operating calendar" description="Sync national holidays, then add regional or company-specific closures." id="holidays">
                <div className="mb-3"><SetupActionForm action={syncIndiaHolidaysAction} successMessage="India holiday calendar synced." submitLabel="Sync India holidays" className="flex flex-wrap items-end gap-3" buttonClassName="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-teal-800 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-900"><label className="text-xs font-medium text-stone-600">India holiday year<input type="number" name="year" min="2000" max="2100" defaultValue={new Date().getFullYear()} className="mt-1 block w-28 rounded-lg border border-stone-300 bg-white px-3 py-2.5 text-sm" /></label></SetupActionForm></div>
                <SetupActionForm action={createHolidayAction} successMessage="Holiday saved to the operating calendar." submitLabel="Add holiday" className="mb-4 grid gap-3 sm:grid-cols-[1fr_1.5fr_auto]" buttonClassName="inline-flex min-h-10 items-center justify-center gap-2 self-end rounded-lg bg-stone-900 px-4 py-2 text-sm font-semibold text-white hover:bg-stone-800"><input type="date" name="date" required aria-label="Holiday date" className="rounded-lg border border-stone-300 bg-white px-3 py-2.5 text-sm" /><input name="name" required placeholder="Regional or company holiday name" className="rounded-lg border border-stone-300 bg-white px-3 py-2.5 text-sm" /></SetupActionForm>
                <ul className="max-h-95 divide-y divide-stone-100 overflow-auto rounded-xl border border-stone-200 bg-white text-sm text-stone-700">{holidays.map((holiday) => <li key={holiday.id} className="flex items-center gap-3 px-3 py-2.5"><span className="grid h-9 w-10 shrink-0 place-items-center rounded-lg bg-amber-50 text-xs font-bold text-amber-900">{Number(holiday.date.slice(-2))}</span><span className="min-w-0 flex-1"><span className="block font-medium">{holiday.name}</span><span className="text-xs text-stone-500">{holiday.date}</span></span><span className="rounded-full bg-stone-100 px-2 py-1 text-[10px] font-medium text-stone-500">Public</span></li>)}{!holidays.length && <li className="px-4 py-8 text-center text-sm text-stone-500">No holidays configured for this year yet.</li>}</ul>
            </Section>}
            {section === "leave" && <Section title="Planned leave / comp-off" eyebrow="Availability" description="Record a known employee absence so roster generation can treat it as unavailable." id="leave">
                <SetupActionForm action={createLeaveAction} successMessage="Availability record saved." submitLabel="Save availability" className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-[1.2fr_1fr_1fr_1.5fr_auto]" buttonClassName="inline-flex min-h-10 items-center justify-center gap-2 self-end rounded-lg bg-stone-900 px-4 py-2 text-sm font-semibold text-white hover:bg-stone-800">
                    <select name="employeeId" required aria-label="Employee" className="rounded-lg border border-stone-300 bg-white px-3 py-2.5 text-sm">{employees.map((employee) => <option key={employee.id} value={employee.id}>{employee.name}</option>)}</select>
                    <input type="date" name="date" required aria-label="Date" className="rounded-lg border border-stone-300 bg-white px-3 py-2.5 text-sm" />
                    <select name="kind" aria-label="Availability type" className="rounded-lg border border-stone-300 bg-white px-3 py-2.5 text-sm" defaultValue="LEAVE"><option value="LEAVE">Leave</option><option value="COMP_OFF">Comp-off</option><option value="UNAVAILABLE">Unavailable</option></select>
                    <input name="note" placeholder="Note" className="rounded-lg border border-stone-300 bg-white px-3 py-2.5 text-sm" />
                </SetupActionForm>
                <ul className="max-h-95 divide-y divide-stone-100 overflow-auto rounded-xl border border-stone-200 bg-white text-sm">{leaves.map((leave) => <li key={leave.id} className="flex items-center gap-3 px-3 py-2.5 text-stone-700"><span className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg ${leave.kind === "LEAVE" ? "bg-rose-50 text-rose-800" : leave.kind === "COMP_OFF" ? "bg-amber-50 text-amber-900" : "bg-stone-100 text-stone-700"}`}><Clock3 className="h-4 w-4" /></span><span className="min-w-0 flex-1"><span className="block font-medium">{leave.employee.name} · {leave.kind.replaceAll("_", " ")}</span><span className="text-xs text-stone-500">{leave.date}{leave.note ? ` · ${leave.note}` : ""}</span></span></li>)}{!leaves.length && <li className="px-4 py-8 text-center text-sm text-stone-500">No availability records yet.</li>}</ul>
            </Section>}
        </div>
    );
}

function Section({ title, eyebrow, description, children, id }: { title: string; eyebrow?: string; description?: string; children: React.ReactNode; id?: string }) {
    return <section id={id} className="scroll-mt-20 overflow-hidden rounded-xl border border-stone-200 bg-white shadow-sm"><header className="border-b border-stone-100 px-5 py-4">{eyebrow && <p className="mb-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-teal-800">{eyebrow}</p>}<h2 className="text-base font-semibold text-stone-900">{title}</h2>{description && <p className="mt-1 text-xs leading-relaxed text-stone-500">{description}</p>}</header><div className="p-4 sm:p-5">{children}</div></section>;
}

function SetupMetric({ icon, label, value, tone }: { icon: React.ReactNode; label: string; value: number; tone: "teal" | "blue" | "violet" | "amber" }) {
    const tones = { teal: "bg-teal-50 text-teal-800", blue: "bg-sky-50 text-sky-800", violet: "bg-violet-50 text-violet-800", amber: "bg-amber-50 text-amber-900" };
    return <div className="flex items-center gap-3 rounded-xl border border-stone-200 bg-white px-4 py-3 shadow-sm"><span className={`grid h-9 w-9 place-items-center rounded-lg ${tones[tone]}`}>{icon}</span><span><span className="block text-[11px] font-medium text-stone-500">{label}</span><span className="mt-0.5 block text-xl font-semibold tabular-nums text-stone-900">{value}</span></span></div>;
}
