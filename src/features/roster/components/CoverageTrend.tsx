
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
import { Activity, AlertTriangle, Users } from "lucide-react";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

import { Badge } from "@/components/ui/badge";

type DayPoint = {
  day: number;
  working: number;
  gaps: number;
};

type CoverageTrendProps = {
  data: DayPoint[];
};

export function CoverageTrend({ data }: CoverageTrendProps) {
  const hasGaps = data.some((point) => point.gaps > 0);

  const peakStaffing = data.length
    ? Math.max(...data.map((point) => point.working))
    : 0;

  const totalGapDays = data.filter((point) => point.gaps > 0).length;

  const interval = data.length > 25 ? 4 : data.length > 15 ? 2 : 0;

  if (!data.length) {
    return (
      <Card className="border-border/70 shadow-sm">
        <CardHeader className="space-y-1">
          <CardTitle className="flex items-center gap-2 text-base">
            <Activity className="size-4 text-muted-foreground" />
            Daily coverage trend
          </CardTitle>
          <CardDescription>
            Employee availability and daily coverage gaps.
          </CardDescription>
        </CardHeader>

        <CardContent>
          <div className="flex min-h-40 flex-col items-center justify-center rounded-lg border border-dashed border-border bg-muted/20 px-4 text-center">
            <div className="mb-3 flex size-10 items-center justify-center rounded-full bg-muted">
              <Activity className="size-5 text-muted-foreground" />
            </div>

            <p className="text-sm font-medium text-foreground">
              No coverage data available
            </p>

            <p className="mt-1 max-w-xs text-xs text-muted-foreground">
              Generate a roster to view daily staffing levels and coverage
              trends.
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="border-border/70 shadow-sm">
      <CardHeader className="flex flex-row items-start justify-between gap-3 space-y-0">
        <div className="space-y-1">
          <CardTitle className="flex items-center gap-2 text-base">
            <Activity className="size-4 text-muted-foreground" />
            Daily coverage trend
          </CardTitle>

          <CardDescription>
            Working employees and hard coverage gaps throughout the month.
          </CardDescription>
        </div>

        <Badge variant="outline" className="shrink-0 tabular-nums">
          {data.length} days
        </Badge>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Quick statistics */}
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-lg border border-border/60 bg-muted/20 p-3">
            <div className="flex items-center gap-2 text-muted-foreground">
              <Users className="size-3.5" />
              <span className="text-xs font-medium">Peak staffing</span>
            </div>

            <p className="mt-1.5 text-xl font-semibold tabular-nums text-foreground">
              {peakStaffing}
            </p>
          </div>

          <div className="rounded-lg border border-border/60 bg-muted/20 p-3">
            <div className="flex items-center gap-2 text-muted-foreground">
              <AlertTriangle className="size-3.5" />
              <span className="text-xs font-medium">Days with gaps</span>
            </div>

            <p className="mt-1.5 text-xl font-semibold tabular-nums text-foreground">
              {totalGapDays}
            </p>
          </div>
        </div>

        {/* Chart legend */}
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <div className="flex items-center gap-2">
            <span className="size-2.5 rounded-full bg-teal-700" />
            <span className="text-xs text-muted-foreground">
              Working employees
            </span>
          </div>

          {hasGaps && (
            <div className="flex items-center gap-2">
              <span className="h-0 w-4 border-t-2 border-dashed border-rose-600" />
              <span className="text-xs text-muted-foreground">
                Hard coverage gaps
              </span>
            </div>
          )}
        </div>

        {/* Chart */}
        <div
          className="h-48 w-full"
          role="img"
          aria-label="Daily trend showing working employees and hard coverage gaps"
        >
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart
              data={data}
              margin={{ top: 8, right: 8, bottom: 0, left: -18 }}
            >
              <CartesianGrid
                vertical={false}
                stroke="var(--border)"
                strokeDasharray="3 5"
              />

              <XAxis
                dataKey="day"
                tickLine={false}
                axisLine={false}
                interval={interval}
                tickMargin={10}
                tick={{
                  fill: "var(--muted-foreground)",
                  fontSize: 11,
                }}
                tickFormatter={(day: number) => `${day}`}
              />

              <YAxis
                yAxisId="staff"
                tickLine={false}
                axisLine={false}
                allowDecimals={false}
                width={34}
                tick={{
                  fill: "var(--muted-foreground)",
                  fontSize: 11,
                }}
              />

              {hasGaps && (
                <YAxis
                  yAxisId="gaps"
                  orientation="right"
                  hide
                  allowDecimals={false}
                  domain={[0, "auto"]}
                />
              )}

              <Tooltip
                cursor={{
                  stroke: "var(--border)",
                  strokeDasharray: "4 4",
                }}
                contentStyle={{
                  backgroundColor: "var(--popover)",
                  border: "1px solid var(--border)",
                  borderRadius: "10px",
                  color: "var(--popover-foreground)",
                  fontSize: "12px",
                  boxShadow: "0 4px 16px rgb(0 0 0 / 8%)",
                }}
                labelStyle={{
                  color: "var(--muted-foreground)",
                  fontWeight: 600,
                  marginBottom: 5,
                }}
                labelFormatter={(day) => `Day ${day}`}
                formatter={(value, name) => [
                  value ?? 0,
                  name === "working"
                    ? "Working employees"
                    : "Hard coverage gaps",
                ]}
              />

              <Line
                yAxisId="staff"
                type="monotone"
                dataKey="working"
                name="working"
                stroke="#0f766e"
                strokeWidth={2.5}
                dot={false}
                activeDot={{
                  r: 5,
                  fill: "#0f766e",
                  stroke: "var(--background)",
                  strokeWidth: 2,
                }}
              />

              {hasGaps && (
                <Line
                  yAxisId="gaps"
                  type="monotone"
                  dataKey="gaps"
                  name="gaps"
                  stroke="var(--destructive)"
                  strokeWidth={2}
                  strokeDasharray="5 4"
                  dot={false}
                  activeDot={{
                    r: 5,
                    fill: "var(--destructive)",
                    stroke: "var(--background)",
                    strokeWidth: 2,
                  }}
                />
              )}
            </ComposedChart>
          </ResponsiveContainer>
        </div>

        <p className="text-xs text-muted-foreground">
          Staffing represents employees marked as working. Coverage gaps
          indicate unresolved hard scheduling requirements.
        </p>
      </CardContent>
    </Card>
  );
}
