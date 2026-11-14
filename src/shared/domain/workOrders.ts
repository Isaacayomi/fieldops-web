import type { TenantEntity } from "./common";
import type { BlockedState } from "./blocked";

export type WorkOrderPriority = "low" | "medium" | "high" | "urgent";

/**
 * Canonical eight sequential lifecycle stages.
 * Terminal cancellation and operational blocked states are handled orthogonally.
 */
export type LifecycleStatus =
  | "Draft"
  | "Assigned"
  | "Accepted"
  | "En route"
  | "On site"
  | "Work completed"
  | "Customer confirmed"
  | "Closed";

export type WorkOrderStatus = LifecycleStatus | "Cancelled";

export type SyncStatus = "synced" | "pending" | "syncing" | "failed";

export interface WorkOrder extends TenantEntity {
  reference: string; // e.g. "WO-1048"
  title: string;
  instructions: string;
  priority: WorkOrderPriority;
  status: WorkOrderStatus;
  customerId: string;
  siteId: string;
  assetId: string | null;
  assignedTechnicianId: string | null; // Nullable when in 'Draft' status
  checklistTemplateId: string | null;
  checklistVersion?: number;
  dueAt: string | null; // ISO 8601 UTC
  scheduledStartAt: string | null;
  scheduledEndAt: string | null;
  completedAt: string | null;
  closedAt: string | null;
  blockedState?: BlockedState;
  cancelledAt?: string;
  cancellationReason?: string;
}

export interface WorkOrderSnapshot {
  workOrder: WorkOrder;
  syncStatus: SyncStatus;
  fetchedAt: string;
}

/**
 * Valid lifecycle state transitions.
 * Blocked is an operational flag on active states. Cancelled is a terminal transition.
 */
export const VALID_LIFECYCLE_TRANSITIONS: Readonly<
  Record<LifecycleStatus, readonly LifecycleStatus[]>
> = {
  Draft: ["Assigned"],
  Assigned: ["Accepted", "Draft"],
  Accepted: ["En route", "Assigned"],
  "En route": ["On site"],
  "On site": ["Work completed"],
  "Work completed": ["Customer confirmed"],
  "Customer confirmed": ["Closed"],
  Closed: [],
};

export function canTransition(
  current: LifecycleStatus,
  next: LifecycleStatus,
): boolean {
  const allowed = VALID_LIFECYCLE_TRANSITIONS[current];
  return allowed ? allowed.includes(next) : false;
}
