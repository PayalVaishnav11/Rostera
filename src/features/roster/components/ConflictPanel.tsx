
"use client";

import type { RosterConflict } from "@prisma/client";
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardCheck,
  Info,
  ShieldAlert,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

type ConflictPanelProps = {
  conflicts: RosterConflict[];
};

export function ConflictPanel({ conflicts }: ConflictPanelProps) {
  const hard = conflicts.filter((conflict) => conflict.severity === "HARD");
  const soft = conflicts.filter((conflict) => conflict.severity === "SOFT");

  const unresolvedHard = hard.filter(
    (conflict) => conflict.status !== "RESOLVED",
  );

  const resolvedHard = hard.length - unresolvedHard.length;

  if (conflicts.length === 0) {
    return (
      <Card className="border-border/70 shadow-sm">
        <CardContent className="flex flex-col items-center px-6 py-10 text-center">
          <div className="mb-4 flex size-12 items-center justify-center rounded-full bg-teal-50 text-teal-700">
            <CheckCircle2 className="size-6" />
          </div>

          <h3 className="font-semibold text-foreground">
            Coverage is complete
          </h3>

          <p className="mt-1 max-w-md text-sm text-muted-foreground">
            All required brand-process combinations have sufficient assigned
            availability. There are no scheduling conflicts for this period.
          </p>

          <Badge
            variant="secondary"
            className="mt-4 border border-teal-200 bg-teal-50 text-teal-800"
          >
            No conflicts
          </Badge>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-5">
      {/* Summary */}
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <SummaryCard
          label="Hard conflicts"
          value={hard.length}
          description="Coverage gaps detected"
          icon={ShieldAlert}
          tone="danger"
        />

        <SummaryCard
          label="Needs attention"
          value={unresolvedHard.length}
          description="Unresolved hard conflicts"
          icon={AlertTriangle}
          tone="warning"
        />

        <SummaryCard
          label="Resolved"
          value={resolvedHard}
          description="Previously addressed gaps"
          icon={ClipboardCheck}
          tone="success"
        />

        <SummaryCard
          label="Soft preferences"
          value={soft.length}
          description="Non-blocking scheduling notes"
          icon={Info}
          tone="neutral"
        />
      </div>

      {/* Conflict sections */}
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.35fr)_minmax(280px,0.65fr)]">
        {/* Hard conflicts */}
        <Card className="min-w-0 overflow-hidden border-border/70 shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between gap-3 space-y-0 border-b border-border/60 px-4 py-3">
            <div className="flex items-center gap-2.5">
              <div className="flex size-8 items-center justify-center rounded-lg bg-rose-50 text-rose-700">
                <AlertTriangle className="size-4" />
              </div>

              <div>
                <CardTitle className="text-sm font-semibold">
                  Hard conflicts
                </CardTitle>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Coverage requirements not met
                </p>
              </div>
            </div>

            <Badge variant="destructive">{hard.length}</Badge>
          </CardHeader>

          <CardContent className="p-0">
            {hard.length === 0 ? (
              <EmptySection message="No hard coverage gaps for this period." />
            ) : (
              <div className="max-h-[520px] divide-y divide-border/60 overflow-y-auto">
                {hard.map((conflict) => {
                  const isResolved = conflict.status === "RESOLVED";

                  return (
                    <article
                      key={conflict.id}
                      className="space-y-3 p-4 transition-colors hover:bg-muted/30"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0 space-y-1">
                          <p className="text-xs font-medium text-muted-foreground">
                            {conflict.date}
                          </p>

                          <h4 className="break-words text-sm font-semibold text-foreground">
                            {conflict.brandName}
                            <span className="mx-1.5 text-muted-foreground">
                              /
                            </span>
                            {conflict.processName}
                          </h4>
                        </div>

                        <div className="flex shrink-0 flex-col items-end gap-1.5">
                          <Badge
                            variant="outline"
                            className="font-semibold tabular-nums"
                          >
                            {conflict.availableStaff}/
                            {conflict.requiredStaff} staff
                          </Badge>

                          <Badge
                            variant={isResolved ? "secondary" : "destructive"}
                            className={
                              isResolved
                                ? "border-teal-200 bg-teal-50 text-teal-800"
                                : ""
                            }
                          >
                            {isResolved ? "Resolved" : "Open"}
                          </Badge>
                        </div>
                      </div>

                      <p className="text-sm leading-relaxed text-muted-foreground">
                        {conflict.message}
                      </p>

                      {conflict.resolutionNote && (
                        <div className="rounded-lg border border-teal-200/70 bg-teal-50/60 px-3 py-2.5">
                          <p className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-teal-800">
                            <CheckCircle2 className="size-3.5" />
                            Resolution note
                          </p>
                          <p className="text-xs leading-relaxed text-teal-900">
                            {conflict.resolutionNote}
                          </p>
                        </div>
                      )}

                      {conflict.backupSuggestion && (
                        <div className="rounded-lg border border-border/60 bg-muted/40 px-3 py-2.5">
                          <p className="mb-1 text-xs font-semibold text-foreground">
                            Suggested backups
                          </p>
                          <p className="text-xs leading-relaxed text-muted-foreground">
                            {conflict.backupSuggestion}
                          </p>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Soft conflicts */}
        <Card className="min-w-0 overflow-hidden border-border/70 shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between gap-3 space-y-0 border-b border-border/60 px-4 py-3">
            <div className="flex items-center gap-2.5">
              <div className="flex size-8 items-center justify-center rounded-lg bg-amber-50 text-amber-700">
                <Info className="size-4" />
              </div>

              <div>
                <CardTitle className="text-sm font-semibold">
                  Soft preferences
                </CardTitle>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Scheduling recommendations
                </p>
              </div>
            </div>

            <Badge
              variant="outline"
              className="border-amber-200 bg-amber-50 text-amber-800"
            >
              {soft.length}
            </Badge>
          </CardHeader>

          <CardContent className="p-0">
            {soft.length === 0 ? (
              <EmptySection message="No preference notes for this period." />
            ) : (
              <div className="max-h-[520px] divide-y divide-border/60 overflow-y-auto">
                {soft.slice(0, 60).map((conflict) => (
                  <article
                    key={conflict.id}
                    className="space-y-1.5 px-4 py-3 transition-colors hover:bg-muted/30"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-medium text-muted-foreground">
                        {conflict.date}
                      </p>

                      <Badge
                        variant="outline"
                        className="border-amber-200 text-amber-800"
                      >
                        Preference
                      </Badge>
                    </div>

                    <p className="text-sm leading-relaxed text-foreground">
                      {conflict.message}
                    </p>

                    <p className="text-xs text-muted-foreground">
                      {conflict.brandName} / {conflict.processName}
                    </p>
                  </article>
                ))}

                {soft.length > 60 && (
                  <p className="px-4 py-3 text-center text-xs text-muted-foreground">
                    Showing 60 of {soft.length} preference notes.
                  </p>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function SummaryCard({
  label,
  value,
  description,
  icon: Icon,
  tone,
}: {
  label: string;
  value: number;
  description: string;
  icon: React.ElementType;
  tone: "danger" | "warning" | "success" | "neutral";
}) {
  const iconStyles = {
    danger: "bg-rose-50 text-rose-700",
    warning: "bg-amber-50 text-amber-700",
    success: "bg-teal-50 text-teal-700",
    neutral: "bg-muted text-muted-foreground",
  };

  return (
    <Card className="border-border/70 shadow-sm">
      <CardContent className="flex items-start justify-between gap-3 p-4">
        <div className="min-w-0">
          <p className="text-xs font-medium text-muted-foreground">
            {label}
          </p>

          <p className="mt-2 text-2xl font-semibold tracking-tight text-foreground tabular-nums">
            {value}
          </p>

          <p className="mt-1 text-xs text-muted-foreground">
            {description}
          </p>
        </div>

        <div
          className={`flex size-9 shrink-0 items-center justify-center rounded-lg ${iconStyles[tone]}`}
        >
          <Icon className="size-4" />
        </div>
      </CardContent>
    </Card>
  );
}

function EmptySection({ message }: { message: string }) {
  return (
    <div className="flex min-h-36 flex-col items-center justify-center px-5 py-8 text-center">
      <CheckCircle2 className="mb-2 size-5 text-teal-600" />
      <p className="text-sm text-muted-foreground">{message}</p>
    </div>
  );
}
