import { prisma } from "@/lib/db";

export async function syncIndiaHolidayCalendar(year: number) {
    if (!Number.isInteger(year) || year < 2000 || year > 2100) {
        throw new Error("Year must be an integer from 2000 to 2100.");
    }

    const response = await fetch(
        "https://calendar.google.com/calendar/ical/en.indian%23holiday%40group.v.calendar.google.com/public/basic.ics",
        { headers: { Accept: "text/calendar" }, cache: "no-store" },
    );
    if (!response.ok) throw new Error(`Could not synchronize holidays (${response.status}).`);

    const calendar = await response.text();
    if (!calendar.includes("BEGIN:VCALENDAR") || !calendar.includes("BEGIN:VEVENT")) {
        throw new Error("The holiday calendar did not contain valid events.");
    }

    const holidays = parseIndiaHolidayEvents(calendar, year);
    await prisma.$transaction(holidays.map((holiday) => prisma.publicHoliday.upsert({
        where: { date: holiday.date },
        create: holiday,
        update: { name: holiday.name },
    })));

    return { year, count: holidays.length, holidays };
}

function parseIndiaHolidayEvents(calendar: string, year: number) {
    const holidays: Array<{ date: string; name: string }> = [];
    const events = calendar.split("BEGIN:VEVENT").slice(1);

    for (const event of events) {
        const lines = event.replace(/\r\n[ \t]/g, "").split(/\r?\n/);
        let start = "";
        let name = "";

        for (const line of lines) {
            if (line.startsWith("DTSTART")) {
                const [, value] = line.split(":");
                start = value?.trim() || "";
            }
            if (line.startsWith("SUMMARY")) {
                name = line
                    .split(":")
                    .slice(1)
                    .join(":")
                    .replace(/\\,/g, ",")
                    .replace(/\\;/g, ";")
                    .replace(/\\n/g, " ")
                    .trim();
            }
        }

        if (!/^\d{8}$/.test(start) || start.slice(0, 4) !== String(year) || !name) continue;
        holidays.push({
            date: `${start.slice(0, 4)}-${start.slice(4, 6)}-${start.slice(6, 8)}`,
            name,
        });
    }

    return Array.from(new Map(holidays.map((holiday) => [holiday.date, holiday])).values());
}
