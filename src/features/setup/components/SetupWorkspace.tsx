
import { SetupHeader } from "./layout/SetupHeader";
import { SetupMetrics } from "./layout/SetupMetrics";
import { SetupNavigation } from "./layout/SetupNavigation";

import { WorkforceSection } from "./workforce/WorkforceSection";
import { CoverageSection } from "@/features/coverage/components/CoverageSection";
import { AssignmentSection } from "@/features/assignments/components/AssignmentSection";
import { AvailabilitySection } from "./availability/AvailabilitySection";

import type { SetupProps } from "@/features/setup/types/setup.types";

export function SetupWorkspace(props: SetupProps) {
  const {
    tab,
    section,
    employees,
    pods,
    designations,
    brands,
    processes,
    brandProcesses,
    holidays,
    leaves,
    assignments,
  } = props;

  return (
    <main className="min-h-screen bg-[#f3efe7]">
      <div className="mx-auto max-w-7xl space-y-5 px-4 py-6 lg:ml-64 lg:px-7 lg:py-8">
        <SetupHeader />

        <SetupMetrics
          employeeCount={employees.length}
          podCount={pods.length}
          assignmentCount={assignments.length}
          brandProcessCount={brandProcesses.length}
        />

        <SetupNavigation
          tab={tab}
          section={section}
        />

        {tab === "workforce" && (
          <WorkforceSection
            employees={employees}
            pods={pods}
            designations={designations}
            brands={brands}
            processes={processes}
          />
        )}

        {tab === "coverage" && (!section || section === "rules") && (
          <CoverageSection
            brands={brands}
            processes={processes}
            brandProcesses={brandProcesses}
          />
        )}

        {tab === "coverage" && section === "assignments" && (
          <AssignmentSection
            employees={employees}
            pods={pods}
            brandProcesses={brandProcesses}
            assignments={assignments}
          />
        )}

        {tab === "availability" && (
          <AvailabilitySection
            section={section}
            employees={employees}
            holidays={holidays}
            leaves={leaves}
          />
        )}
      </div>
    </main>
  );
}
