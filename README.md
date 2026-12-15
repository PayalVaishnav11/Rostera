# Rostera – Smart Workforce & Roster Management Platform

Rostera is a multi-tenant workforce and roster management platform designed to simplify employee scheduling across multiple brands, operational processes, and teams.

It helps organizations manage workforce assignments, employee availability, operating calendars, and monthly rosters while identifying staffing gaps and scheduling conflicts.

The platform focuses on making roster generation more structured, transparent, and reliable by considering real-world workforce constraints.

---

## Application Preview

### Dashboard
<!-- Replace with your actual dashboard screenshot -->
![Rostera Dashboard](docs/screenshots/dashboard.png)

### Company Roster
<!-- Monthly employee roster -->
![Company Roster](docs/screenshots/company-roster.png)

### Conflict Management
<!-- Hard conflicts and soft preferences -->
![Roster Conflict Management](docs/screenshots/roster-conflicts.png)

### Availability Management
<!-- Leave, comp-off and date-range availability -->
![Availability Management](docs/screenshots/availability.png)

### Employee Assignments
<!-- Employee to brand-process mapping -->
![Employee Assignments](docs/screenshots/assignments.png)

### Coverage Configuration
<!-- Brand-process operating calendars and staffing rules -->
![Coverage Configuration](docs/screenshots/coverage-rules.png)

---

## Problem Statement

Organizations managing multiple brands and operational processes often face difficulties maintaining employee schedules manually.

Common challenges include:

- Managing employees across multiple brands and processes.
- Maintaining different operating calendars for different processes.
- Handling weekly offs, planned leave, comp-offs, and public holidays.
- Ensuring minimum staffing requirements are met every day.
- Identifying coverage gaps when assigned employees become unavailable.
- Managing changes to an already-generated roster.

Rostera addresses these challenges through centralized workforce management and constraint-aware monthly roster generation.

---

## Key Features

### 1. Multi-Tenant Workspace Architecture
- Supports multiple organizations through workspace-based isolation.
- Workspace-scoped data access and role-based permissions.
- Separate workforce, assignments, brands, processes, and roster data for each workspace.

### 2. Workforce Management
- Manage employees and their designations.
- Organize employees into operational pods.
- Assign pod leads.
- Configure employee weekly-off days and weekly-off policies.
- Maintain employee and team information.

### 3. Brand & Process Management
- Manage multiple brands and operational processes.
- Connect processes to individual brands.
- Configure process-specific operating calendars.
- Define minimum daily staffing requirements.
- Support different operating schedules across processes.

### 4. Employee Assignments
- Assign employees to specific brand-process combinations.
- Maintain employee responsibility mappings.
- Support assignment validity periods through the assignment data model.

### 5. Availability Management
- Record planned leave, comp-off, and unavailability.
- Support date-range availability records.
- Treat both start and end dates as inclusive.
- Consider employee availability during roster generation.

### 6. Intelligent Roster Generation
The scheduling engine considers:

- Employee assignments and assignment validity.
- Mandatory and preferred weekly offs.
- Employee availability.
- Public holidays.
- Brand-process operating calendars.
- Minimum staffing requirements.

It generates monthly employee schedules while checking coverage requirements.

### 7. Conflict Detection
Rostera identifies scheduling problems instead of silently generating invalid coverage.

Examples include:

- Insufficient assigned employees for a process.
- Employees unavailable because of leave or other recorded absence.
- Weekly-off preferences that cannot be accommodated without reducing required coverage.
- Daily staffing requirements that cannot be satisfied.

Conflicts are presented with explanations and potential backup suggestions.

### 8. Interactive Roster Management
- Company, pod, brand, process, and employee roster views.
- Calendar and schedule views.
- Manual roster editing.
- Draft roster revalidation after relevant scheduling changes.
- CSV roster export.

### 9. Authentication & Authorization
- Clerk-based authentication.
- Role-based access control.
- Workspace-level authorization.
- Restricted administrative operations.

---

## Technology Stack

| Category | Technologies |
|---|---|
| Frontend | Next.js, React, TypeScript |
| Styling | Tailwind CSS, shadcn/ui |
| Backend | Next.js Server Actions and server-side services |
| Database | PostgreSQL |
| ORM | Prisma ORM |
| Authentication | Clerk |
| Icons | Lucide React |
| Package Manager | npm |

