import type { WorkOrderPriority, LifecycleStatus } from "../domain/workOrders";
import type { BlockedCategory } from "../domain/blocked";
import type { ChecklistResponse } from "../domain/checklists";
import type { EvidenceContext } from "../domain/evidence";

export interface CreateWorkOrderDto {
  reference?: string;
  title: string;
  instructions: string;
  priority: WorkOrderPriority;
  customerId: string;
  siteId: string;
  assetId?: string | null;
  assignedTechnicianId?: string | null;
  checklistTemplateId?: string | null;
  dueAt?: string | null;
  scheduledStartAt?: string | null;
  scheduledEndAt?: string | null;
}

export interface AssignWorkOrderDto {
  technicianId: string | null; // null unassigns the job back to Draft
}

export interface UpdateWorkOrderStatusDto {
  status: LifecycleStatus;
  notes?: string;
  location?: { latitude: number; longitude: number };
}

export interface ReportBlockedDto {
  category: BlockedCategory;
  notes: string;
}

export interface SubmitChecklistDto {
  responses: Record<string, ChecklistResponse>;
}

export interface AddEvidenceDto {
  context: EvidenceContext;
  fileUri: string;
  caption?: string;
}

export interface SubmitSignatureDto {
  signerName: string;
  signerRoleOrTitle: string;
  signatureVectorSvg: string;
}

export interface CancelWorkOrderDto {
  cancellationReason: string;
}

export interface ApiErrorResponse {
  statusCode: number;
  error: string;
  message: string;
  timestamp: string;
}
