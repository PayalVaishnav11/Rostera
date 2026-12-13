
import { NextResponse } from "next/server";
import { AppRole } from "@prisma/client";

import { prisma } from "@/lib/db/prisma";
import { requireAppRole } from "@/lib/auth/access";

export async function GET(request: Request) {
  const user = await requireAppRole(AppRole.ADMIN);

  const { searchParams } = new URL(request.url);

  const yearParam = searchParams.get("year");
  const monthParam = searchParams.get("month");

  const year = yearParam === null ? 2026 : Number(yearParam);
  const month = monthParam === null ? 12 : Number(monthParam);

  if (
    !Number.isInteger(year) ||
    year < 2000 ||
    year > 2100
  ) {
    return NextResponse.json(
      { error: "Year must be an integer between 2000 and 2100." },
      { status: 400 },
    );
  }

  if (
    !Number.isInteger(month) ||
    month < 1 ||
    month > 12
  ) {
    return NextResponse.json(
      { error: "Month must be an integer between 1 and 12." },
      { status: 400 },
    );
  }

  const roster = await prisma.roster.findFirst({
    where: {
      workspaceId: user.workspaceId,
      year,
      month,
    },
    include: {
      days: {
        where: {
          employee: {
            workspaceId: user.workspaceId,
          },
        },
        include: {
          employee: {
            include: {
              pod: true,
            },
          },
        },
        orderBy: [
          { date: "asc" },
          { employee: { name: "asc" } },
        ],
      },
    },
  });

  if (!roster) {
    return NextResponse.json(
      { error: "No roster exists for this month. Generate one first." },
      { status: 404 },
    );
  }

  const header = ["date", "employee", "pod", "status"];

  const lines = [
    header.map((column) => csv(column)).join(","),
    ...roster.days.map((day) =>
      [
        csv(day.date),
        csv(day.employee.name, true),
        csv(day.employee.pod?.name ?? "", true),
        csv(day.status, true),
      ].join(","),
    ),
  ];

  // BOM improves compatibility with Excel when opening UTF-8 CSV files.
  const csvContent = "\uFEFF" + lines.join("\r\n");

  return new NextResponse(csvContent, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="roster-${year}-${String(month).padStart(2, "0")}.csv"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

function csv(value: string, protectFormula = false): string {
  let safeValue = value;

  // Prevent spreadsheet formula injection in user-controlled text.
  if (protectFormula && /^[\s]*[=+\-@]/.test(safeValue)) {
    safeValue = `'${safeValue}`;
  }

  // Quote every field and escape embedded quotation marks.
  return `"${safeValue.replaceAll('"', '""')}"`;
}
