/*
  Warnings:

  - You are about to drop the `EmployeeBrandEligibility` table. If the table is not empty, all the data it contains will be lost.

*/
-- DropForeignKey
ALTER TABLE "EmployeeBrandEligibility" DROP CONSTRAINT "EmployeeBrandEligibility_brandProcessId_workspaceId_fkey";

-- DropForeignKey
ALTER TABLE "EmployeeBrandEligibility" DROP CONSTRAINT "EmployeeBrandEligibility_employeeId_workspaceId_fkey";

-- DropTable
DROP TABLE "EmployeeBrandEligibility";
