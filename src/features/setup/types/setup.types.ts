
import type { AppRole, Weekday, WeeklyOffPolicy } from "@prisma/client";

export type SetupEmployee = {
  id: string;
  name: string;
  email: string;
  designationId: string;
  designation: {
    id: string;
    name: string;
  };
  podId: string | null;
  weeklyOffDays: Weekday[];
  weeklyOffPolicy: WeeklyOffPolicy;
  pod: {
    id: string;
    name: string;
  } | null;
  ledPods: {
    id: string;
    name: string;
  }[];
  membership: {
    role: AppRole;
  } | null;

  _count: {
    assignments: number;
  };
};

export type SetupPod = {
  id: string;
  name: string;
  leadId: string | null;
  lead: {
    name: string;
  } | null;
};

export type SetupDesignation = {
  id: string;
  name: string;
  isActive: boolean;
  _count: {
    employees: number;
  };
};

export type SetupBrand = {
  id: string;
  name: string;
  isActive: boolean;
  _count: {
    processes: number;
  };
};

export type SetupProcess = {
  id: string;
  name: string;
  code: string;
  isActive: boolean;
  _count: {
    brandProcesses: number;
  };
};


export type SetupBrandProcess = {
  id: string;
  calendarType: string;
  minStaff: number;
  brand: {
    id: string;
    name: string;
  };
  process: {
    id: string;
    name: string;
    code: string;
  };
};


export type SetupHoliday = {
  id: string;
  date: string;
  name: string;
};

export type SetupLeave = {
  id: string;
  date: string;
  kind: string;
  note: string | null;
  employee: {
    id: string;
    name: string;
  };
};

export type SetupAssignment = {
  id: string;
  employee: {
    name: string;
    podId: string | null;
  };
  brandProcess: {
    brand: {
      name: string;
    };
    process: {
      code: string;
    };
  };
};

export type SetupTab = "workforce" | "coverage" | "availability";

export type SetupSectionKey =
  | "rules"
  | "assignments"
  | "holidays"
  | "leave";

export type SetupData = {
  employees: SetupEmployee[];
  pods: SetupPod[];
  designations: SetupDesignation[];
  brands: SetupBrand[];
  processes: SetupProcess[];
  brandProcesses: SetupBrandProcess[];
  holidays: SetupHoliday[];
  leaves: SetupLeave[];
  assignments: SetupAssignment[];
};

export type SetupProps = SetupData & {
  tab: SetupTab;
  section?: SetupSectionKey;
};
