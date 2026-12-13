-- CreateEnum
CREATE TYPE "CalendarType" AS ENUM ('ALWAYS_ON', 'HOLIDAYS_OFF', 'SUNDAY_AND_HOLIDAYS_OFF');

-- CreateEnum
CREATE TYPE "AvailabilityKind" AS ENUM ('LEAVE', 'COMP_OFF', 'UNAVAILABLE');

-- CreateEnum
CREATE TYPE "RosterStatus" AS ENUM ('DRAFT', 'PUBLISHED');

-- CreateEnum
CREATE TYPE "DayStatus" AS ENUM ('WORKING', 'WEEKLY_OFF', 'LEAVE', 'COMP_OFF', 'HOLIDAY', 'UNAVAILABLE');

-- CreateEnum
CREATE TYPE "DaySource" AS ENUM ('GENERATED', 'MANUAL', 'AVAILABILITY');

-- CreateEnum
CREATE TYPE "AllocationSource" AS ENUM ('GENERATED', 'MANUAL', 'TEMPORARY_COVER');

-- CreateEnum
CREATE TYPE "ConflictSeverity" AS ENUM ('HARD', 'SOFT');

-- CreateEnum
CREATE TYPE "ConflictStatus" AS ENUM ('OPEN', 'RESOLVED', 'WAIVED');

-- CreateEnum
CREATE TYPE "AppRole" AS ENUM ('ADMIN', 'POD_LEAD', 'EMPLOYEE');

-- CreateEnum
CREATE TYPE "LeaveRequestStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "WorkspaceStatus" AS ENUM ('ACTIVE', 'SUSPENDED', 'DEACTIVATED');

-- CreateEnum
CREATE TYPE "InvitationStatus" AS ENUM ('PENDING', 'SENT', 'ACCEPTED', 'REVOKED', 'EXPIRED');

