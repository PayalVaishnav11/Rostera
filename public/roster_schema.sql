-- =====================================================================
-- SMART ROSTER MANAGEMENT SYSTEM - PostgreSQL schema
-- Sections:
--   0. Extensions, enums, helpers
--   1. Organisation, users, access
--   2. People: pods, employees, skills
--   3. Clients: brands, processes, shifts
--   4. Calendars: operating calendars, holidays
--   5. Coverage requirements (what the client needs)
--   6. Assignments and availability (who can do what)
--   7. Leave and comp-off
--   8. Configurable scheduling rules
--   9. Rosters (the output) and coverage snapshots
--  10. Validation: runs, violations, suggestions
--  11. Approvals, notifications, audit, simulations
--  12. Views
--
-- Precedence for "how many people does process P need on date D":
--   1) coverage_requirements row with specific_date = D
--   2) coverage_requirements row with weekday = weekday(D)
--   3) processes.default_min_staff
-- and only if the process is OPEN on D (see section 4).
-- =====================================================================

-- ---------- 0. Extensions, enums, helpers ----------------------------
CREATE EXTENSION IF NOT EXISTS btree_gist;
CREATE EXTENSION IF NOT EXISTS citext;

CREATE TYPE user_role          AS ENUM ('company_admin','pod_lead','employee');
CREATE TYPE employment_type    AS ENUM ('full_time','part_time','contract','intern');
CREATE TYPE assignment_role    AS ENUM ('primary','secondary','backup');
CREATE TYPE availability_kind  AS ENUM ('unavailable','preferred_off','preferred_work');
CREATE TYPE leave_status       AS ENUM ('pending','approved','rejected','cancelled');
CREATE TYPE comp_off_status    AS ENUM ('available','used','expired');
CREATE TYPE roster_status      AS ENUM ('draft','validated','pending_approval','published','archived');
CREATE TYPE entry_status       AS ENUM ('work','weekly_off','leave','public_holiday','comp_off','unassigned');
CREATE TYPE entry_source       AS ENUM ('generated','manual','leave_sync','imported');
CREATE TYPE severity_level     AS ENUM ('mandatory','preference','info');
CREATE TYPE violation_status   AS ENUM ('open','acknowledged','resolved','waived');
CREATE TYPE suggestion_type    AS ENUM ('backup_employee','swap_weekly_off','shift_change','reduce_requirement','manual_review');
CREATE TYPE coverage_status    AS ENUM ('ok','short','over','closed');
CREATE TYPE approval_level     AS ENUM ('pod_lead','company_admin');
CREATE TYPE approval_status    AS ENUM ('pending','approved','rejected');
CREATE TYPE validation_trigger AS ENUM ('generation','manual_edit','leave_change','rule_change','publish_check','simulation');

