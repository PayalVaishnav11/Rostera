
import { UsersRound, BriefcaseBusiness } from "lucide-react";

import { Badge } from "@/components/ui/badge";

import { EmptyState } from "@/features/setup/components/shared/EmptyState";
import { SetupSection } from "@/features/setup/components/shared/SetupSection";

import { CreatePodDialog } from "@/features/pods/components/CreatePodDialog";
import { PodMembersDialog } from "@/features/pods/components/PodMembersDialog";

import type {
  SetupEmployee,
  SetupPod,
} from "@/features/setup/types/setup.types";

type PodsOverviewProps = {
  pods: SetupPod[];
  employees: SetupEmployee[];
};

export function PodsOverview({
  pods,
  employees,
}: PodsOverviewProps) {
  return (
    <SetupSection
      title="Pods"
      eyebrow="Team structure"
      description="Organize employees into teams and assign Pod Leads."
      id="pods"
      headerAction={<CreatePodDialog />}
    >
      {pods.length > 0 ? (
        <div className="overflow-hidden rounded-xl border border-stone-200">
          {/* Table header */}
          <div className="hidden grid-cols-[minmax(180px,1.5fr)_minmax(120px,0.8fr)_minmax(150px,1fr)] gap-4 bg-stone-50 px-4 py-3 sm:grid">
            <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">
              Pod name
            </p>

            <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">
              Members
            </p>

            <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">
              Pod Lead
            </p>
          </div>

          {/* Pod rows */}
          <div className="divide-y divide-stone-100">
            {pods.map((pod) => {
              const members = employees.filter(
                (employee) => employee.podId === pod.id,
              );

              return (
                <div
                  key={pod.id}
                  className="grid gap-3 px-4 py-4 transition-colors hover:bg-stone-50/70 sm:grid-cols-[minmax(180px,1.5fr)_minmax(120px,0.8fr)_minmax(150px,1fr)] sm:items-center sm:gap-4"
                >
                  {/* Pod name */}
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-teal-800">
                      <UsersRound className="size-4" />
                    </div>

                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-stone-900">
                        {pod.name}
                      </p>

                      <p className="text-xs text-muted-foreground sm:hidden">
                        Team Pod
                      </p>
                    </div>
                  </div>

                  {/* Member count */}
                  <div className="flex items-center justify-between sm:block">
                    <span className="text-xs font-medium text-muted-foreground sm:hidden">
                      Members
                    </span>

                    <PodMembersDialog
                      podName={pod.name}
                      members={members}
                      leadId={pod.leadId}
                      leadName={pod.lead?.name ?? null}
                    />
                  </div>

                  {/* Pod Lead */}
                  <div className="flex items-center justify-between sm:block">
                    <span className="text-xs font-medium text-muted-foreground sm:hidden">
                      Pod Lead
                    </span>

                    {pod.lead?.name ? (
                      <div className="flex min-w-0 items-center gap-2">
                        <div className="flex size-7 shrink-0 items-center justify-center rounded-full bg-stone-100 text-xs font-semibold text-stone-700">
                          {pod.lead.name
                            .trim()
                            .split(/\s+/)
                            .slice(0, 2)
                            .map((part) => part[0]?.toUpperCase())
                            .join("")}
                        </div>

                        <span className="truncate text-sm text-stone-700">
                          {pod.lead.name}
                        </span>
                      </div>
                    ) : (
                      <Badge variant="outline" className="font-normal text-muted-foreground">
                        Unassigned
                      </Badge>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Footer */}
          <div className="flex items-center justify-between border-t border-stone-100 bg-stone-50/70 px-4 py-3">
            <p className="text-xs text-muted-foreground">
              {pods.length} {pods.length === 1 ? "Pod" : "Pods"} configured
            </p>

            <p className="text-xs text-muted-foreground">
              {employees.filter((employee) => employee.podId).length} employees assigned
            </p>
          </div>
        </div>
      ) : (
        <EmptyState
          title="No pods configured"
          description="Create your first Pod to organize employees into teams."
        />
      )}
    </SetupSection>
  );
}
