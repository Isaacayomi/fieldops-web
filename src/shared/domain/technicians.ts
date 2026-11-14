import type { TenantEntity } from "./common";

export interface Technician extends TenantEntity {
  name: string;
  role: "technician";
  email?: string;
  phone?: string;
  trade?: string; // e.g. "HVAC/R", "Electrical", "Mechanical"
  skills?: readonly string[];
  isActive: boolean;
}

export type AvailabilityStatus =
  "available" | "on_job" | "en_route" | "off_duty";

export interface TechnicianAvailability {
  technicianId: string;
  status: AvailabilityStatus;
  activeWorkOrderId: string | null;
  assignedJobCountToday: number;
}