---

## System Architecture

Rostera follows a modular full-stack architecture.

```text
                    Rostera
                       |
          +------------+------------+
          |                         |
      Frontend                 Authentication
          |                       Clerk
       Next.js
          |
    React Components
          |
    Server Actions
          |
    Service Layer
          |
    Scheduler Engine
          |
    Prisma ORM
          |
      PostgreSQL
```

### Main Application Modules

- **Workforce:** Employees, designations, and pods.
- **Configuration:** Brands, processes, and coverage rules.
- **Assignments:** Employee-to-brand-process responsibilities.
- **Availability:** Leave, comp-off, and unavailability.
- **Scheduling:** Monthly roster generation and validation.
- **Conflicts:** Hard coverage gaps and soft preferences.
- **Reporting:** Roster views and CSV exports.

---

## Roster Generation Workflow

The roster generation engine follows a constraint-aware scheduling workflow.

1. Load workspace-specific employees, assignments, operating calendars, coverage rules, holidays, and availability.
2. Identify the active employee assignments for the selected roster period.
3. Determine operating days for each brand-process combination.
4. Apply employee unavailability and mandatory weekly offs.
5. Consider preferred weekly offs while protecting minimum staffing requirements.
6. Calculate daily available staffing for each operating process.
7. Generate hard conflicts when minimum coverage cannot be satisfied.
8. Generate roster entries and associated conflict information.

**Scheduling principle:** Mandatory coverage requirements take priority over preferred weekly-off requests. Unresolved hard coverage conflicts must be addressed before publishing a roster.

---

## Database Design

The database uses PostgreSQL with Prisma ORM.

Core entities include:

- Workspace
- WorkspaceMembership
- AppUser
- Employee
- Designation
- Pod
- Brand
- Process
- BrandProcess
- CoverageRule
- Assignment
- PublicHoliday
- Availability
- LeaveRequest
- Roster
- RosterDay
- RosterAllocation
- RosterConflict
- AuditLog
- WorkspaceInvitation

Workspace-level scoping and composite relationships help maintain tenant isolation and relational integrity.

---

## Getting Started

### Prerequisites

- Node.js (compatible with the project's package configuration)
- npm
- PostgreSQL
- Clerk application credentials

### 1. Clone the repository

```bash
git clone https://github.com/PayalVaishnav11/Rostera.git

cd Rostera
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

Create a `.env` file in the project root.

Use the `.env.example` file as a reference.

Configure the required database and Clerk credentials.

```env
DATABASE_URL="your_postgresql_connection_string"

NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY="your_clerk_publishable_key"

CLERK_SECRET_KEY="your_clerk_secret_key"
```

Add any additional environment variables required by your local configuration.

### 4. Generate Prisma Client

```bash
npx prisma generate
```

### 5. Apply database migrations

```bash
npx prisma migrate dev
```

### 6. Start the development server

```bash
npm run dev
```

Open:

http://localhost:3000

---

## Security & Data Integrity

Rostera follows workspace-scoped data access patterns.

Important design considerations include:

- Workspace isolation in database queries.
- Role-based authorization for administrative actions.
- Composite relational constraints for tenant-owned records.
- Server-side validation of scheduling and assignment inputs.
- Transactional database operations where consistency is required.

---

## Future Enhancements

Potential improvements include:

- Temporary employee assignments and backup coverage workflows.
- Automated backup allocation and alternative roster suggestions.
- More advanced scheduling optimization and fairness algorithms.
- Shift-based scheduling and workload/capacity validation.
- Leave approval and notification improvements.
- Roster publishing and approval workflows.
- Enhanced analytics and workforce utilization reports.

---

## Project Goals

Rostera is being developed with a focus on solving practical workforce scheduling problems through reliable business logic, structured data modeling, and a maintainable multi-tenant architecture.

The primary objective is to make employee roster management more efficient while maintaining visibility into staffing requirements and scheduling conflicts.

---

## Author

**Payal Vaishnav**

Full Stack Developer

GitHub: [PayalVaishnav11](https://github.com/PayalVaishnav11)

Project Repository: [Rostera](https://github.com/PayalVaishnav11/Rostera)