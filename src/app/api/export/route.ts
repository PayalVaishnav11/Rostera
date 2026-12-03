import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { AppRole } from "@prisma/client";
import { requireAppRole } from "@/lib/access";

export async function GET(request: Request) {
  await requireAppRole(AppRole.ADMIN);
  const { searchParams } = new URL(request.url);
  const year = Number(searchParams.get("year") || 2026);
  const month = Number(searchParams.get("month") || 12);

  const roster = await prisma.roster.findUnique({
    where: { year_month: { year, month } },
    include: {
      days: {
        include: { employee: { include: { pod: true } } },
        orderBy: [{ date: "asc" }, { employee: { name: "asc" } }],
      },
    },
  });

  if (!roster) {
    return NextResponse.json(
      { error: "No roster for this month. Generate one first." },
      { status: 404 },
    );
  }

  const header = ["date", "employee", "pod", "status"];
  const lines = [
    header.join(","),
    ...roster.days.map((d) =>
      [
        d.date,
        csv(d.employee.name),
        csv(d.employee.pod?.name ?? ""),
        d.status,
      ].join(","),
    ),
  ];

  return new NextResponse(lines.join("\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="roster-${year}-${String(month).padStart(2, "0")}.csv"`,
    },
  });
}

function csv(value: string): string {
  if (value.includes(",") || value.includes('"')) {
    return `"${value.replaceAll('"', '""')}"`;
  }
  return value;
}
