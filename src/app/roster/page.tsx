import Link from "next/link";
import { Nav } from "@/components/Nav";
import { RosterGrid, Legend } from "@/components/RosterGrid";
import { ConflictPanel } from "@/components/ConflictPanel";
import { ChangeDemo } from "@/components/ChangeDemo";
import { GenerateButton } from "@/components/GenerateButton";
import { getRosterBundle } from "@/lib/roster-service";
import { monthLabel } from "@/lib/dates";
import { isOperatingDay } from "@/lib/scheduler";
import { publishRosterAction } from "@/app/actions";
import { MonthCalendar } from "@/components/MonthCalendar";

export const instant = false;

type Search = {
  year?: string;
  month?: string;
  view?: string;
  podId?: string;
  brandId?: string;
  processId?: string;
  employeeId?: string;
};

export default async function RosterPage({
  searchParams,
}: {
  searchParams: Promise<Search>;
}) {
  const params = await searchParams;
  const year = Number(params.year || 2026);
  const month = Number(params.month || 12);
  const view = (params.view || "company") as
    | "company"
    | "pod"
    | "brand"
    | "process"
    | "employee";

  const {
    roster,
    employees,
    pods,
    brands,
    processes,
    brandProcesses,
    holidays,
  } = await getRosterBundle(year, month);

  const holidaySet = new Set(holidays.map((h) => h.date));
  const q = new URLSearchParams({
    year: String(year),
    month: String(month),
  });

  return (
    <div>
      <Nav current="/roster" />
      <main className="mx-auto max-w-350 px-4 py-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold text-stone-900">
              Roster · {monthLabel(year, month)}
            </h1>
            <p className="mt-1 text-sm text-stone-600">
              {roster
                ? `${roster.status} · ${roster.conflicts.filter((c) => c.severity === "HARD").length} hard gaps`
                : "No roster yet — generate one to see coverage."}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <GenerateButton year={year} month={month} />
            {roster && (
              <a
                href={`/api/export?year=${year}&month=${month}`}
                className="rounded border border-stone-300 bg-white px-3 py-2 text-sm text-stone-800 hover:bg-stone-50"
              >
                Export CSV
              </a>
            )}
          </div>
        </div>

        <div className="mt-4 flex flex-wrap gap-2 text-sm">
          {(
            [
              ["company", "Company"],
              ["pod", "Pod"],
              ["brand", "Brand"],
              ["process", "Process"],
              ["employee", "Employee"],
            ] as const
          ).map(([key, label]) => {
            const href = `/roster?${q.toString()}&view=${key}`;
            const active = view === key;
            return (
              <Link
                key={key}
                href={href}
                className={`rounded px-3 py-1.5 ${active
                    ? "bg-stone-900 text-white"
                    : "bg-white text-stone-700 ring-1 ring-stone-200"
                  }`}
              >
                {label}
              </Link>
            );
          })}
        </div>

        <div className="mt-3 flex flex-wrap gap-3">
          {view === "pod" && (
            <FilterSelect
              label="Pod"
              name="podId"
              value={params.podId}
              options={pods.map((p) => ({ id: p.id, label: p.name }))}
              base={`/roster?${q.toString()}&view=pod`}
            />
          )}
          {view === "brand" && (
            <FilterSelect
              label="Brand"
              name="brandId"
              value={params.brandId}
              options={brands.map((b) => ({ id: b.id, label: b.name }))}
              base={`/roster?${q.toString()}&view=brand`}
            />
          )}
          {view === "process" && (
            <FilterSelect
              label="Process"
              name="processId"
              value={params.processId}
              options={processes.map((p) => ({
                id: p.id,
                label: `${p.code} — ${p.name}`,
              }))}
              base={`/roster?${q.toString()}&view=process`}
            />
          )}
          {view === "employee" && (
            <FilterSelect
              label="Employee"
              name="employeeId"
              value={params.employeeId}
              options={employees.map((e) => ({ id: e.id, label: e.name }))}
              base={`/roster?${q.toString()}&view=employee`}
            />
          )}
        </div>

        <div className="mt-4">
          <Legend />
        </div>

        {holidays.length > 0 && (
          <p className="mt-2 text-xs text-stone-500">
            Public holidays:{" "}
            {holidays.map((h) => `${h.date} (${h.name})`).join(", ")}
          </p>
        )}

        <div className="mt-4">
          {roster ? (
            <RosterGrid
              year={year}
              month={month}
              employees={employees}
              days={roster.days}
              conflicts={roster.conflicts}
              brandProcesses={brandProcesses}
              view={view}
              podId={params.podId || pods[0]?.id}
              brandId={params.brandId || brands[0]?.id}
              processId={params.processId || processes[0]?.id}
              employeeId={params.employeeId || employees[0]?.id}
              holidays={holidays.map((h) => h.date)}
            />
          ) : (
            <div className="rounded-lg border border-dashed border-stone-300 bg-white px-4 py-10 text-center text-sm text-stone-600">
              Generate a roster to populate the grid.
            </div>
          )}
        </div>

        {view === "brand" && (params.brandId || brands[0]) && (
          <BrandRuleSummary
            brandId={params.brandId || brands[0].id}
            brandProcesses={brandProcesses}
            holidaySet={holidaySet}
          />
        )}

        <div className="mt-8 grid gap-6 lg:grid-cols-2">
          <div>
            <h2 className="mb-3 text-lg font-semibold text-stone-900">
              Conflicts
            </h2>
            <ConflictPanel conflicts={roster?.conflicts ?? []} />
          </div>
          <div>
            <h2 className="mb-3 text-lg font-semibold text-stone-900">
              Handle a change
            </h2>
            <ChangeDemo
              year={year}
              month={month}
              employees={employees.map((e) => ({ id: e.id, name: e.name }))}
            />
          </div>
        </div>

        {roster && roster.status === "DRAFT" && (
          <form
            action={async () => {
              "use server";
              await publishRosterAction(year, month);
            }}
          >
            <button className="rounded border border-teal-700 bg-teal-700 px-3 py-2 text-sm text-white hover:bg-teal-800">
              Publish roster
            </button>
          </form>
        )}

        {roster && (
          <div className="mt-4">
            <MonthCalendar
              year={year}
              month={month}
              holidays={holidays.map((holiday) => ({
                date: holiday.date,
                name: holiday.name,
              }))}
              conflicts={roster.conflicts.map((conflict) => ({
                date: conflict.date,
                severity: conflict.severity,
              }))}
            />
          </div>
        )}
      </main>
    </div>
  );
}

