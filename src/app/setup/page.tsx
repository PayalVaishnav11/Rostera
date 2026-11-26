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
  syncIndiaHolidaysAction,
} from "@/app/actions";
import { prisma } from "@/lib/db";
import { WEEKDAY_NAMES } from "@/lib/dates";

export const instant = false;

export default async function SetupPage() {
  const [employees, pods, brands, processes, brandProcesses, holidays, leaves, assignments] =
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
    ]);

  return (
    <div>
      <Nav current="/setup" />
      <main className="mx-auto max-w-5xl space-y-8 px-4 py-6">
        <div>
          <h1 className="text-2xl font-semibold text-stone-900">Setup</h1>
          <p className="mt-1 text-sm text-stone-600">
            Employees, brands, processes, assignments, holidays, and leave —
            all configurable without code changes.
          </p>
        </div>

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

        <Section title="Add employee">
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

        <Section title="Brand-process rules">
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

        <Section title="Assignments">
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

        <Section title="Public holidays">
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

        <Section title="Add process">
          <form action={createProcessAction} className="flex flex-wrap gap-2">
            <input
              name="name"
              required
              placeholder="Process name"
              className="rounded border border-stone-300 px-2 py-1.5 text-sm"
            />
            <input
              name="code"
              required
              placeholder="Code"
              className="w-24 rounded border border-stone-300 px-2 py-1.5 text-sm uppercase"
            />
            <button className="rounded bg-stone-900 px-3 py-1.5 text-sm text-white">
              Add
            </button>
          </form>
        </Section>
      </main>
    </div>
  );
}

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-xl border border-stone-200 bg-[#faf7f2] p-4 shadow-sm">
      <h2 className="mb-3 text-lg font-semibold text-stone-900">{title}</h2>
      {children}
    </section>
  );
}
