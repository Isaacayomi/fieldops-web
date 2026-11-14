import type { TenantEntity } from "./common";
import type { UserRole } from "./auth";

export type AuditAction =
  | "work_order_created"
  | "work_order_assigned"
  | "status_changed"
  | "blocked_flag_set"
  | "blocked_flag_cleared"
  | "checklist_submitted"
  | "evidence_added"
  | "signature_captured"
  | "work_order_closed"
  | "work_order_cancelled"
  | "user_signed_in";

export interface AuditActor {
  id: string;
  name: string;
  role: UserRole;
}

export interface AuditEvent extends TenantEntity {
  workOrderId?: string | null;
  action: AuditAction;
  actor: AuditActor;
  timestamp: string; // ISO 8601 UTC
  summary: string;
  metadata?: Record<string, unknown>;
}
