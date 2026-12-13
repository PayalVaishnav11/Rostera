/*
  Warnings:

  - You are about to drop the column `maxConsecutiveWorkDays` on the `Employee` table. All the data in the column will be lost.
  - You are about to drop the column `preferredWeeklyOff` on the `Employee` table. All the data in the column will be lost.
  - You are about to drop the column `weeklyOffsPerWeek` on the `Employee` table. All the data in the column will be lost.
  - A unique constraint covering the columns `[workspaceId,email]` on the table `Employee` will be added. If there are existing duplicate values, this will fail.
  - Added the required column `email` to the `Employee` table without a default value. This is not possible if the table is not empty.

*/
-- CreateEnum
CREATE TYPE "Weekday" AS ENUM ('SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY');

-- CreateEnum
CREATE TYPE "WeeklyOffPolicy" AS ENUM ('MANDATORY', 'PREFERRED');

-- AlterTable
ALTER TABLE "Employee" DROP COLUMN "maxConsecutiveWorkDays",
DROP COLUMN "preferredWeeklyOff",
DROP COLUMN "weeklyOffsPerWeek",
ADD COLUMN     "email" TEXT NOT NULL,
ADD COLUMN     "weeklyOffDays" "Weekday"[] DEFAULT ARRAY['SUNDAY']::"Weekday"[],
ADD COLUMN     "weeklyOffPolicy" "WeeklyOffPolicy" NOT NULL DEFAULT 'MANDATORY';

-- CreateIndex
CREATE UNIQUE INDEX "Employee_workspaceId_email_key" ON "Employee"("workspaceId", "email");
