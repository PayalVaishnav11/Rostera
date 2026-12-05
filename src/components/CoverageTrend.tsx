"use client";

import {
    CartesianGrid,
    ComposedChart,
    Line,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis,
} from "recharts";

type DayPoint = {
    day: number;
    working: number;
    gaps: number;
};

export function CoverageTrend({ data }: { data: DayPoint[] }) {
    if (!data.length) {
        return <div className="grid h-36 place-items-center text-sm text-stone-500">Generate a roster to see daily staffing.</div>;
    }

    const hasGaps = data.some((point) => point.gaps > 0);
    const interval = data.length > 20 ? 4 : data.length > 12 ? 2 : 0;

    return (
        <div className="h-40 w-full" role="img" aria-label="Daily working employees and hard coverage gaps">
            <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={data} margin={{ top: 8, right: 12, bottom: 0, left: -18 }}>
                    <CartesianGrid vertical={false} stroke="#e7e5e4" strokeDasharray="3 5" />
                    <XAxis
                        dataKey="day"
                        tickLine={false}
                        axisLine={false}
                        interval={interval}
                        tick={{ fill: "#78716c", fontSize: 10 }}
                        tickFormatter={(day: number) => `${day}`}
                    />
                    <YAxis
                        yAxisId="staff"
                        tickLine={false}
                        axisLine={false}
                        allowDecimals={false}
                        width={34}
                        tick={{ fill: "#78716c", fontSize: 10 }}
                    />
                    <YAxis yAxisId="gaps" orientation="right" hide allowDecimals={false} />
                    <Tooltip
                        cursor={{ fill: "#f5f5f4", opacity: 0.8 }}
                        contentStyle={{ border: "1px solid #e7e5e4", borderRadius: 10, fontSize: 12, boxShadow: "0 8px 24px rgb(28 25 23 / 8%)" }}
                        labelFormatter={(day) => `Day ${day}`}
                        formatter={(value, name) => [value, name === "working" ? "Working employees" : "Hard coverage gaps"]}
                    />
                    <Line
                        yAxisId="staff"
                        type="monotone"
                        dataKey="working"
                        name="working"
                        stroke="#0f766e"
                        strokeWidth={2.5}
                        dot={false}
                        activeDot={{ r: 4, fill: "#0f766e", stroke: "white", strokeWidth: 2 }}
                    />
                    {hasGaps && (
                        <Line
                            yAxisId="gaps"
                            type="monotone"
                            dataKey="gaps"
                            name="gaps"
                            stroke="#e11d48"
                            strokeWidth={2}
                            strokeDasharray="4 3"
                            dot={false}
                            activeDot={{ r: 4, fill: "#e11d48", stroke: "white", strokeWidth: 2 }}
                        />
                    )}
                </ComposedChart>
            </ResponsiveContainer>
        </div>
    );
}
