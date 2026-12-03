import Link from "next/link";
import { Nav } from "@/components/Nav";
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
import { prisma } from "@/lib/db";
import { WEEKDAY_NAMES } from "@/lib/dates";
import { requireAppRole } from "@/lib/access";
import { AppRole } from "@prisma/client";

export const instant = false;

export default async function SetupPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: "workforce" | "coverage" | "availability"; section?: "rules" | "assignments" | "holidays" | "leave" }>;
}) {
  const appUser = await requireAppRole(AppRole.ADMIN);
  const params = await searchParams;
  const tab = params.tab || "workforce";
  const section = params.section;

  const [employees, pods, brands, processes, brandProcesses, holidays, leaves, assignments, appUsers] =
    await Promise.all([
      prisma.employee.findMany({
        include: { pod: true },
        orderBy: { name: "asc" },
      }),
      prisma.pod.findMany({ include: { lead: true }, orderBy: { name: "asc" } }),
      prisma.brand.findMany({ orderBy: { name: "asc" } }),
      prisma.process.findMany({ orderBy: { name: "asc" } }),
      prisma.brandProcess.findMany({
        include: { brand: true, process: true },
        orderBy: { brand: { name: "asc" } },
      }),
      prisma.publicHoliday.findMany({ orderBy: { date: "asc" } }),
      prisma.availability.findMany({
        include: { employee: true },
        orderBy: { date: "asc" },
      }),
      prisma.assignment.findMany({
        include: {
          employee: true,
          brandProcess: { include: { brand: true, process: true } },
        },
        orderBy: { employee: { name: "asc" } },
      }),
      prisma.appUser.findMany({
        include: { employee: true },
        orderBy: { email: "asc" },
      }),
    ]);

  return (
    <div className="min-h-screen bg-[#f3efe7]">
      <Nav current="/setup" role={appUser.role} />
      <main className="mx-auto max-w-6xl space-y-6 px-4 py-8 lg:ml-64 lg:px-8 lg:py-10">
        <div>
          <h1 className="text-2xl font-semibold text-stone-900">Setup</h1>
          <p className="mt-1 text-sm text-stone-600">
            Configure workforce, coverage rules, and availability.
          </p>
        </div>

        <div className="sticky top-14 z-10 -mx-1 flex overflow-x-auto border-b border-stone-200 bg-[#f3efe7]/95 px-1 backdrop-blur lg:top-0">
          {([
            ["workforce", "Workforce", ""],
            ["coverage", "Coverage", "rules"],
            ["coverage", "Assignments", "assignments"],
            ["availability", "Holidays", "holidays"],
            ["availability", "Availability", "leave"],
          ] as const).map(([key, label, itemSection]) => (
            <Link
              key={`${key}-${label}`}
              href={`/setup?tab=${key}&section=${itemSection}`}
              className={`border-b-2 px-4 py-3 text-sm font-medium ${tab === key && (itemSection === "" ? !section : section === itemSection)
                ? "border-teal-700 text-teal-800"
                : "border-transparent text-stone-500 hover:text-stone-900"}`}
            >
              {label}
            </Link>
          ))}
        </div>

        {tab === "workforce" && (
          <>
            <Section title="Pods">
              <ul className="grid gap-2 sm:grid-cols-2">
                {pods.map((p) => (
                  <li
                    key={p.id}
                    className="rounded border border-stone-200 bg-white px-3 py-2 text-sm"
                  >
                    <strong>{p.name}</strong>
                    <span className="text-stone-500">
                      {" "}
                      · lead {p.lead?.name ?? "—"} ·{" "}
                      {employees.filter((e) => e.podId === p.id).length} people
                    </span>
                  </li>
                ))}
              </ul>
            </Section>

            <Section title="Add employee" id="employees">
              <form action={createEmployeeAction} className="flex flex-wrap gap-2">
                <input
                  name="name"
                  required
                  placeholder="Name"
                  className="rounded border border-stone-300 px-2 py-1.5 text-sm"
                />
                <input
                  name="role"
                  placeholder="Role"
                  defaultValue="Associate"
                  className="rounded border border-stone-300 px-2 py-1.5 text-sm"
                />
                <select
                  name="podId"
                  className="rounded border border-stone-300 px-2 py-1.5 text-sm"
                >
                  <option value="">No pod</option>
                  {pods.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
                <select
                  name="preferredWeeklyOff"
                  className="rounded border border-stone-300 px-2 py-1.5 text-sm"
                  defaultValue={0}
                >
                  {WEEKDAY_NAMES.map((d, i) => (
                    <option key={d} value={i}>
                      Pref off: {d}
                    </option>
                  ))}
                </select>
                <button className="rounded bg-stone-900 px-3 py-1.5 text-sm text-white">
                  Add
                </button>
              </form>
              <p className="mt-2 text-xs text-stone-500">
                {employees.length} employees currently in the database.
              </p>
            </Section>

            <Section title="Add brand">
              <form action={createBrandAction} className="flex gap-2">
                <input
                  name="name"
                  required
                  placeholder="Brand name"
                  className="rounded border border-stone-300 px-2 py-1.5 text-sm"
                />
                <button className="rounded bg-stone-900 px-3 py-1.5 text-sm text-white">
                  Add
                </button>
              </form>
            </Section>

            <Section title="Add process">
              <form action={createProcessAction} className="flex flex-wrap gap-2">
                <input name="name" required placeholder="Process name" className="rounded border border-stone-300 px-2 py-1.5 text-sm" />
                <input name="code" required placeholder="CODE" className="w-24 rounded border border-stone-300 px-2 py-1.5 text-sm uppercase" />
                <button className="rounded bg-stone-900 px-3 py-1.5 text-sm text-white">Add</button>
              </form>
            </Section>

            <Section title="Invite and assign access">
              <form action={inviteAppUserAction} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <input
                  type="email"
                  name="email"
                  required
                  placeholder="name@company.com"
                  className="rounded border border-stone-300 bg-white px-3 py-2 text-sm"
                />
                <select name="role" required defaultValue="EMPLOYEE" className="rounded border border-stone-300 bg-white px-3 py-2 text-sm">
                  <option value="EMPLOYEE">Employee</option>
                  <option value="POD_LEAD">Pod lead</option>
                  <option value="ADMIN">Company admin</option>
                </select>
                <select name="employeeId" defaultValue="" className="rounded border border-stone-300 bg-white px-3 py-2 text-sm">
                  <option value="">Link employee record</option>
                  {employees.map((employee) => (
                    <option key={employee.id} value={employee.id}>{employee.name}</option>
                  ))}
                </select>
                <button className="rounded bg-stone-900 px-3 py-2 text-sm font-medium text-white">Send invitation</button>
              </form>
              <div className="mt-4 max-h-64 overflow-auto rounded border border-stone-200 bg-white">
                <table className="min-w-full text-left text-xs">
                  <thead className="sticky top-0 bg-stone-50 text-stone-600">
                    <tr><th className="px-3 py-2">Account</th><th className="px-3 py-2">Role</th><th className="px-3 py-2">Employee</th><th className="px-3 py-2">Status</th></tr>
                  </thead>
                  <tbody>
                    {appUsers.map((account) => (
                      <tr key={account.id} className="border-t border-stone-100">
                        <td className="px-3 py-2">{account.email}</td>
                        <td className="px-3 py-2">{account.role.replaceAll("_", " ")}</td>
                        <td className="px-3 py-2">{account.employee?.name ?? "—"}</td>
                        <td className="px-3 py-2">{!account.isActive ? "Disabled" : account.clerkUserId ? "Active" : "Invitation pending"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Section>
          </>
        )}

        {tab === "coverage" && (
          <>
            {(!section || section === "rules") && (
              <Section title="Brand-process rules" id="rules">
                <form
                  action={createBrandProcessAction}
                  className="mb-3 flex flex-wrap gap-2"
                >
                  <select
                    name="brandId"
                    required
                    className="rounded border border-stone-300 px-2 py-1.5 text-sm"
                  >
                    {brands.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                  <select
                    name="processId"
                    required
                    className="rounded border border-stone-300 px-2 py-1.5 text-sm"
                  >
                    {processes.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.code}
                      </option>
                    ))}
                  </select>
                  <select
                    name="calendarType"
                    className="rounded border border-stone-300 px-2 py-1.5 text-sm"
                    defaultValue="SUNDAY_AND_HOLIDAYS_OFF"
                  >
                    <option value="ALWAYS_ON">365 / always on</option>
                    <option value="HOLIDAYS_OFF">Holidays off</option>
                    <option value="SUNDAY_AND_HOLIDAYS_OFF">
                      Sunday + holidays off
                    </option>
                  </select>
                  <input
                    type="number"
                    name="minStaff"
                    min={1}
                    defaultValue={1}
                    className="w-20 rounded border border-stone-300 px-2 py-1.5 text-sm"
                  />
                  <button className="rounded bg-stone-900 px-3 py-1.5 text-sm text-white">
                    Save rule
                  </button>
                </form>
                <div className="max-h-64 overflow-auto rounded border border-stone-200 bg-white">
                  <table className="min-w-full text-left text-xs">
                    <thead className="bg-stone-50">
                      <tr>
                        <th className="px-3 py-2">Brand</th>
                        <th className="px-3 py-2">Process</th>
                        <th className="px-3 py-2">Calendar</th>
                        <th className="px-3 py-2">Min</th>
                      </tr>
                    </thead>
                    <tbody>
                      {brandProcesses.map((bp) => (
                        <tr key={bp.id} className="border-t border-stone-100">
                          <td className="px-3 py-1.5">{bp.brand.name}</td>
                          <td className="px-3 py-1.5">{bp.process.code}</td>
                          <td className="px-3 py-1.5">
                            {bp.calendarType.replaceAll("_", " ")}
                          </td>
                          <td className="px-3 py-1.5">{bp.minStaff}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Section>
            )}

            {section === "assignments" && (
              <Section title="Assignments" id="assignments">
                <form
                  action={createAssignmentAction}
                  className="mb-3 flex flex-wrap gap-2"
                >
                  <select
                    name="employeeId"
                    required
                    className="rounded border border-stone-300 px-2 py-1.5 text-sm"
                  >
                    {employees.map((e) => (
                      <option key={e.id} value={e.id}>
                        {e.name}
                      </option>
                    ))}
                  </select>
                  <select
                    name="brandProcessId"
                    required
                    className="rounded border border-stone-300 px-2 py-1.5 text-sm"
                  >
                    {brandProcesses.map((bp) => (
                      <option key={bp.id} value={bp.id}>
                        {bp.brand.name} / {bp.process.code}
                      </option>
                    ))}
                  </select>
                  <button className="rounded bg-stone-900 px-3 py-1.5 text-sm text-white">
                    Assign
                  </button>
                </form>
                <ul className="max-h-72 space-y-1 overflow-auto text-sm">
                  {assignments.map((a) => (
                    <li
                      key={a.id}
                      className="flex items-center justify-between gap-2 rounded border border-stone-200 bg-white px-3 py-1.5"
                    >
                      <span>
                        {a.employee.name} → {a.brandProcess.brand.name} /{" "}
                        {a.brandProcess.process.code}
                      </span>
                      <form action={deleteAssignmentAction}>
                        <input type="hidden" name="id" value={a.id} />
                        <button className="text-xs text-rose-700 hover:underline">
                          Remove
                        </button>
                      </form>
                    </li>
                  ))}
                </ul>
              </Section>
            )}
          </>
        )}

        {tab === "availability" && (
          <>
            {(!section || section === "holidays") && (
              <Section title="Public holidays" id="holidays">
                <div className="mb-3 flex flex-wrap items-end gap-2">
                  <form action={syncIndiaHolidaysAction} className="flex items-end gap-2">
                    <label className="text-xs font-medium text-stone-600">
                      India holiday year
                      <input
                        type="number"
                        name="year"
                        min="2000"
                        max="2100"
                        defaultValue={new Date().getFullYear()}
                        className="mt-1 block w-28 rounded border border-stone-300 bg-white px-2 py-1.5 text-sm"
                      />
                    </label>
                    <button className="rounded bg-teal-800 px-3 py-1.5 text-sm font-medium text-white hover:bg-teal-900">
                      Sync India holidays
                    </button>
                  </form>
                </div>
                <p className="mb-3 text-xs text-stone-500">
                  National holidays are synchronized automatically. Add or update a date below for state, regional, or company-specific closures.
                </p>
                <form action={createHolidayAction} className="mb-3 flex flex-wrap gap-2">
                  <input
                    type="date"
                    name="date"
                    required
                    className="rounded border border-stone-300 px-2 py-1.5 text-sm"
                  />
                  <input
                    name="name"
                    required
                    placeholder="Holiday name"
                    className="rounded border border-stone-300 px-2 py-1.5 text-sm"
                  />
                  <button className="rounded bg-stone-900 px-3 py-1.5 text-sm text-white">
                    Add override
                  </button>
                </form>
                <ul className="max-h-48 overflow-auto text-sm text-stone-700">
                  {holidays.map((h) => (
                    <li key={h.id}>
                      {h.date} — {h.name}
                    </li>
                  ))}
                </ul>
              </Section>
            )}

            {section === "leave" && (
              <Section title="Planned leave / comp-off">
                <form action={createLeaveAction} className="mb-3 flex flex-wrap gap-2">
                  <select
                    name="employeeId"
                    required
                    className="rounded border border-stone-300 px-2 py-1.5 text-sm"
                  >
                    {employees.map((e) => (
                      <option key={e.id} value={e.id}>
                        {e.name}
                      </option>
                    ))}
                  </select>
                  <input
                    type="date"
                    name="date"
                    required
                    className="rounded border border-stone-300 px-2 py-1.5 text-sm"
                  />
                  <select
                    name="kind"
                    className="rounded border border-stone-300 px-2 py-1.5 text-sm"
                    defaultValue="LEAVE"
                  >
                    <option value="LEAVE">Leave</option>
                    <option value="COMP_OFF">Comp-off</option>
                    <option value="UNAVAILABLE">Unavailable</option>
                  </select>
                  <input
                    name="note"
                    placeholder="Note"
                    className="rounded border border-stone-300 px-2 py-1.5 text-sm"
                  />
                  <button className="rounded bg-stone-900 px-3 py-1.5 text-sm text-white">
                    Save
                  </button>
                </form>
                <ul className="max-h-48 space-y-1 overflow-auto text-sm">
                  {leaves.map((l) => (
                    <li key={l.id} className="text-stone-700">
                      {l.date} · {l.employee.name} · {l.kind}
                      {l.note ? ` — ${l.note}` : ""}
                    </li>
                  ))}
                </ul>
              </Section>
            )}
          </>
        )}
      </main>
    </div>
  );
}

function Section({
  title,
  children,
  id,
}: {
  title: string;
  children: React.ReactNode;
  id?: string;
}) {
  return (
    <section id={id} className="scroll-mt-20 rounded-xl border border-stone-200 bg-[#faf7f2] p-4 shadow-sm">
      <h2 className="mb-3 text-lg font-semibold text-stone-900">{title}</h2>
      {children}
    </section>
  );
}
