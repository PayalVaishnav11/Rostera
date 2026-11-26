import Link from "next/link";
import { Nav } from "@/components/Nav";
import { GenerateButton } from "@/components/GenerateButton";
import { prisma } from "@/lib/db";
import { monthLabel } from "@/lib/dates";

const DEMO_YEAR = 2026;
const DEMO_MONTH = 12;

export const instant = false;

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ year?: string; month?: string }>;
}) {
  const params = await searchParams;
  const year = Number(params.year || DEMO_YEAR);
  const month = Number(params.month || DEMO_MONTH);
  const [employeeCount, brandCount, podCount, roster] = await Promise.all([
    prisma.employee.count(),
    prisma.brand.count(),
    prisma.pod.count(),
    prisma.roster.findUnique({
      where: { year_month: { year, month } },
      include: {
        conflicts: true,
        _count: { select: { days: true } },
      },
    }),
  ]);

  const hard = roster?.conflicts.filter((c) => c.severity === "HARD").length ?? 0;
  const soft = roster?.conflicts.filter((c) => c.severity === "SOFT").length ?? 0;

  return (
    <div>
      <Nav current="/" />
      <main className="mx-auto max-w-4xl px-4 py-10">
        <p className="text-sm font-medium uppercase tracking-[0.18em] text-teal-800">
          Operations scheduling
        </p>
        <h1 className="mt-2 text-4xl font-semibold tracking-tight text-stone-900">
          Smart Roster Management
        </h1>
        <p className="mt-3 max-w-2xl text-base leading-relaxed text-stone-700">
          Plan monthly coverage across brands, processes, and pods. The engine
          separates brand operating calendars from employee availability, then
          flags gaps instead of inventing an invalid roster.
        </p>

        <div className="mt-8 grid gap-3 sm:grid-cols-3">
          <Stat label="Employees" value={String(employeeCount)} />
          <Stat label="Brands" value={String(brandCount)} />
          <Stat label="Pods" value={String(podCount)} />
        </div>

        <section className="mt-10 rounded-xl border border-stone-200 bg-white p-6 shadow-sm">
          <h2 className="text-lg font-semibold text-stone-900">
            {monthLabel(year, month)}
          </h2>
          <p className="mt-1 text-sm text-stone-600">
            Demo month with seeded holidays, leaves, single-resource brands, and
            multi-employee brands.
          </p>
          <form className="mt-4 flex flex-wrap items-end gap-2" action="/">
            <label className="text-xs font-medium text-stone-600">
              Year
              <input
                name="year"
                type="number"
                min="2024"
                max="2035"
                defaultValue={year}
                className="mt-1 block w-24 rounded border border-stone-300 bg-white px-2 py-1.5 text-sm"
              />
            </label>
            <label className="text-xs font-medium text-stone-600">
              Month
              <select
                name="month"
                defaultValue={month}
                className="mt-1 block rounded border border-stone-300 bg-white px-2 py-1.5 text-sm"
              >
                {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                  <option key={m} value={m}>
                    {monthLabel(year, m)}
                  </option>
                ))}
              </select>
            </label>
            <button className="rounded border border-stone-300 bg-white px-3 py-1.5 text-sm font-medium text-stone-800">
              Open month
            </button>
          </form>
          <div className="mt-4">
            <GenerateButton year={year} month={month} />
          </div>
          {roster && (
            <div className="mt-4 flex flex-wrap gap-4 text-sm text-stone-700">
              <span>
                Status: <strong>{roster.status}</strong>
              </span>
              <span>
                Hard gaps: <strong className="text-rose-700">{hard}</strong>
              </span>
              <span>
                Soft notes: <strong className="text-amber-700">{soft}</strong>
              </span>
              <Link
                href={`/roster?year=${year}&month=${month}`}
                className="font-medium text-teal-800 underline"
              >
                Open company roster →
              </Link>
            </div>
          )}
        </section>

        <section className="mt-8 grid gap-4 sm:grid-cols-2">
          <Card
            title="What the scheduler does"
            body="Coverage-first weekly offs, hard leave/holiday blocks, min-staff checks per brand-process calendar, and plain-language conflict messages with backup suggestions."
          />
          <Card
            title="What stays human"
            body="Publishing, overriding a day, approving leave, and choosing a backup assignee. The app proposes and explains; it does not silently reassign people."
          />
        </section>
      </main>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-stone-200 bg-white px-4 py-3 shadow-sm">
      <div className="text-2xl font-semibold text-stone-900">{value}</div>
      <div className="text-xs uppercase tracking-wide text-stone-500">
        {label}
      </div>
    </div>
  );
}

function Card({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-lg border border-stone-200 bg-white p-4 shadow-sm">
      <h3 className="font-semibold text-stone-900">{title}</h3>
      <p className="mt-1 text-sm leading-relaxed text-stone-600">{body}</p>
    </div>
  );
}