-- CreateTable
CREATE TABLE "Workspace" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "timezone" TEXT NOT NULL DEFAULT 'Asia/Kolkata',
    "status" "WorkspaceStatus" NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Workspace_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AppUser" (
    "id" TEXT NOT NULL,
    "clerkUserId" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "name" TEXT,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AppUser_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WorkspaceMembership" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "role" "AppRole" NOT NULL DEFAULT 'EMPLOYEE',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "employeeId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WorkspaceMembership_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Pod" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "leadId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Pod_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Employee" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "designationId" TEXT NOT NULL,
    "preferredWeeklyOff" INTEGER NOT NULL DEFAULT 0,
    "weeklyOffsPerWeek" INTEGER NOT NULL DEFAULT 1,
    "maxConsecutiveWorkDays" INTEGER NOT NULL DEFAULT 6,
    "maxDailyMinutes" INTEGER,
    "maxWeeklyMinutes" INTEGER,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "joinDate" TEXT,
    "exitDate" TEXT,
    "podId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Employee_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Designation" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Designation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Brand" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Brand_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Process" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Process_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BrandProcess" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "brandId" TEXT NOT NULL,
    "processId" TEXT NOT NULL,
    "calendarType" "CalendarType" NOT NULL DEFAULT 'SUNDAY_AND_HOLIDAYS_OFF',
    "minStaff" INTEGER NOT NULL DEFAULT 1,
    "criticality" INTEGER NOT NULL DEFAULT 3,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "BrandProcess_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CoverageRule" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "brandProcessId" TEXT NOT NULL,
    "weekday" INTEGER,
    "date" TEXT,
    "isOperating" BOOLEAN NOT NULL DEFAULT true,
    "minStaff" INTEGER NOT NULL,
    "reason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CoverageRule_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Assignment" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "brandProcessId" TEXT NOT NULL,
    "isPrimary" BOOLEAN NOT NULL DEFAULT true,
    "validFrom" TEXT,
    "validTo" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Assignment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "EmployeeBrandEligibility" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "brandProcessId" TEXT NOT NULL,
    "isTrained" BOOLEAN NOT NULL DEFAULT false,
    "isAuthorized" BOOLEAN NOT NULL DEFAULT false,
    "trainedAt" TIMESTAMP(3),
    "authorizedAt" TIMESTAMP(3),
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "EmployeeBrandEligibility_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PublicHoliday" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "source" TEXT NOT NULL DEFAULT 'manual',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PublicHoliday_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Availability" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "kind" "AvailabilityKind" NOT NULL,
    "note" TEXT,
    "leaveRequestId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Availability_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LeaveRequest" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "requesterId" TEXT NOT NULL,
    "reviewerId" TEXT,
    "startDate" TEXT NOT NULL,
    "endDate" TEXT NOT NULL,
    "kind" "AvailabilityKind" NOT NULL DEFAULT 'LEAVE',
    "status" "LeaveRequestStatus" NOT NULL DEFAULT 'PENDING',
    "reason" TEXT,
    "decisionNote" TEXT,
    "decidedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LeaveRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Roster" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "month" INTEGER NOT NULL,
    "status" "RosterStatus" NOT NULL DEFAULT 'DRAFT',
    "generatedAt" TIMESTAMP(3),
    "publishedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Roster_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RosterDay" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "rosterId" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "status" "DayStatus" NOT NULL,
    "source" "DaySource" NOT NULL DEFAULT 'GENERATED',
    "isLocked" BOOLEAN NOT NULL DEFAULT false,
    "isManualOverride" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "RosterDay_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RosterAllocation" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "rosterDayId" TEXT NOT NULL,
    "brandProcessId" TEXT NOT NULL,
    "source" "AllocationSource" NOT NULL DEFAULT 'GENERATED',
    "isTemporary" BOOLEAN NOT NULL DEFAULT false,
    "startTime" TEXT,
    "endTime" TEXT,
    "plannedMinutes" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "RosterAllocation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "RosterConflict" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "rosterId" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "brandProcessId" TEXT,
    "brandName" TEXT NOT NULL,
    "processName" TEXT NOT NULL,
    "severity" "ConflictSeverity" NOT NULL,
    "status" "ConflictStatus" NOT NULL DEFAULT 'OPEN',
    "message" TEXT NOT NULL,
    "requiredStaff" INTEGER NOT NULL DEFAULT 1,
    "availableStaff" INTEGER NOT NULL DEFAULT 0,
    "backupSuggestion" TEXT,
    "resolutionNote" TEXT,
    "resolvedAt" TIMESTAMP(3),

    CONSTRAINT "RosterConflict_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "membershipId" TEXT,
    "action" TEXT NOT NULL,
    "entityType" TEXT NOT NULL,
    "entityId" TEXT,
    "before" JSONB,
    "after" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WorkspaceInvitation" (
    "id" TEXT NOT NULL,
    "workspaceId" TEXT NOT NULL,
    "employeeId" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "role" "AppRole" NOT NULL,
    "status" "InvitationStatus" NOT NULL DEFAULT 'PENDING',
    "clerkInvitationId" TEXT,
    "invitedById" TEXT NOT NULL,
    "sentAt" TIMESTAMP(3),
    "acceptedAt" TIMESTAMP(3),
    "expiresAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WorkspaceInvitation_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Workspace_slug_key" ON "Workspace"("slug");

-- CreateIndex
CREATE INDEX "Workspace_status_idx" ON "Workspace"("status");

-- CreateIndex
CREATE UNIQUE INDEX "AppUser_clerkUserId_key" ON "AppUser"("clerkUserId");

-- CreateIndex
CREATE UNIQUE INDEX "AppUser_email_key" ON "AppUser"("email");

