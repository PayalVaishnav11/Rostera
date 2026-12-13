
import {
  CalendarDays,
  Link2,
  UsersRound,
} from "lucide-react";

import {
  Card,
  CardContent,
} from "@/components/ui/card";

type SetupMetricsProps = {
  employeeCount: number;
  podCount: number;
  assignmentCount: number;
  brandProcessCount: number;
};

export function SetupMetrics({
  employeeCount,
  podCount,
  assignmentCount,
  brandProcessCount,
}: SetupMetricsProps) {
  return (
    <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
      <Metric
        icon={<UsersRound className="size-4" />}
        label="Employees"
        value={employeeCount}
        tone="teal"
      />

      <Metric
        icon={<UsersRound className="size-4" />}
        label="Pods"
        value={podCount}
        tone="blue"
      />

      <Metric
        icon={<Link2 className="size-4" />}
        label="Assignments"
        value={assignmentCount}
        tone="violet"
      />

      <Metric
        icon={<CalendarDays className="size-4" />}
        label="Brand-process rules"
        value={brandProcessCount}
        tone="amber"
      />
    </div>
  );
}

function Metric({
  icon,
  label,
  value,
  tone,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
  tone: "teal" | "blue" | "violet" | "amber";
}) {
  const tones = {
    teal: "bg-teal-50 text-teal-800",
    blue: "bg-sky-50 text-sky-800",
    violet: "bg-violet-50 text-violet-800",
    amber: "bg-amber-50 text-amber-900",
  };

  return (
    <Card className="rounded-xl border-stone-200 shadow-sm">
      <CardContent className="flex items-center gap-3 p-4">
        <span
          className={`grid size-10 shrink-0 place-items-center rounded-lg ${tones[tone]}`}
        >
          {icon}
        </span>

        <div className="min-w-0">
          <p className="text-xs font-medium text-muted-foreground">
            {label}
          </p>

          <p className="mt-0.5 text-xl font-semibold tabular-nums text-stone-900">
            {value}
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
