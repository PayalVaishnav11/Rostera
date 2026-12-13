import { DesignationManagement } from "@/features/designations/components/DesignationManagement";
import { PodsOverview } from "./PodsOverview";
import { BrandProcessCatalog } from "./BrandProcessCatalog";
import {EmployeeManagement} from "./EmployeeManagement";

import type {
  SetupEmployee,
  SetupPod,
  SetupDesignation,
  SetupBrand,
  SetupProcess,
} from "@/features/setup/types/setup.types";

type WorkforceSectionProps = {
  employees: SetupEmployee[];
  pods: SetupPod[];
  designations: SetupDesignation[];
  brands: SetupBrand[];
  processes: SetupProcess[];
};

export function WorkforceSection({
  employees,
  pods,
  designations,
  brands,
  processes,
}: WorkforceSectionProps) {
  return (
    <div className="space-y-5">
      <PodsOverview
        pods={pods}
        employees={employees}
      />

      <EmployeeManagement
        employees={employees}
        pods={pods}
        designations={designations}
      />

      <DesignationManagement
        designations={designations}
      />

      <BrandProcessCatalog
        brands={brands}
        processes={processes}
      />
    </div>
  );
}
