# Smart Roster Management System

Coverage-first monthly roster planner for a multi-brand CX / operations team. Built for the DataStraw internship assessment.

**Stack:** Next.js (App Router) + TypeScript · Prisma · SQLite (local / demo) · Tailwind · Vitest  
**Optional production DB:** Supabase Postgres (same Prisma schema; change `provider` to `postgresql`)

## What it does

- Maintains employees, pods, brands, processes, assignments, holidays, and leave in the database
- Separates **brand-process operating calendars** from **employee availability**
- Generates a monthly roster with coverage-first weekly offs
- Detects hard coverage gaps and soft preference violations, with backup suggestions
- Supports company / pod / brand / process / employee views
- Lets an ops manager change a day (e.g. mark leave) and revalidate affected coverage
- Exports the roster as CSV

## Quick start

```bash
npm install
cp .env.example .env
npx prisma db push
npm run db:seed
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

Demo month is **December 2026** (seeded holidays, leaves, and a generated draft roster).

```bash
npm test          # scheduler unit tests
npm run build     # generate client, push schema, seed, build
```

## Assumptions

- Fictional brand and employee names
- Day-level scheduling only (no shifts)
- Public holidays for Dec 2026: Christmas Day (25), Boxing Day Observed (26)
- Preferred weekly off is a **soft** preference
- Leave, comp-off, unavailable, and public holidays (for the employee calendar) are **hard** blocks
- `minStaff` defaults to 1; CedarKitchen CS uses `minStaff: 2`
- ~80% of brands are single-employee; the rest have 2–3 people, including shared-process cases
- Backup suggestions list people who already run the same process on another brand and are working that day (same pod preferred). The manager still assigns them.

## Architecture

```
Browser UI  →  Next.js Server Actions  →  Prisma  →  SQLite / Postgres
                         ↓
                 lib/scheduler.ts (pure coverage engine)
```

There is no separate FastAPI service and no auth wall. Reviewers can open the public URL and use the seeded data immediately.

## How you think (assessment answers)

### 1. How did you model employees, brands, processes, pods, and their relationships?

- **Pod** has many employees and one optional **pod lead** (an employee).
- **Brand** and **Process** are linked through **BrandProcess**, which stores the operating calendar and `minStaff`.
- **Assignment** links an employee to a brand-process. That is the resource allocation table — multi-brand and multi-process work is just multiple rows.
- **Availability** and **PublicHoliday** feed the employee calendar; brand-process calendars are independent.

### 2. How does the system generate a roster and decide if constraints are satisfied?

1. Mark hard offs from leave / comp-off / unavailable / holidays.
2. Decide which dates each brand-process must operate.
3. Grant preferred weekly offs only when every covered brand-process still meets `minStaff`.
4. Recompute coverage. Any shortfall becomes a **hard** conflict with a plain-language explanation. Skipped preferences become **soft** notes.

### 3. Single-resource brands vs multi-employee brands?

Single-resource brands have one assignee on every process. If that person is off on a required day, every process they own gaps, and the message says they are the only assignee. Multi-employee brands are validated **per process**: a leave only hurts the processes that person covers, and shared processes with another available assignee stay green when `minStaff` is still met.

### 4. What if the sole brand owner is unavailable on a required day?

The roster still generates, but that brand-process day is a hard conflict. The UI highlights linked cells and suggests backups who already do that process elsewhere. The manager decides the reassignment.

### 5. Conflicting requirements or insufficient staffing?

Hard constraints always win over preferences. The engine never invents coverage. Insufficient staffing is listed with date, brand, process, required vs available counts, who is blocked, and optional backup names.

### 6. What is automated vs human-controlled?

**Automated:** weekly-off placement when safe, coverage validation, conflict explanations, backup hints, CSV export.  
**Human:** publishing intent, approving leave, overriding a day, choosing a backup assignee. Ops judgment stays in the loop because reassignment has client and workload implications the rules cannot see.

### 7. If the company doubled headcount and brands?

Keep the same relational model. Move to Postgres (Supabase), add indexes on roster day lookups, paginate / virtualize the grid, and consider a background job for generation. If constraints grow (shifts, skills, fairness quotas), introduce a real solver (e.g. OR-Tools) behind the same validation API.

### 8. If you had one more week?

Role-based access (ops manager vs pod lead) with Clerk or Supabase Auth, durable hosted Postgres, approval workflow for published changes, and fairer weekly-off distribution across pods.

## Deploy notes

1. Push to GitHub.
2. Import the repo on [Vercel](https://vercel.com).
3. Set `DATABASE_URL` — for a quick demo, SQLite seeded at build works for **read** demos; for durable writes after deploy, switch Prisma `provider` to `postgresql` and use a Supabase connection string.
4. Build command: `npm run build` (seeds sample data including the Dec 2026 roster).

## Submission checklist

- [ ] Public application URL
- [ ] This GitHub repository
- [ ] LinkedIn profile link
- [ ] 3–5 minute demo video (generate / open roster, show two calendars, open a conflict, mark leave, show gap + backup)
- [ ] Short approach note in the email

Email subject: `Smart Roster Management System Assignment - [Your Full Name]`