function FilterSelect({
  label,
  name,
  value,
  options,
  base,
}: {
  label: string;
  name: string;
  value?: string;
  options: Array<{ id: string; label: string }>;
  base: string;
}) {
  const current = value || options[0]?.id;
  return (
    <div className="text-xs text-stone-600">
      <span className="mr-2 font-medium">{label}</span>
      <span className="inline-flex flex-wrap gap-1">
        {options.map((o) => (
          <Link
            key={o.id}
            href={`${base}&${name}=${o.id}`}
            className={`rounded px-2 py-1 text-[11px] ${current === o.id
                ? "bg-teal-800 text-white"
                : "bg-white text-stone-700 ring-1 ring-stone-200"
              }`}
          >
            {o.label.split(" — ")[0]}
          </Link>
        ))}
      </span>
    </div>
  );
}

function BrandRuleSummary({
  brandId,
  brandProcesses,
  holidaySet,
}: {
  brandId: string;
  brandProcesses: Awaited<ReturnType<typeof getRosterBundle>>["brandProcesses"];
  holidaySet: Set<string>;
}) {
  const rows = brandProcesses.filter((bp) => bp.brandId === brandId);
  if (rows.length === 0) return null;
  return (
    <div className="mt-4 rounded-lg border border-stone-200 bg-white p-4 text-sm shadow-sm">
      <h3 className="font-semibold text-stone-900">
        Operating rules · {rows[0].brand.name}
      </h3>
      <ul className="mt-2 space-y-1 text-stone-700">
        {rows.map((bp) => (
          <li key={bp.id}>
            <strong>{bp.process.name}</strong>:{" "}
            {bp.calendarType.replaceAll("_", " ").toLowerCase()}, min staff{" "}
            {bp.minStaff}, assignees:{" "}
            {bp.assignments.map((a) => a.employee.name).join(", ") || "none"}
            {bp.calendarType === "ALWAYS_ON" &&
              holidaySet.size > 0 &&
              ` · still requires coverage on holidays (${[...holidaySet].join(", ")})`}
            {bp.calendarType !== "ALWAYS_ON" &&
              holidaySet.size > 0 &&
              ` · no coverage required on holidays`}
            {bp.calendarType === "SUNDAY_AND_HOLIDAYS_OFF" &&
              ` · Sundays off (e.g. ${isOperatingDay("2026-12-06", bp.calendarType, holidaySet) ? "open" : "closed"} on 2026-12-06)`}
          </li>
        ))}
      </ul>
    </div>
  );
}