-- CreateIndex
CREATE INDEX "WorkspaceMembership_workspaceId_role_isActive_idx" ON "WorkspaceMembership"("workspaceId", "role", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "WorkspaceMembership_id_workspaceId_key" ON "WorkspaceMembership"("id", "workspaceId");

-- CreateIndex
CREATE UNIQUE INDEX "WorkspaceMembership_userId_workspaceId_key" ON "WorkspaceMembership"("userId", "workspaceId");

-- CreateIndex
CREATE UNIQUE INDEX "WorkspaceMembership_employeeId_workspaceId_key" ON "WorkspaceMembership"("employeeId", "workspaceId");

-- CreateIndex
CREATE INDEX "Pod_workspaceId_idx" ON "Pod"("workspaceId");

-- CreateIndex
CREATE INDEX "Pod_workspaceId_leadId_idx" ON "Pod"("workspaceId", "leadId");

-- CreateIndex
CREATE UNIQUE INDEX "Pod_workspaceId_name_key" ON "Pod"("workspaceId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "Pod_id_workspaceId_key" ON "Pod"("id", "workspaceId");

-- CreateIndex
CREATE INDEX "Employee_workspaceId_isActive_idx" ON "Employee"("workspaceId", "isActive");

-- CreateIndex
CREATE INDEX "Employee_podId_idx" ON "Employee"("podId");

-- CreateIndex
CREATE UNIQUE INDEX "Employee_id_workspaceId_key" ON "Employee"("id", "workspaceId");

-- CreateIndex
CREATE INDEX "Designation_workspaceId_isActive_idx" ON "Designation"("workspaceId", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "Designation_workspaceId_name_key" ON "Designation"("workspaceId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "Designation_id_workspaceId_key" ON "Designation"("id", "workspaceId");

-- CreateIndex
CREATE INDEX "Brand_workspaceId_isActive_idx" ON "Brand"("workspaceId", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "Brand_workspaceId_name_key" ON "Brand"("workspaceId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "Brand_id_workspaceId_key" ON "Brand"("id", "workspaceId");

-- CreateIndex
CREATE INDEX "Process_workspaceId_isActive_idx" ON "Process"("workspaceId", "isActive");

-- CreateIndex
CREATE UNIQUE INDEX "Process_workspaceId_code_key" ON "Process"("workspaceId", "code");

-- CreateIndex
CREATE UNIQUE INDEX "Process_workspaceId_name_key" ON "Process"("workspaceId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "Process_id_workspaceId_key" ON "Process"("id", "workspaceId");

-- CreateIndex
CREATE INDEX "BrandProcess_workspaceId_isActive_idx" ON "BrandProcess"("workspaceId", "isActive");

-- CreateIndex
CREATE INDEX "BrandProcess_brandId_isActive_idx" ON "BrandProcess"("brandId", "isActive");

-- CreateIndex
CREATE INDEX "BrandProcess_processId_idx" ON "BrandProcess"("processId");

-- CreateIndex
CREATE UNIQUE INDEX "BrandProcess_brandId_processId_key" ON "BrandProcess"("brandId", "processId");

-- CreateIndex
CREATE UNIQUE INDEX "BrandProcess_id_workspaceId_key" ON "BrandProcess"("id", "workspaceId");

-- CreateIndex
CREATE INDEX "CoverageRule_brandProcessId_date_idx" ON "CoverageRule"("brandProcessId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "CoverageRule_brandProcessId_weekday_key" ON "CoverageRule"("brandProcessId", "weekday");

-- CreateIndex
CREATE UNIQUE INDEX "CoverageRule_brandProcessId_date_key" ON "CoverageRule"("brandProcessId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "CoverageRule_id_workspaceId_key" ON "CoverageRule"("id", "workspaceId");

-- CreateIndex
CREATE INDEX "Assignment_employeeId_validFrom_validTo_idx" ON "Assignment"("employeeId", "validFrom", "validTo");

-- CreateIndex
CREATE INDEX "Assignment_brandProcessId_validFrom_validTo_idx" ON "Assignment"("brandProcessId", "validFrom", "validTo");

-- CreateIndex
CREATE UNIQUE INDEX "Assignment_id_workspaceId_key" ON "Assignment"("id", "workspaceId");

-- CreateIndex
CREATE INDEX "EmployeeBrandEligibility_brandProcessId_isTrained_isAuthori_idx" ON "EmployeeBrandEligibility"("brandProcessId", "isTrained", "isAuthorized");

-- CreateIndex
CREATE UNIQUE INDEX "EmployeeBrandEligibility_id_workspaceId_key" ON "EmployeeBrandEligibility"("id", "workspaceId");

-- CreateIndex
CREATE UNIQUE INDEX "EmployeeBrandEligibility_employeeId_brandProcessId_key" ON "EmployeeBrandEligibility"("employeeId", "brandProcessId");

-- CreateIndex
CREATE INDEX "PublicHoliday_workspaceId_date_idx" ON "PublicHoliday"("workspaceId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "PublicHoliday_workspaceId_date_key" ON "PublicHoliday"("workspaceId", "date");

-- CreateIndex
CREATE INDEX "Availability_date_idx" ON "Availability"("date");

-- CreateIndex
CREATE INDEX "Availability_employeeId_date_idx" ON "Availability"("employeeId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "Availability_id_workspaceId_key" ON "Availability"("id", "workspaceId");

-- CreateIndex
CREATE UNIQUE INDEX "Availability_employeeId_date_key" ON "Availability"("employeeId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "Availability_id_workspaceId_employeeId_key" ON "Availability"("id", "workspaceId", "employeeId");

-- CreateIndex
CREATE INDEX "LeaveRequest_employeeId_startDate_endDate_idx" ON "LeaveRequest"("employeeId", "startDate", "endDate");

-- CreateIndex
CREATE INDEX "LeaveRequest_status_startDate_idx" ON "LeaveRequest"("status", "startDate");

-- CreateIndex
CREATE UNIQUE INDEX "LeaveRequest_id_workspaceId_key" ON "LeaveRequest"("id", "workspaceId");

-- CreateIndex
CREATE UNIQUE INDEX "LeaveRequest_id_workspaceId_employeeId_key" ON "LeaveRequest"("id", "workspaceId", "employeeId");

-- CreateIndex
CREATE INDEX "Roster_workspaceId_status_idx" ON "Roster"("workspaceId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "Roster_workspaceId_year_month_key" ON "Roster"("workspaceId", "year", "month");

-- CreateIndex
CREATE UNIQUE INDEX "Roster_id_workspaceId_key" ON "Roster"("id", "workspaceId");

-- CreateIndex
CREATE INDEX "RosterDay_rosterId_date_idx" ON "RosterDay"("rosterId", "date");

-- CreateIndex
CREATE INDEX "RosterDay_rosterId_employeeId_idx" ON "RosterDay"("rosterId", "employeeId");

-- CreateIndex
CREATE INDEX "RosterDay_workspaceId_date_idx" ON "RosterDay"("workspaceId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "RosterDay_id_workspaceId_key" ON "RosterDay"("id", "workspaceId");

-- CreateIndex
CREATE UNIQUE INDEX "RosterDay_rosterId_employeeId_date_key" ON "RosterDay"("rosterId", "employeeId", "date");

-- CreateIndex
CREATE INDEX "RosterAllocation_workspaceId_idx" ON "RosterAllocation"("workspaceId");

-- CreateIndex
CREATE INDEX "RosterAllocation_brandProcessId_idx" ON "RosterAllocation"("brandProcessId");

-- CreateIndex
CREATE UNIQUE INDEX "RosterAllocation_rosterDayId_brandProcessId_key" ON "RosterAllocation"("rosterDayId", "brandProcessId");

-- CreateIndex
CREATE INDEX "RosterConflict_rosterId_severity_status_idx" ON "RosterConflict"("rosterId", "severity", "status");

-- CreateIndex
CREATE INDEX "RosterConflict_brandProcessId_date_idx" ON "RosterConflict"("brandProcessId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "RosterConflict_id_workspaceId_key" ON "RosterConflict"("id", "workspaceId");

-- CreateIndex
CREATE INDEX "AuditLog_workspaceId_createdAt_idx" ON "AuditLog"("workspaceId", "createdAt");

-- CreateIndex
CREATE INDEX "AuditLog_entityType_entityId_idx" ON "AuditLog"("entityType", "entityId");

-- CreateIndex
CREATE UNIQUE INDEX "WorkspaceInvitation_clerkInvitationId_key" ON "WorkspaceInvitation"("clerkInvitationId");

-- CreateIndex
CREATE INDEX "WorkspaceInvitation_workspaceId_status_idx" ON "WorkspaceInvitation"("workspaceId", "status");

-- CreateIndex
CREATE INDEX "WorkspaceInvitation_workspaceId_email_idx" ON "WorkspaceInvitation"("workspaceId", "email");

-- CreateIndex
CREATE INDEX "WorkspaceInvitation_employeeId_workspaceId_idx" ON "WorkspaceInvitation"("employeeId", "workspaceId");

-- CreateIndex
CREATE UNIQUE INDEX "WorkspaceInvitation_id_workspaceId_key" ON "WorkspaceInvitation"("id", "workspaceId");

-- AddForeignKey
ALTER TABLE "WorkspaceMembership" ADD CONSTRAINT "WorkspaceMembership_userId_fkey" FOREIGN KEY ("userId") REFERENCES "AppUser"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WorkspaceMembership" ADD CONSTRAINT "WorkspaceMembership_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WorkspaceMembership" ADD CONSTRAINT "WorkspaceMembership_employeeId_workspaceId_fkey" FOREIGN KEY ("employeeId", "workspaceId") REFERENCES "Employee"("id", "workspaceId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Pod" ADD CONSTRAINT "Pod_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Pod" ADD CONSTRAINT "Pod_leadId_workspaceId_fkey" FOREIGN KEY ("leadId", "workspaceId") REFERENCES "Employee"("id", "workspaceId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Employee" ADD CONSTRAINT "Employee_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Employee" ADD CONSTRAINT "Employee_designationId_workspaceId_fkey" FOREIGN KEY ("designationId", "workspaceId") REFERENCES "Designation"("id", "workspaceId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Employee" ADD CONSTRAINT "Employee_podId_workspaceId_fkey" FOREIGN KEY ("podId", "workspaceId") REFERENCES "Pod"("id", "workspaceId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Designation" ADD CONSTRAINT "Designation_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Brand" ADD CONSTRAINT "Brand_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Process" ADD CONSTRAINT "Process_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BrandProcess" ADD CONSTRAINT "BrandProcess_brandId_workspaceId_fkey" FOREIGN KEY ("brandId", "workspaceId") REFERENCES "Brand"("id", "workspaceId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BrandProcess" ADD CONSTRAINT "BrandProcess_processId_workspaceId_fkey" FOREIGN KEY ("processId", "workspaceId") REFERENCES "Process"("id", "workspaceId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CoverageRule" ADD CONSTRAINT "CoverageRule_brandProcessId_workspaceId_fkey" FOREIGN KEY ("brandProcessId", "workspaceId") REFERENCES "BrandProcess"("id", "workspaceId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Assignment" ADD CONSTRAINT "Assignment_employeeId_workspaceId_fkey" FOREIGN KEY ("employeeId", "workspaceId") REFERENCES "Employee"("id", "workspaceId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Assignment" ADD CONSTRAINT "Assignment_brandProcessId_workspaceId_fkey" FOREIGN KEY ("brandProcessId", "workspaceId") REFERENCES "BrandProcess"("id", "workspaceId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmployeeBrandEligibility" ADD CONSTRAINT "EmployeeBrandEligibility_employeeId_workspaceId_fkey" FOREIGN KEY ("employeeId", "workspaceId") REFERENCES "Employee"("id", "workspaceId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "EmployeeBrandEligibility" ADD CONSTRAINT "EmployeeBrandEligibility_brandProcessId_workspaceId_fkey" FOREIGN KEY ("brandProcessId", "workspaceId") REFERENCES "BrandProcess"("id", "workspaceId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PublicHoliday" ADD CONSTRAINT "PublicHoliday_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Availability" ADD CONSTRAINT "Availability_employeeId_workspaceId_fkey" FOREIGN KEY ("employeeId", "workspaceId") REFERENCES "Employee"("id", "workspaceId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Availability" ADD CONSTRAINT "Availability_leaveRequestId_workspaceId_employeeId_fkey" FOREIGN KEY ("leaveRequestId", "workspaceId", "employeeId") REFERENCES "LeaveRequest"("id", "workspaceId", "employeeId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeaveRequest" ADD CONSTRAINT "LeaveRequest_employeeId_workspaceId_fkey" FOREIGN KEY ("employeeId", "workspaceId") REFERENCES "Employee"("id", "workspaceId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeaveRequest" ADD CONSTRAINT "LeaveRequest_requesterId_workspaceId_fkey" FOREIGN KEY ("requesterId", "workspaceId") REFERENCES "WorkspaceMembership"("id", "workspaceId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LeaveRequest" ADD CONSTRAINT "LeaveRequest_reviewerId_workspaceId_fkey" FOREIGN KEY ("reviewerId", "workspaceId") REFERENCES "WorkspaceMembership"("id", "workspaceId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Roster" ADD CONSTRAINT "Roster_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RosterDay" ADD CONSTRAINT "RosterDay_rosterId_workspaceId_fkey" FOREIGN KEY ("rosterId", "workspaceId") REFERENCES "Roster"("id", "workspaceId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RosterDay" ADD CONSTRAINT "RosterDay_employeeId_workspaceId_fkey" FOREIGN KEY ("employeeId", "workspaceId") REFERENCES "Employee"("id", "workspaceId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RosterAllocation" ADD CONSTRAINT "RosterAllocation_rosterDayId_workspaceId_fkey" FOREIGN KEY ("rosterDayId", "workspaceId") REFERENCES "RosterDay"("id", "workspaceId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RosterAllocation" ADD CONSTRAINT "RosterAllocation_brandProcessId_workspaceId_fkey" FOREIGN KEY ("brandProcessId", "workspaceId") REFERENCES "BrandProcess"("id", "workspaceId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RosterConflict" ADD CONSTRAINT "RosterConflict_rosterId_workspaceId_fkey" FOREIGN KEY ("rosterId", "workspaceId") REFERENCES "Roster"("id", "workspaceId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "RosterConflict" ADD CONSTRAINT "RosterConflict_brandProcessId_workspaceId_fkey" FOREIGN KEY ("brandProcessId", "workspaceId") REFERENCES "BrandProcess"("id", "workspaceId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_membershipId_workspaceId_fkey" FOREIGN KEY ("membershipId", "workspaceId") REFERENCES "WorkspaceMembership"("id", "workspaceId") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WorkspaceInvitation" ADD CONSTRAINT "WorkspaceInvitation_workspaceId_fkey" FOREIGN KEY ("workspaceId") REFERENCES "Workspace"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WorkspaceInvitation" ADD CONSTRAINT "WorkspaceInvitation_employeeId_workspaceId_fkey" FOREIGN KEY ("employeeId", "workspaceId") REFERENCES "Employee"("id", "workspaceId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WorkspaceInvitation" ADD CONSTRAINT "WorkspaceInvitation_invitedById_workspaceId_fkey" FOREIGN KEY ("invitedById", "workspaceId") REFERENCES "WorkspaceMembership"("id", "workspaceId") ON DELETE RESTRICT ON UPDATE CASCADE;
