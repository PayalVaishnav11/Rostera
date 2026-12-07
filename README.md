# Rostera – Smart Workforce & Roster Management

**Intelligent workforce scheduling for multi-brand operations.**

Rostera is a workforce and roster management platform designed to simplify employee scheduling across multiple brands, operational processes, and teams. It helps operations teams organize their workforce, manage employee availability, configure operating calendars, generate monthly rosters, and identify staffing gaps before schedules are finalized.

The platform is being developed as a multi-tenant SaaS application, allowing independent organizations to manage their workforce within isolated company workspaces.

---

## Table of Contents

- [Overview](#overview)
- [Key Capabilities](#key-capabilities)
- [How Rostera Works](#how-rostera-works)
- [User Roles](#user-roles)
- [Multi-Tenant Architecture](#multi-tenant-architecture)
- [Technology Stack](#technology-stack)
- [Project Structure](#project-structure)
- [Getting Started](#getting-started)
- [Environment Variables](#environment-variables)
- [Database Architecture](#database-architecture)
- [Development Roadmap](#development-roadmap)
- [Contributing](#contributing)
- [License](#license)

---

## Overview

Managing employee schedules across multiple brands and operational processes can become complicated when each brand follows different working calendars, staffing requirements, and availability rules.

Traditional spreadsheet-based scheduling often makes it difficult to:

- Maintain adequate staffing across all operational processes.
- Coordinate employees working across multiple brands.
- Account for weekly offs, public holidays, and planned leaves.
- Identify scheduling conflicts and uncovered shifts.
- Handle last-minute employee availability changes.
- Maintain consistent visibility across teams and departments.

Rostera aims to address these challenges through a centralized, rules-driven workforce scheduling system.

## Key Capabilities

### 1. Workforce Management
- Maintain employee profiles and employment information.
- Organize employees into operational pods.
- Assign pod leads and manage team structures.
- Configure employee working preferences and capacity limits.
- Track employee availability.

### 2. Multi-Brand & Process Management
- Manage multiple client brands within a company workspace.
- Configure operational processes for each brand.
- Define minimum staffing requirements.
- Support employees assigned to multiple brands and processes.
- Maintain employee training and authorization eligibility.

### 3. Operating Calendar Management
- Configure brand-specific operating calendars.
- Support different weekly operating schedules.
- Manage public holidays and date-specific operating rules.
- Define minimum staffing requirements for specific weekdays or dates.

### 4. Intelligent Roster Generation
- Generate monthly employee rosters.
- Consider employee assignments and availability.
- Account for weekly offs, holidays, approved leaves, and comp-offs.
- Evaluate staffing requirements across brands and processes.
- Support employee scheduling preferences and capacity constraints.

### 5. Conflict Detection & Coverage Validation
- Identify insufficient staffing.
- Detect uncovered brand/process requirements.
- Highlight availability and scheduling conflicts.
- Suggest potential backup employees where eligible.
- Distinguish mandatory scheduling constraints from employee preferences.

### 6. Roster Management
- Maintain monthly roster drafts.
- Support manual schedule adjustments.
- Track roster changes and their sources.
- Review conflicts before publishing.
- Maintain roster history.

---

## How Rostera Works

The platform follows a structured workforce planning workflow.

**Step 1 – Configure**

Set up the organization's workspace, employees, pods, brands, processes, assignments, operating calendars, holidays, and availability.

**Step 2 – Generate**

Select a planning month and prepare a roster using configured staffing requirements and employee scheduling constraints.

**Step 3 – Validate**

Review coverage, identify conflicts, inspect staffing gaps, and evaluate possible resolutions.

**Step 4 – Publish**

Finalize and publish the reviewed roster for employees and operational teams.

---

## User Roles

Rostera is designed around workspace-scoped role-based access control.

| Role | Responsibilities |
|---|---|
| Company Admin | Manages the organization's workspace, workforce, brands, processes, assignments, and rosters. |
| Pod Lead | Manages assigned pods and oversees team scheduling. |
| Employee | Views personal roster information and relevant availability details. |

Each organization operates within its own workspace. User permissions are associated with their membership in that workspace.

---

## Multi-Tenant Architecture

Rostera follows a shared-application, shared-database multi-tenant architecture.

Each registered organization receives an independent workspace.

For example:

- Organization A → Workspace A
- Organization B → Workspace B
- Organization C → Workspace C

Each workspace maintains its own:

- Employees and pods
- Brands and operational processes
- Assignments and eligibility records
- Availability and leave requests
- Operating calendars and holidays
- Monthly rosters and conflicts

Tenant isolation is enforced through workspace-scoped data relationships, composite database constraints, and server-side authorization.

The same application and database infrastructure can serve multiple organizations without mixing their operational data.

---

## Technology Stack

| Category | Technologies |
|---|---|
| Frontend | Next.js, React, TypeScript |
| Styling | Tailwind CSS |
| Authentication | Clerk |
| Backend | Next.js Server-side APIs |
| Database | PostgreSQL |
| ORM | Prisma |
| Database Adapter | Prisma PostgreSQL Adapter |
| Date Handling | date-fns |
| Charts | Recharts |
| Animations | Framer Motion |
| Icons | Lucide React |
| Testing | Vitest |
| Code Quality | ESLint |

---

## Project Structure

```text
rostera/
│
├── prisma/
│   ├── schema.prisma
│   └── seed.ts
│
├── public/
│   └── assets/
│
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   └── v1/
│   │   ├── roster/
│   │   ├── setup/
│   │   ├── sign-in/
│   │   ├── sign-up/
│   │   └── layout.tsx
│   │
│   ├── components/
│   │
│   └── lib/
│       ├── db.ts
│       ├── access.ts
│       └── scheduler.ts
│
├── prisma.config.ts
├── package.json
├── tsconfig.json
└── README.md
```

*The structure above represents the main application areas; individual modules may evolve during development.*

---

## Getting Started

Follow these steps to run Rostera locally.

### Prerequisites

Make sure you have installed:

- Node.js (compatible with your Next.js version)
- npm
- PostgreSQL
- A Clerk application for authentication

### 1. Clone the Repository

```bash
git clone <your-repository-url>
cd rostera
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Configure Environment Variables

Create a `.env` file in the project root and configure the required environment variables.

```env
DATABASE_URL="your_postgresql_connection_string"

NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY="your_clerk_publishable_key"

CLERK_SECRET_KEY="your_clerk_secret_key"
```

Use the credentials from your own PostgreSQL database and Clerk application.

### 4. Generate Prisma Client

```bash
npx prisma generate
```

### 5. Synchronize the Database Schema

For a fresh local development database:

```bash
npx prisma db push
```

**Note:** `db push` is intended for development schema synchronization. Use a proper migration workflow when preparing production deployments.

### 6. Start the Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

---