CREATE OR REPLACE FUNCTION set_updated_at() RETURNS trigger AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- ---------- 1. Organisation, users, access ---------------------------
CREATE TABLE organizations (
  id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name          TEXT NOT NULL,
  timezone      TEXT NOT NULL DEFAULT 'Asia/Kolkata',
  week_starts_on SMALLINT NOT NULL DEFAULT 1 CHECK (week_starts_on BETWEEN 1 AND 7), -- ISO: 1=Mon
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- employees table is created in section 2; users.employee_id FK is added after it.
CREATE TABLE users (
  id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  org_id        BIGINT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  email         CITEXT NOT NULL,
  password_hash TEXT NOT NULL,
  role          user_role NOT NULL DEFAULT 'employee',
  employee_id   BIGINT,
  is_active     BOOLEAN NOT NULL DEFAULT TRUE,
  last_login_at TIMESTAMPTZ,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (org_id, email)
);

-- ---------- 2. People -----------------------------------------------
CREATE TABLE holiday_calendars (          -- defined early: employees and processes reference it
  id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  org_id      BIGINT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  name        TEXT NOT NULL,              -- e.g. 'India national', 'Maharashtra'
  region      TEXT,
  is_default  BOOLEAN NOT NULL DEFAULT FALSE,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (org_id, name)
);

CREATE TABLE pods (
  id                BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  org_id            BIGINT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  name              TEXT NOT NULL,
  lead_employee_id  BIGINT,                -- FK added after employees exists
  is_active         BOOLEAN NOT NULL DEFAULT TRUE,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (org_id, name)
);

CREATE TABLE employees (
  id                       BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  org_id                   BIGINT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  employee_code            TEXT NOT NULL,
  full_name                TEXT NOT NULL,
  email                    CITEXT,
  phone                    TEXT,
  designation              TEXT,
  employment_type          employment_type NOT NULL DEFAULT 'full_time',
  pod_id                   BIGINT REFERENCES pods(id) ON DELETE SET NULL,
  holiday_calendar_id      BIGINT REFERENCES holiday_calendars(id),
  join_date                DATE NOT NULL,
  exit_date                DATE,
  weekly_offs_per_week     SMALLINT NOT NULL DEFAULT 1 CHECK (weekly_offs_per_week BETWEEN 0 AND 3),
  max_consecutive_work_days SMALLINT NOT NULL DEFAULT 6 CHECK (max_consecutive_work_days BETWEEN 1 AND 14),
  max_weekly_work_days     SMALLINT NOT NULL DEFAULT 6 CHECK (max_weekly_work_days BETWEEN 1 AND 7),
  is_active                BOOLEAN NOT NULL DEFAULT TRUE,
  created_at               TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at               TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (org_id, employee_code),
  CHECK (exit_date IS NULL OR exit_date >= join_date)
);

ALTER TABLE pods  ADD CONSTRAINT fk_pods_lead  FOREIGN KEY (lead_employee_id) REFERENCES employees(id) ON DELETE SET NULL;
ALTER TABLE users ADD CONSTRAINT fk_users_emp  FOREIGN KEY (employee_id)      REFERENCES employees(id) ON DELETE SET NULL;

-- pod membership history, so past rosters stay explainable after a transfer
CREATE TABLE employee_pod_history (
  id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  employee_id  BIGINT NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  pod_id       BIGINT NOT NULL REFERENCES pods(id) ON DELETE CASCADE,
  valid_from   DATE NOT NULL,
  valid_to     DATE,
  EXCLUDE USING gist (employee_id WITH =, daterange(valid_from, valid_to, '[]') WITH &&)
);

CREATE TABLE skills (
  id      BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  org_id  BIGINT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  name    TEXT NOT NULL,                 -- 'Hindi', 'NDR calling', 'Shopify'
  UNIQUE (org_id, name)
);
CREATE TABLE employee_skills (
  employee_id BIGINT NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  skill_id    BIGINT NOT NULL REFERENCES skills(id) ON DELETE CASCADE,
  level       SMALLINT NOT NULL DEFAULT 1 CHECK (level BETWEEN 1 AND 5),
  PRIMARY KEY (employee_id, skill_id)
);

-- ---------- 3. Clients: brands, processes, shifts --------------------
CREATE TABLE brands (
  id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  org_id          BIGINT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  name            TEXT NOT NULL,
  code            TEXT NOT NULL,
  client_contact  TEXT,
  onboarded_on    DATE,
  offboarded_on   DATE,
  is_active       BOOLEAN NOT NULL DEFAULT TRUE,
  notes           TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (org_id, code),
  UNIQUE (org_id, name)
);

CREATE TABLE process_types (               -- CS, ACC, NDR, Retention ... added by the manager, no code change
  id      BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  org_id  BIGINT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  code    TEXT NOT NULL,
  name    TEXT NOT NULL,
  UNIQUE (org_id, code)
);

CREATE TABLE shifts (
  id               BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  org_id           BIGINT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  name             TEXT NOT NULL,          -- 'General 9-6', 'Evening 2-11'
  start_time       TIME NOT NULL,
  end_time         TIME NOT NULL,
  crosses_midnight BOOLEAN NOT NULL DEFAULT FALSE,
  is_active        BOOLEAN NOT NULL DEFAULT TRUE,
  UNIQUE (org_id, name)
);

-- operating_calendars is defined in section 4; processes need it, so create it here.
CREATE TABLE operating_calendars (
  id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  org_id       BIGINT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  name         TEXT NOT NULL,   -- '365 days', 'Daily except holidays', 'Mon-Sat except holidays'
  description  TEXT,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (org_id, name)
);

CREATE TABLE processes (
  id                   BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  org_id               BIGINT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  brand_id             BIGINT NOT NULL REFERENCES brands(id) ON DELETE CASCADE,
  process_type_id      BIGINT NOT NULL REFERENCES process_types(id),
  name                 TEXT NOT NULL,
  operating_calendar_id BIGINT NOT NULL REFERENCES operating_calendars(id),
  holiday_calendar_id  BIGINT REFERENCES holiday_calendars(id),
  default_min_staff    SMALLINT NOT NULL DEFAULT 1 CHECK (default_min_staff >= 0),
  max_staff            SMALLINT CHECK (max_staff IS NULL OR max_staff >= default_min_staff),
  criticality          SMALLINT NOT NULL DEFAULT 3 CHECK (criticality BETWEEN 1 AND 5), -- 5 = scheduled first
  default_shift_id     BIGINT REFERENCES shifts(id),
  effective_from       DATE NOT NULL DEFAULT CURRENT_DATE,
  effective_to         DATE,
  is_active            BOOLEAN NOT NULL DEFAULT TRUE,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (brand_id, process_type_id, name),
  CHECK (effective_to IS NULL OR effective_to >= effective_from)
);

CREATE TABLE process_skills (
  process_id BIGINT NOT NULL REFERENCES processes(id) ON DELETE CASCADE,
  skill_id   BIGINT NOT NULL REFERENCES skills(id) ON DELETE CASCADE,
  min_level  SMALLINT NOT NULL DEFAULT 1 CHECK (min_level BETWEEN 1 AND 5),
  PRIMARY KEY (process_id, skill_id)
);

-- ---------- 4. Calendars ---------------------------------------------
-- One row per ISO weekday (1=Mon .. 7=Sun) per calendar.
-- 365 days:                 7 rows open, closed_on_holidays = FALSE
-- Daily except holidays:    7 rows open, closed_on_holidays = TRUE
-- Sundays + holidays off:   Sun row is_open = FALSE, rest closed_on_holidays = TRUE
CREATE TABLE operating_calendar_days (
  calendar_id        BIGINT NOT NULL REFERENCES operating_calendars(id) ON DELETE CASCADE,
  iso_weekday        SMALLINT NOT NULL CHECK (iso_weekday BETWEEN 1 AND 7),
  is_open            BOOLEAN NOT NULL DEFAULT TRUE,
  closed_on_holidays BOOLEAN NOT NULL DEFAULT TRUE,
  PRIMARY KEY (calendar_id, iso_weekday)
);

-- one-off exceptions for a single process (client shutdown, extra Sunday opening)
CREATE TABLE process_calendar_overrides (
  id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  process_id    BIGINT NOT NULL REFERENCES processes(id) ON DELETE CASCADE,
  override_date DATE NOT NULL,
  is_open       BOOLEAN NOT NULL,
  reason        TEXT,
  created_by    BIGINT REFERENCES users(id),
  UNIQUE (process_id, override_date)
);

CREATE TABLE holidays (
  id                  BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  holiday_calendar_id BIGINT NOT NULL REFERENCES holiday_calendars(id) ON DELETE CASCADE,
  holiday_date        DATE NOT NULL,
  name                TEXT NOT NULL,
  is_optional         BOOLEAN NOT NULL DEFAULT FALSE,
  UNIQUE (holiday_calendar_id, holiday_date)
);

-- ---------- 5. Coverage requirements ---------------------------------
CREATE TABLE coverage_requirements (
  id             BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  process_id     BIGINT NOT NULL REFERENCES processes(id) ON DELETE CASCADE,
  iso_weekday    SMALLINT CHECK (iso_weekday BETWEEN 1 AND 7),
  specific_date  DATE,
  shift_id       BIGINT REFERENCES shifts(id),
  min_staff      SMALLINT NOT NULL CHECK (min_staff >= 0),
  max_staff      SMALLINT CHECK (max_staff IS NULL OR max_staff >= min_staff),
  reason         TEXT,
  effective_from DATE,
  effective_to   DATE,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (iso_weekday IS NULL OR specific_date IS NULL)
);
CREATE INDEX idx_cov_req_process ON coverage_requirements (process_id, specific_date, iso_weekday);

-- ---------- 6. Assignments and availability --------------------------
CREATE TABLE assignments (
  id                 BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  employee_id        BIGINT NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  process_id         BIGINT NOT NULL REFERENCES processes(id) ON DELETE CASCADE,
  role               assignment_role NOT NULL DEFAULT 'primary',
  allocation_percent SMALLINT NOT NULL DEFAULT 100 CHECK (allocation_percent BETWEEN 1 AND 100),
  valid_from         DATE NOT NULL DEFAULT CURRENT_DATE,
  valid_to           DATE,
  notes              TEXT,
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (valid_to IS NULL OR valid_to >= valid_from),
  EXCLUDE USING gist (employee_id WITH =, process_id WITH =, daterange(valid_from, valid_to, '[]') WITH &&)
);
CREATE INDEX idx_assign_process  ON assignments (process_id);
CREATE INDEX idx_assign_employee ON assignments (employee_id);

-- recurring personal constraints and preferences
-- is_hard = TRUE  -> treated as a mandatory constraint
-- is_hard = FALSE -> treated as a preference
CREATE TABLE employee_availability_rules (
  id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  employee_id  BIGINT NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  kind         availability_kind NOT NULL,
  iso_weekday  SMALLINT CHECK (iso_weekday BETWEEN 1 AND 7),
  specific_date DATE,
  shift_id     BIGINT REFERENCES shifts(id),
  is_hard      BOOLEAN NOT NULL DEFAULT FALSE,
  valid_from   DATE,
  valid_to     DATE,
  reason       TEXT,
  CHECK (iso_weekday IS NOT NULL OR specific_date IS NOT NULL)
);
CREATE INDEX idx_avail_employee ON employee_availability_rules (employee_id);

-- ---------- 7. Leave and comp-off ------------------------------------
CREATE TABLE leave_types (
  id                BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  org_id            BIGINT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  code              TEXT NOT NULL,        -- 'CL','SL','PL','UNPAID'
  name              TEXT NOT NULL,
  is_paid           BOOLEAN NOT NULL DEFAULT TRUE,
  annual_quota_days NUMERIC(5,1),
  requires_approval BOOLEAN NOT NULL DEFAULT TRUE,
  UNIQUE (org_id, code)
);

CREATE TABLE leave_balances (
  employee_id   BIGINT NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  leave_type_id BIGINT NOT NULL REFERENCES leave_types(id) ON DELETE CASCADE,
  year          SMALLINT NOT NULL,
  allocated     NUMERIC(5,1) NOT NULL DEFAULT 0,
  used          NUMERIC(5,1) NOT NULL DEFAULT 0,
  PRIMARY KEY (employee_id, leave_type_id, year),
  CHECK (used >= 0)
);

CREATE TABLE leave_requests (
  id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  employee_id   BIGINT NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  leave_type_id BIGINT NOT NULL REFERENCES leave_types(id),
  start_date    DATE NOT NULL,
  end_date      DATE NOT NULL,
  is_half_day   BOOLEAN NOT NULL DEFAULT FALSE,
  status        leave_status NOT NULL DEFAULT 'pending',
  reason        TEXT,
  requested_by  BIGINT REFERENCES users(id),
  decided_by    BIGINT REFERENCES users(id),
  decided_at    TIMESTAMPTZ,
  decision_note TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (end_date >= start_date)
);
CREATE INDEX idx_leave_emp_dates ON leave_requests (employee_id, start_date, end_date) WHERE status = 'approved';

CREATE TABLE comp_off_credits (
  id                BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  employee_id       BIGINT NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  earned_on         DATE NOT NULL,         -- the Sunday/holiday that was worked
  reason            TEXT,
  expires_on        DATE,
  status            comp_off_status NOT NULL DEFAULT 'available',
  approved_by       BIGINT REFERENCES users(id),
  used_on           DATE,                  -- date it was taken as comp-off
  CHECK (used_on IS NULL OR status = 'used')
);
CREATE INDEX idx_compoff_emp ON comp_off_credits (employee_id, status);

-- ---------- 8. Configurable scheduling rules -------------------------
-- rule_definitions is a catalogue of rule codes the engine understands.
-- rule_settings switches them on and sets parameters at org, brand, process or employee level.
CREATE TABLE rule_definitions (
  code             TEXT PRIMARY KEY,       -- 'MIN_COVERAGE','MAX_CONSEC_DAYS','MIN_WEEKLY_OFFS','NO_DOUBLE_BOOKING',
                                           -- 'PREFERRED_OFF','FAIR_SUNDAYS','MIN_REST_HOURS','SKILL_MATCH'
  name             TEXT NOT NULL,
  description      TEXT,
  default_severity severity_level NOT NULL,
  default_params   JSONB NOT NULL DEFAULT '{}'::jsonb
);

CREATE TABLE rule_settings (
  id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  org_id      BIGINT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  rule_code   TEXT NOT NULL REFERENCES rule_definitions(code),
  brand_id    BIGINT REFERENCES brands(id) ON DELETE CASCADE,
  process_id  BIGINT REFERENCES processes(id) ON DELETE CASCADE,
  employee_id BIGINT REFERENCES employees(id) ON DELETE CASCADE,
  severity    severity_level NOT NULL,
  params      JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_enabled  BOOLEAN NOT NULL DEFAULT TRUE
);
CREATE UNIQUE INDEX uq_rule_scope ON rule_settings
  (org_id, rule_code, COALESCE(brand_id,0), COALESCE(process_id,0), COALESCE(employee_id,0));

-- ---------- 9. Rosters -----------------------------------------------
-- A roster is one version for one month. Scenarios (what-if / alternative plans) are
-- rosters with is_scenario = TRUE and parent_roster_id pointing at the base.
CREATE TABLE rosters (
  id               BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  org_id           BIGINT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  month_start      DATE NOT NULL CHECK (EXTRACT(DAY FROM month_start) = 1),
  version          INT NOT NULL DEFAULT 1,
  status           roster_status NOT NULL DEFAULT 'draft',
  is_scenario      BOOLEAN NOT NULL DEFAULT FALSE,
  scenario_name    TEXT,
  parent_roster_id BIGINT REFERENCES rosters(id) ON DELETE SET NULL,
  generation_params JSONB NOT NULL DEFAULT '{}'::jsonb,   -- seed, weights, locked cells policy
  generated_by     BIGINT REFERENCES users(id),
  generated_at     TIMESTAMPTZ,
  published_by     BIGINT REFERENCES users(id),
  published_at     TIMESTAMPTZ,
  notes            TEXT,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (org_id, month_start, version)
);
CREATE UNIQUE INDEX uq_one_published_roster ON rosters (org_id, month_start)
  WHERE status = 'published' AND NOT is_scenario;

-- one row per employee per day: the employee's status
CREATE TABLE roster_entries (
  id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  roster_id       BIGINT NOT NULL REFERENCES rosters(id) ON DELETE CASCADE,
  employee_id     BIGINT NOT NULL REFERENCES employees(id),
  work_date       DATE NOT NULL,
  status          entry_status NOT NULL,
  shift_id        BIGINT REFERENCES shifts(id),
  source          entry_source NOT NULL DEFAULT 'generated',
  is_locked       BOOLEAN NOT NULL DEFAULT FALSE,   -- regeneration must not touch locked cells
  leave_request_id BIGINT REFERENCES leave_requests(id),
  comp_off_id     BIGINT REFERENCES comp_off_credits(id),
  note            TEXT,
  updated_by      BIGINT REFERENCES users(id),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (roster_id, employee_id, work_date)
);
CREATE INDEX idx_entry_date   ON roster_entries (roster_id, work_date);
CREATE INDEX idx_entry_status ON roster_entries (roster_id, status);

-- which process(es) a WORKING entry serves. Lets one person split a day across brands.
-- Coverage = SUM(allocation_percent)/100 per process per day.
CREATE TABLE roster_allocations (
  id                 BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  roster_entry_id    BIGINT NOT NULL REFERENCES roster_entries(id) ON DELETE CASCADE,
  process_id         BIGINT NOT NULL REFERENCES processes(id),
  allocation_percent SMALLINT NOT NULL DEFAULT 100 CHECK (allocation_percent BETWEEN 1 AND 100),
  UNIQUE (roster_entry_id, process_id)
);
CREATE INDEX idx_alloc_process ON roster_allocations (process_id);

-- computed result of validation: fast source for brand / process / company views
CREATE TABLE coverage_snapshots (
  roster_id        BIGINT NOT NULL REFERENCES rosters(id) ON DELETE CASCADE,
  process_id       BIGINT NOT NULL REFERENCES processes(id) ON DELETE CASCADE,
  work_date        DATE NOT NULL,
  is_open          BOOLEAN NOT NULL,
  required_staff   NUMERIC(5,2) NOT NULL DEFAULT 0,
  scheduled_staff  NUMERIC(5,2) NOT NULL DEFAULT 0,
  available_pool   SMALLINT NOT NULL DEFAULT 0,    -- assigned employees not on leave/holiday that day
  status           coverage_status NOT NULL,
  computed_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (roster_id, process_id, work_date)
);

-- fairness tracking per employee per roster (Sundays, holidays, weekend offs)
CREATE TABLE employee_fairness_stats (
  roster_id          BIGINT NOT NULL REFERENCES rosters(id) ON DELETE CASCADE,
  employee_id        BIGINT NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  sundays_worked     SMALLINT NOT NULL DEFAULT 0,
  holidays_worked    SMALLINT NOT NULL DEFAULT 0,
  weekend_offs_given SMALLINT NOT NULL DEFAULT 0,
  total_work_days    SMALLINT NOT NULL DEFAULT 0,
  preferences_met    SMALLINT NOT NULL DEFAULT 0,
  preferences_missed SMALLINT NOT NULL DEFAULT 0,
  PRIMARY KEY (roster_id, employee_id)
);

-- ---------- 10. Validation -------------------------------------------
CREATE TABLE validation_runs (
  id               BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  roster_id        BIGINT NOT NULL REFERENCES rosters(id) ON DELETE CASCADE,
  triggered_by     validation_trigger NOT NULL,
  run_by           BIGINT REFERENCES users(id),
  mandatory_count  INT NOT NULL DEFAULT 0,
  preference_count INT NOT NULL DEFAULT 0,
  duration_ms      INT,
  run_at           TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE violations (
  id                BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  roster_id         BIGINT NOT NULL REFERENCES rosters(id) ON DELETE CASCADE,
  validation_run_id BIGINT REFERENCES validation_runs(id) ON DELETE SET NULL,
  rule_code         TEXT NOT NULL REFERENCES rule_definitions(code),
  severity          severity_level NOT NULL,
  brand_id          BIGINT REFERENCES brands(id),
  process_id        BIGINT REFERENCES processes(id),
  employee_id       BIGINT REFERENCES employees(id),
  work_date         DATE,
  message           TEXT NOT NULL,               -- human-readable explanation
  details           JSONB NOT NULL DEFAULT '{}'::jsonb,
  status            violation_status NOT NULL DEFAULT 'open',
  resolved_by       BIGINT REFERENCES users(id),
  resolved_at       TIMESTAMPTZ,
  resolution_note   TEXT,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_viol_roster_open ON violations (roster_id, severity) WHERE status = 'open';
CREATE INDEX idx_viol_date        ON violations (roster_id, work_date);

CREATE TABLE violation_suggestions (
  id                BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  violation_id      BIGINT NOT NULL REFERENCES violations(id) ON DELETE CASCADE,
  type              suggestion_type NOT NULL,
  suggested_employee_id BIGINT REFERENCES employees(id),
  details           JSONB NOT NULL DEFAULT '{}'::jsonb,   -- e.g. swap partner, date, side effects
  score             NUMERIC(6,2),                          -- higher = better candidate
  is_applied        BOOLEAN NOT NULL DEFAULT FALSE,
  applied_by        BIGINT REFERENCES users(id),
  applied_at        TIMESTAMPTZ
);

-- ---------- 11. Approvals, notifications, audit, simulations ---------
CREATE TABLE roster_approvals (
  id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  roster_id     BIGINT NOT NULL REFERENCES rosters(id) ON DELETE CASCADE,
  level         approval_level NOT NULL,
  pod_id        BIGINT REFERENCES pods(id),         -- set for pod_lead level
  approver_id   BIGINT REFERENCES users(id),
  status        approval_status NOT NULL DEFAULT 'pending',
  comment       TEXT,
  decided_at    TIMESTAMPTZ,
  UNIQUE (roster_id, level, pod_id)
);

CREATE TABLE change_simulations (
  id                 BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  base_roster_id     BIGINT NOT NULL REFERENCES rosters(id) ON DELETE CASCADE,
  scenario_roster_id BIGINT REFERENCES rosters(id) ON DELETE SET NULL,
  change_type        TEXT NOT NULL,                 -- 'add_leave','remove_employee','change_requirement'
  change_payload     JSONB NOT NULL,
  impact_summary     JSONB NOT NULL DEFAULT '{}'::jsonb,   -- new gaps, affected brands, suggestions
  created_by         BIGINT REFERENCES users(id),
  created_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE notifications (
  id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  org_id      BIGINT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  user_id     BIGINT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type        TEXT NOT NULL,     -- 'roster_published','roster_changed','leave_approved','gap_detected'
  payload     JSONB NOT NULL DEFAULT '{}'::jsonb,
  read_at     TIMESTAMPTZ,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_notif_user_unread ON notifications (user_id) WHERE read_at IS NULL;

CREATE TABLE audit_logs (
  id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  org_id       BIGINT NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  user_id      BIGINT REFERENCES users(id),
  entity_type  TEXT NOT NULL,
  entity_id    BIGINT,
  action       TEXT NOT NULL,                 -- 'create','update','delete','publish','override'
  before_state JSONB,
  after_state  JSONB,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_audit_entity ON audit_logs (org_id, entity_type, entity_id);

-- ---------- updated_at triggers --------------------------------------
DO $$
DECLARE t TEXT;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'organizations','users','holiday_calendars','pods','employees','brands',
    'operating_calendars','processes','assignments','leave_requests','rosters'
  ] LOOP
    EXECUTE format('CREATE TRIGGER trg_%s_updated BEFORE UPDATE ON %I FOR EACH ROW EXECUTE FUNCTION set_updated_at()', t, t);
  END LOOP;
END $$;

-- ---------- 12. Views -------------------------------------------------
CREATE VIEW v_coverage_gaps AS
SELECT cs.roster_id, b.name AS brand, pt.name AS process_type, p.id AS process_id,
       cs.work_date, cs.required_staff, cs.scheduled_staff, cs.available_pool
FROM coverage_snapshots cs
JOIN processes p      ON p.id = cs.process_id
JOIN brands b         ON b.id = p.brand_id
JOIN process_types pt ON pt.id = p.process_type_id
WHERE cs.status = 'short';

CREATE VIEW v_open_violations AS
SELECT v.*, e.full_name AS employee_name, b.name AS brand_name
FROM violations v
LEFT JOIN employees e ON e.id = v.employee_id
LEFT JOIN brands b    ON b.id = v.brand_id
WHERE v.status = 'open';

-- single-resource brands = brands whose active processes are all served by one employee
CREATE VIEW v_single_resource_brands AS
SELECT b.id AS brand_id, b.name, MIN(a.employee_id) AS sole_employee_id
FROM brands b
JOIN processes p   ON p.brand_id = b.id AND p.is_active
JOIN assignments a ON a.process_id = p.id AND a.valid_to IS NULL
GROUP BY b.id, b.name
HAVING COUNT(DISTINCT a.employee_id) = 1;

-- ---------- seed: rule catalogue (engine reads these codes) ----------
INSERT INTO rule_definitions (code, name, description, default_severity, default_params) VALUES
 ('MIN_COVERAGE',     'Minimum coverage',          'Open process must have at least the required staff',    'mandatory', '{}'),
 ('NO_DOUBLE_BOOKING','No double booking',         'Employee allocation per day must not exceed 100%',      'mandatory', '{"max_percent":100}'),
 ('MIN_WEEKLY_OFFS',  'Minimum weekly offs',       'Employee must get required offs each week',             'mandatory', '{"per_week":1}'),
 ('MAX_CONSEC_DAYS',  'Max consecutive work days', 'No more than N working days in a row',                  'mandatory', '{"days":6}'),
 ('MIN_REST_HOURS',   'Minimum rest between shifts','Gap between end of one shift and start of next',       'mandatory', '{"hours":10}'),
 ('SKILL_MATCH',      'Skill match',               'Assigned employee must meet process skill levels',      'preference','{}'),
 ('PREFERRED_OFF',    'Preferred weekly off',      'Honour employee preferred off day where possible',      'preference','{}'),
 ('FAIR_SUNDAYS',     'Fair Sunday distribution',  'Spread Sunday and holiday work evenly',                 'preference','{"max_spread":1}'),
 ('SINGLE_POINT_RISK','Single point of failure',   'Brand has one resource; leave creates a total gap',     'info',      '{}');
