
import { SetupSection } from "@/features/setup/components/shared/SetupSection";
import { EmptyState } from "@/features/setup/components/shared/EmptyState";

import { CoverageRuleForm } from "./CoverageRuleForm";
import { CoverageRulesTable } from "./CoverageRulesTable";

import type { SetupProps } from "@/features/setup/types/setup.types";

type CoverageSectionProps = Pick<
  SetupProps,
  "brands" | "processes" | "brandProcesses"
>;

export function CoverageSection({
  brands,
  processes,
  brandProcesses,
}: CoverageSectionProps) {
  const activeBrands = brands.filter((brand) => brand.isActive);
  const activeProcesses = processes.filter((process) => process.isActive);

  return (
    <SetupSection
      title="Brand-process rules"
      eyebrow="Coverage policy"
      description="Define the services each brand requires, their operating calendars, and minimum staffing levels."
      id="rules"
    >
      {activeBrands.length === 0 || activeProcesses.length === 0 ? (
        <EmptyState
          title="Complete your service setup first"
          description="Add at least one active brand and one active process in Workforce before creating coverage rules."
        />
      ) : (
        <div className="space-y-5">
          <CoverageRuleForm
            brands={activeBrands}
            processes={activeProcesses}
          />

          <CoverageRulesTable brandProcesses={brandProcesses} />
        </div>
      )}
    </SetupSection>
  );
}
