# Production Data Model Roadmap

`public/roster_schema.sql` is a valuable target design and domain checklist. It is not a drop-in schema migration for the current Prisma database. The live development database was created with `prisma db push` and has no Prisma Migrate history; applying this SQL directly would create a second, incompatible set of tables rather than evolve the existing data.

## Current Decisions

- Clerk owns sign-in, sessions, invitations, and identity verification. Do not store `password_hash` in PostgreSQL.
- The first deployment is for one company. Keep organization scoping in the target design so a future multi-company product can be isolated cleanly.
- Prisma owns the PostgreSQL model and migrations. Use migrations against a staging copy after baselining the existing schema; never use `db push` as the production deployment mechanism.
- Keep existing `cuid` string identifiers during the initial rollout. The SQL's `BIGINT` identity IDs cannot be substituted without rewriting every foreign key and dependent roster record.
- Clerk user roles are mirrored in the app database. A verified Clerk identity is linked to a pre-provisioned app user by email; invitations are created by admins.

## SQL Section Assessment

| SQL section | Current coverage | Recommended adoption |
| --- | --- | --- |
| 0. Enums, extensions, helpers | Prisma enums cover roster status, day status, calendar type, and conflict severity. | Add PostgreSQL extensions and exclusion constraints only in explicit reviewed migrations. Keep timestamps in Prisma where possible. |
| 1. Organization, users, access | Clerk proxy, `AppUser`, `ADMIN`/`POD_LEAD`/`EMPLOYEE`, invitation mapping, and route/action checks are implemented. | Add an `Organization` row and `organizationId` foreign keys before supporting multiple companies. Clerk remains the credential authority. |
| 2. People, pods, skills | Employee, pod, pod lead, preferred weekly-off day exist. | Add employee code, email/contact policy, employment type, hire/exit dates, work limits, pod history, skills, and skill levels. |
| 3. Clients, processes, shifts | Brand, Process, and BrandProcess exist; no shift model. | Decide whether process definitions are global types plus per-brand process instances. The SQL's per-brand `processes` model is more expressive; migrate assignments deliberately. Add shifts when intraday coverage is required. |
| 4. Calendars and holidays | Three calendar presets and a global holiday list exist; India calendar sync/manual overrides exist. | Add named holiday calendars, employee/process calendar selection, weekday opening rows, date overrides, regional calendars, and effective dates. |
| 5. Coverage requirements | One `minStaff` per brand-process exists. | Adopt weekday/date/shift-specific `coverage_requirements` with precedence: exact date, weekday, then process default. Add maximum staffing if operationally meaningful. |
| 6. Assignments and availability | Employee-to-brand-process assignments and per-day hard availability exist. | Add assignment role, allocation percentage, validity dates, skills, recurring hard/soft preferences, and database-enforced no-overlap/no-double-booking rules. |
| 7. Leave and comp-off | Basic availability exists; pending leave requests with approve/reject, date ranges, requester/reviewer, and approved hard blocks are now implemented. | Add leave types, balances, half-day support, comp-off earning/expiry/usage, cancellation, and policy-specific approval rules. |
| 8. Scheduling rules | Weekly-off preference and minimum coverage logic are in the scheduler. | Add a versioned rule catalogue and scoped settings only as each rule is implemented and tested. Target rules include max consecutive days, weekly rest, fairness, skill match, and double booking. |
| 9. Rosters and snapshots | One mutable roster per month with day rows and conflicts exists. | Add immutable versions, source/lock fields, scenarios, daily process allocations, coverage snapshots, and fairness stats. Do not overwrite published history during regeneration. |
| 10. Validation | Hard/soft conflict records with explanations and backup suggestions exist. | Add validation run history, rule codes, violation lifecycle, structured details, and suggestion application history. |
| 11. Approvals, notifications, audit, simulations | Leave review exists. Roster publishing exists; audit, notifications, scenario simulation, and pod-level roster approval do not. | Add explicit approval workflows, immutable audit records, outbox-backed notifications, and scenario rosters after versioned rosters exist. Roster approval remains admin-publish only for the chosen workflow. |
| 12. Views | The application computes views in Prisma and renders them in Next.js. | Add SQL views/materialized snapshots only after query profiling demonstrates a need; keep authorization filters outside unscoped views. |

## Safe Migration Order

1. Back up PostgreSQL and create a staging copy with the current seeded and manually added data.
2. Baseline the current Prisma schema so Migrate understands the tables already created by `db push`.
3. Keep the additive `AppUser` and `LeaveRequest` changes as the first migration after the baseline; verify role assignments and existing roster rows in staging.
4. Add organization scoping and employee lifecycle fields. Backfill the existing company and records before making new fields required.
5. Migrate brand/process/assignment relationships and operating calendars in a compatibility release. Compare old and new scheduler results for the same data before switching generation.
6. Add effective-dated coverage requirements, shifts, and allocation constraints; extend pure scheduler tests for each new hard rule.
7. Introduce immutable roster versions, validation runs, snapshots, audit history, and notifications. Preserve published rosters as historical records.
8. Deploy migrations through CI against staging first, then production. Do not run `prisma db push --force-reset` or execute `public/roster_schema.sql` against production.

## Current Runtime Setup

1. Configure the Clerk dashboard for invitation-only signup. The application rejects direct signup URLs without an invitation ticket, but the Clerk project must also disallow open account creation.
2. Set `CLERK_BOOTSTRAP_ADMIN_EMAIL` in `.env` to the verified email of the first company admin, sign in once, and then remove that bootstrap variable.
3. Admins invite accounts from Setup and assign the role and employee record. Pod-lead access is checked against the employee's current pod-lead relationship.
4. Employees submit leave/comp-off requests from Roster → Changes. Admins or the employee's pod lead review requests; approval creates hard availability blocks and revalidates existing rosters.

## Important Current Limits

The current role and leave foundation is not yet a full HR/operations platform. It does not yet include organization isolation, leave balances/policies, shift-based scheduling, effective-dated assignments, immutable published roster versions, audit logs, notifications, alternative scenarios, or database exclusion constraints. These should be added in the sequence above rather than approximated with UI-only rules.
