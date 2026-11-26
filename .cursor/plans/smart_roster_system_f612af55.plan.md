---
name: Smart Roster System
overview: "Build a browser-based Smart Roster Management System from an empty repo: a clear data model, a deterministic coverage-first scheduler, conflict detection, and a few views an operations manager can actually use. Stack is Next.js and TypeScript as the full app, Prisma as the data layer, and Supabase Postgres as the hosted database. No separate FastAPI service and no Clerk login in v1."
todos:
  - id: schema-seed
    content: Define Prisma models and seed 32+ employees, mixed brand staffing, calendars, holidays, and leaves
    status: completed
  - id: scheduler
    content: Implement coverage-first monthly scheduler with hard vs soft constraints and Vitest cases
    status: completed
  - id: ui-views
    content: Build month generate, company/pod/brand/process/employee grid, and conflict panel
    status: in_progress
  - id: edits
    content: Support manual leave and weekly-off edits that revalidate affected brands, plus backup suggestions
    status: pending
  - id: setup-readme-deploy
    content: Add setup CRUD, README approach answers, .env.example, and a public deploy with seed data
    status: pending
isProject: false
---

# Smart Roster Management System

## What you are actually building

This is a coverage planner, not a calendar clone. An operations manager needs to know, for every day of a month: who is working, who is off, and whether each brand-process still has the minimum staff its operating calendar requires.

Two calendars must stay separate:

- **Brand-process calendar** — when coverage is required (365, daily except public holidays, or Sunday + public holiday off). Different processes on the same brand can differ. Example: Customer Support is 365 while NDR is Sunday and holidays off.
- **Employee calendar** — when that person can work (weekly off, planned leave, comp-off, public holiday if it applies to them).

A valid roster is one where, on every required day, assigned available people meet `minStaff`. If that is impossible, the app must say why and not pretend the roster is fine.

```mermaid
flowchart LR
  masterData[Employees Brands Processes Pods]
  rules[Operating rules and min staff]
  availability[Leaves weekly offs holidays]
  engine[Coverage-first scheduler]
  roster[Monthly roster draft]
  conflicts[Gaps and explanations]
  views[Company Pod Brand Process Employee]
  masterData --> engine
  rules --> engine
  availability --> engine
  engine --> roster
  engine --> conflicts
  roster --> views
  conflicts --> views
```

## Recommended stack

One TypeScript app. The hard part of this assignment is the data model and the scheduler, so the stack should stay out of the way.

- **Next.js (App Router) + TypeScript** — pages and server writes in the same project. Server Actions or route handlers are the backend.
- **Prisma** — schema, migrations, seed, and typed queries. The scheduler reads assignments and writes roster days through Prisma.
- **Supabase Postgres** — the hosted database the public app uses. Create the project, copy the connection string into `DATABASE_URL`, run `prisma db push` and the seed. Data survives redeploys, and the Supabase table editor is useful while checking seed data.
- **Tailwind CSS** — roster grid styling.
- **Vitest** — unit tests for the scheduler. Reviewers trust this more than the UI.
- **Vercel** — public URL. No login wall, sample data already in Supabase.

Prisma and Supabase are not competitors. Prisma is how the code talks to the database. Supabase is where Postgres runs. Using both is the better choice.

### Why this beats the other options

- **SQLite.** Fine on a laptop, weak on Vercel. The serverless filesystem does not keep a local database file, so a reviewer can lose edits after a cold start. Supabase avoids that.
- **Supabase client only, no Prisma.** Possible, but roster generation is a multi-table write (delete old days, insert a month of cells, insert conflicts). Prisma transactions and a checked schema are easier to explain and safer to seed. Skip Supabase Auth, RLS, and Realtime for v1. They do not help the scheduling problem.
- **Python FastAPI + a separate React app.** A second language, a second deploy, and CORS, for an API that only loads rows and saves a generated month. Use FastAPI later only if the scheduler moves to something like OR-Tools. The v1 algorithm is a plain coverage-first pass and belongs in [`lib/scheduler.ts`](lib/scheduler.ts), called from the Next.js server.
- **Clerk.** Strong auth product, wrong cost for this brief. The assignment says reviewers must open the app without setting up an environment. Clerk adds a signup wall, API keys, and a demo-user setup, and the brief never asks for login, roles, or sessions. Leave the app open. In the README “one more week” answer, say the next step would be role-based access (operations manager vs pod lead), and Clerk or Supabase Auth would both fit then. Clerk is the nicer hosted login. It is not better for this submission.

Skip an LLM for v1. Plain-language conflict messages from the rule engine are easier to defend. CSV export and backup suggestions stay in scope because they show the “employee became unavailable” story.

## Data model

All of this is configurable in the database, not hardcoded.

- **Pod** — name, pod lead (an employee).
- **Employee** — name, pod, role, preferred weekly-off weekday (soft).
- **Brand** — fictional D2C brand.
- **Process** — CS, ACC, Retention, NDR, plus one or two extras.
- **BrandProcess** — brand + process + calendar type + `minStaff` (usually 1, sometimes 2).
- **Assignment** — employee covers a brand-process. This is the resource allocation. Add, edit, and remove without code changes.
- **PublicHoliday** — date and name.
- **Availability** — employee + date + kind (`leave`, `comp_off`, `unavailable`) + note. Hard blocks.
- **Roster** — year, month, status `draft` or `published`.
- **RosterDay** — employee + date + status: `working`, `weekly_off`, `leave`, `comp_off`, `holiday`.

Relationships that matter:

- One employee can be assigned to several brand-processes.
- One brand-process can have several employees.
- About 80% of brands have one employee covering every process on that brand.
- The rest have 2–3 employees, usually split by process, with at least one shared-process case (`minStaff` 2 or two people on the same process).
- Pod lead is an employee who also has a normal schedule.

## Sample data (at least 30 employees)

Seed something a reviewer can click through:

- 4 pods, each with a lead.
- 32–36 employees.
- ~16 brands. About 13 are single-employee brands. About 3 have 2–3 people.
- Mix of calendars: several 365 CS lines, several “holidays off”, several “Sunday + holiday off”.
- A small public-holiday list for the demo month (use a real month, for example December 2026 or the current next month, and list the holidays you assumed).
- A few planned leaves already stored, including one person who is the only resource for a 365 brand on a required day. That case should already show a gap before any extra editing.
- One brand where three people cover different processes, and one process with two people so a single leave does not always create a gap.

Document these assumptions in the README: fictional names, which holidays, `minStaff` defaults to 1, preferred weekly off is soft, leave and published holidays are hard, a person is either working or off for the whole day (no shifts in v1).

## Scheduling logic

Put this in something like [`lib/scheduler.ts`](lib/scheduler.ts), pure functions, no UI imports, tested in [`lib/scheduler.test.ts`](lib/scheduler.test.ts).

**Hard constraints**

- Approved leave, comp-off, and explicit unavailable days: that person cannot count toward coverage.
- On a brand-process operating day, assigned available people must be at least `minStaff`.
- A person cannot be off and the only coverage for a process that day.
- No silent success. Unmet hard rules become conflicts.

**Soft constraints**

- Preferred weekly-off weekday.
- Spread weekly offs when coverage allows (optional, only after the hard pass works).

**Generate a month**

1. Build every date in the selected month.
2. Mark hard offs from leave, comp-off, and unavailable.
3. For each date and each brand-process, decide if it is an operating day from its calendar (Sunday and holiday checks).
4. Coverage-first weekly offs: give an employee their preferred off only if every brand-process they cover still has `minStaff` without them that day. Otherwise keep them working and record a soft violation (“preferred Tuesday off skipped to cover Brand X CS”).
5. Everyone else who is not hard-off is `working`.
6. Recompute coverage. Any operating day under `minStaff` is a hard conflict naming the brand, process, date, required count, and who was assigned but blocked (leave, weekly off, holiday).
7. Save the draft roster and the conflict list.

**Single-resource brand.** If that person is off on a required day, every process they own on that brand fails together. The message should say they are the only assignee, not a generic “understaffed”.

**Multi-employee brand.** If one of three is on leave, recompute each process separately. A process they do not own stays green. A process with a second assignee and `minStaff` 1 stays green. A process only they cover goes red.

**Manual edit.** Changing a cell (working vs weekly off, or adding leave) re-runs validation for the affected employee and every brand-process they touch. It does not rebuild unrelated people.

**Backup hint (worth doing).** For each gap, list other employees who already do that process on another brand, are not hard-off that day, and preferably sit in the same pod. This is a suggestion, not an auto-reassignment. The manager assigns them.

**What stays human.** Publishing, approving leave, overriding a weekly off, and picking a backup. The app proposes and explains. That is the answer to README question 6.

## Screens

Keep the UI plain and operational.

- **Home** — pick month, generate roster, count of hard conflicts, link into the company grid.
- **Company** — employees grouped by pod, one column per day, color for working / off / leave / gap.
- **Pod, brand, process, employee** — filters on the same grid, not five different apps. Brand view adds a coverage row per process: met or short.
- **Setup** — simple tables to add or edit employees, brands, processes, assignments, holidays, and leave. Enough to prove rules are data, not code.
- **Conflict panel** — list with the plain-language reason and backup names.
- **Change demo** — “Mark leave” on an employee/date after generation, then show new gaps. This is the required “handle a change” story for the video.

Day-level only. No shift times.

## What to leave out of v1

A separate FastAPI service, Clerk (or any login), Supabase Auth, approval workflows, email notifications, plan comparison, and an LLM. Add CSV export only if the grid and conflicts already work. The brief says reliable coverage beats extra features.

## Repo layout

- [`prisma/schema.prisma`](prisma/schema.prisma) and [`prisma/seed.ts`](prisma/seed.ts)
- [`lib/scheduler.ts`](lib/scheduler.ts) plus tests for: 365 single-resource leave, shared process survives one leave, preferred off yields to coverage, Sunday-off brand ignores Sunday, holiday-off brand ignores a holiday, multi-brand employee off creates two gaps.
- [`app/`](app/) pages for roster, conflicts, and setup.
- [`README.md`](README.md) with setup, assumptions, and the eight “how you think” answers.
- [`.env.example`](.env.example) with `DATABASE_URL` pointing at Supabase Postgres. No Clerk keys.

## Submission checklist

- Public URL with seed data already loaded.
- GitHub repo, README, `.env.example`.
- 3–5 minute video: generate a month, show two different brand calendars, open a conflict, mark a new leave, show the gap and a backup suggestion.
- Short approach note in the email (architecture plus why deterministic coverage-first, not a black-box optimizer).
- LinkedIn link.
- Email to the addresses in the brief. Subject: `Smart Roster Management System Assignment - [Your Full Name]`.

## Build order

1. Schema, seed, and a script that prints coverage gaps in the terminal. Prove the model before any UI.
2. Scheduler tests until the six cases above pass.
3. Month grid and conflict list.
4. Manual leave / weekly-off edit that revalidates.
5. Setup screens for assignments and rules.
6. README answers and deploy.
7. Record the demo from the public URL, not localhost.