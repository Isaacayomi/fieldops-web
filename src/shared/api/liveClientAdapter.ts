import type {
  Asset,
  AuditAction,
  AuditEvent,
  ChecklistResponse,
  ChecklistTemplate,
  CreateWorkOrderDto,
  Customer,
  CustomerSignatureRecord,
  EvidenceContext,
  LifecycleStatus,
  PhotoEvidence,
  Session,
  Site,
  Technician,
  WorkOrder,
  WorkOrderPriority,
  WorkOrderStatus,
} from "../index";
import type {
  AssignWorkOrderDto,
  CancelWorkOrderDto,
  ReportBlockedDto,
  SubmitSignatureDto,
  UpdateWorkOrderStatusDto,
} from "./contracts";
import {
  BackendApiClient,
  type BackendAsset,
  type BackendAuditEvent,
  type BackendCustomer,
  type BackendSite,
  type BackendWorkOrder,
  type BackendWorkOrderPriority,
  type BackendWorkOrderStatus,
} from "./backendClient";
import type { FieldOpsApiClient } from "./client";

const STATUS_TO_UI: Record<BackendWorkOrderStatus, WorkOrderStatus> = {
  DRAFT: "Draft",
  ASSIGNED: "Assigned",
  ACCEPTED: "Accepted",
  EN_ROUTE: "En route",
  ON_SITE: "On site",
  WORK_COMPLETED: "Work completed",
  CUSTOMER_CONFIRMED: "Customer confirmed",
  CLOSED: "Closed",
  CANCELLED: "Cancelled",
};

const UI_TO_STATUS: Record<WorkOrderStatus, BackendWorkOrderStatus> = {
  Draft: "DRAFT",
  Assigned: "ASSIGNED",
  Accepted: "ACCEPTED",
  "En route": "EN_ROUTE",
  "On site": "ON_SITE",
  "Work completed": "WORK_COMPLETED",
  "Customer confirmed": "CUSTOMER_CONFIRMED",
  Closed: "CLOSED",
  Cancelled: "CANCELLED",
};

const PRIORITY_TO_UI: Record<BackendWorkOrderPriority, WorkOrderPriority> = {
  LOW: "low",
  MEDIUM: "medium",
  HIGH: "high",
  CRITICAL: "urgent",
};

const UI_TO_PRIORITY: Record<WorkOrderPriority, BackendWorkOrderPriority> = {
  low: "LOW",
  medium: "MEDIUM",
  high: "HIGH",
  urgent: "CRITICAL",
};

const EVENT_TO_ACTION: Record<string, AuditAction> = {
  WORK_ORDER_CREATED: "work_order_created",
  WORK_ORDER_ASSIGNED: "work_order_assigned",
  STATUS_CHANGED: "status_changed",
  CHECKLIST_SUBMITTED: "checklist_submitted",
  EVIDENCE_UPLOADED: "evidence_added",
  SIGNATURE_RECORDED: "signature_captured",
};

const mapCustomer = (c: BackendCustomer): Customer => ({
  id: c.id,
  organizationId: c.organizationId,
  name: c.name,
  accountReference: c.id.slice(0, 8).toUpperCase(),
  primaryContactName: c.name,
  primaryContactEmail: c.contactEmail ?? "",
  primaryContactPhone: c.contactPhone ?? "",
  createdAt: c.createdAt,
  updatedAt: c.updatedAt,
});

const mapSite = (s: BackendSite): Site => ({
  id: s.id,
  organizationId: s.organizationId,
  customerId: s.customerId,
  name: s.name,
  address: [s.addressLine1, s.addressLine2, s.city, s.stateOrProvince, s.postalCode]
    .filter(Boolean)
    .join(", "),
  operationalNotes: s.accessNotes ?? undefined,
  createdAt: s.createdAt,
  updatedAt: s.updatedAt,
});

const mapAsset = (a: BackendAsset): Asset => ({
  id: a.id,
  organizationId: a.organizationId,
  siteId: a.siteId,
  name: a.name,
  referenceTag: a.assetTag ?? a.id.slice(0, 8).toUpperCase(),
  manufacturer: "",
  modelNumber: a.modelNumber ?? "",
  serialNumber: a.serialNumber ?? "",
  createdAt: a.createdAt,
  updatedAt: a.updatedAt,
});

const mapWorkOrder = (
  w: BackendWorkOrder,
  siteCustomerMap: Map<string, string>,
): WorkOrder => {
  const activeAssignment = w.assignments?.find(
    (a) => a.status === "PENDING" || a.status === "ACCEPTED",
  );
  return {
    id: w.id,
    organizationId: w.organizationId,
    reference: w.referenceNumber,
    title: w.title,
    instructions: w.instructions ?? "",
    priority: PRIORITY_TO_UI[w.priority],
    status: STATUS_TO_UI[w.status],
    customerId: siteCustomerMap.get(w.siteId) ?? "",
    siteId: w.siteId,
    assetId: w.assetId,
    assignedTechnicianId: activeAssignment?.technicianId ?? null,
    checklistTemplateId: null,
    dueAt: w.dueDate,
    scheduledStartAt: null,
    scheduledEndAt: null,
    completedAt: null,
    closedAt: null,
    createdAt: w.createdAt,
    updatedAt: w.updatedAt,
  };
};

const mapAuditEvent = (e: BackendAuditEvent): AuditEvent => ({
  id: e.id,
  organizationId: e.organizationId,
  workOrderId: e.workOrderId ?? null,
  action: EVENT_TO_ACTION[e.eventType] ?? "status_changed",
  actor: {
    id: e.actorId ?? "system",
    name: e.actorId ?? "System",
    role: "dispatcher",
  },
  timestamp: e.createdAt,
  summary: e.eventType.replace(/_/g, " ").toLowerCase(),
  metadata: e.metadata,
  createdAt: e.createdAt,
  updatedAt: e.createdAt,
});

/**
 * Adapts `BackendApiClient` (`fieldops-api`) to the `FieldOpsApiClient`
 * interface consumed by `DispatcherDashboard` and `DashboardShell`.
 */
export function createLiveClientAdapter(
  backend: BackendApiClient,
): FieldOpsApiClient {
  let activeOrgId: string | null = null;
  const siteCustomerCache = new Map<string, string>();

  const adapter = {
    setActor() {
      // Identity comes from JWT Bearer token
    },
    setOrganization(orgId: string) {
      activeOrgId = orgId;
      backend.setOrganizationId(orgId);
    },
    async checkHealth() {
      const res = await backend.checkHealth();
      return {
        status: res.status,
        service: "fieldops-api",
        timestamp: res.timestamp,
      };
    },
    async resetStore() {
      return { status: "ok", message: "Connected to live fieldops-api" };
    },
    async getSession(): Promise<Session> {
      const me = await backend.getMe();
      const memberships = me.memberships.map((m) => ({
        organizationId: m.organizationId,
        organizationName: m.organizationName,
        timezone: "UTC",
        role: m.role.toLowerCase() as Session["memberships"][number]["role"],
      }));
      return {
        user: {
          id: me.user.id,
          name: `${me.user.firstName} ${me.user.lastName}`.trim(),
          email: me.user.email,
        },
        memberships,
        activeOrganizationId:
          activeOrgId ?? memberships[0]?.organizationId ?? null,
      };
    },
    async listTechnicians(organizationId?: string): Promise<Technician[]> {
      if (organizationId) backend.setOrganizationId(organizationId);
      const { members } = await backend.listMembers();
      return members
        .filter((m) => m.status === "ACTIVE" && m.role === "TECHNICIAN")
        .map((m) => ({
          id: m.userId,
          organizationId: activeOrgId ?? "",
          name: `${m.user.firstName} ${m.user.lastName}`.trim(),
          role: "technician" as const,
          email: m.user.email,
          isActive: true,
          createdAt: m.createdAt,
          updatedAt: m.createdAt,
        }));
    },
    async listCustomers(organizationId?: string): Promise<Customer[]> {
      if (organizationId) backend.setOrganizationId(organizationId);
      const { items } = await backend.listCustomers(1, 100);
      return items.map(mapCustomer);
    },
    async listSites(params?: {
      organizationId?: string;
      customerId?: string;
    }): Promise<Site[]> {
      if (params?.organizationId) {
        backend.setOrganizationId(params.organizationId);
      }
      const { items } = await backend.listSites({
        customerId: params?.customerId,
        page: 1,
        limit: 100,
      });
      for (const s of items) {
        siteCustomerCache.set(s.id, s.customerId);
      }
      return items.map(mapSite);
    },
    async listAssets(params?: {
      organizationId?: string;
      siteId?: string;
    }): Promise<Asset[]> {
      if (params?.organizationId) {
        backend.setOrganizationId(params.organizationId);
      }
      const { items } = await backend.listAssets({
        siteId: params?.siteId,
        page: 1,
        limit: 100,
      });
      return items.map(mapAsset);
    },
    async listChecklistTemplates(): Promise<ChecklistTemplate[]> {
      return [];
    },
    async getChecklistTemplate(): Promise<ChecklistTemplate> {
      throw new Error("Checklist templates are managed per work order");
    },
    async listWorkOrders(params?: {
      organizationId?: string;
      status?: string;
      priority?: string;
    }): Promise<WorkOrder[]> {
      if (params?.organizationId) {
        backend.setOrganizationId(params.organizationId);
      }
      const { items } = await backend.listWorkOrders({
        status: params?.status
          ? UI_TO_STATUS[params.status as WorkOrderStatus]
          : undefined,
        priority: params?.priority
          ? UI_TO_PRIORITY[params.priority as WorkOrderPriority]
          : undefined,
        page: 1,
        limit: 100,
      });
      return items.map((w) => mapWorkOrder(w, siteCustomerCache));
    },
    async getWorkOrder(id: string): Promise<WorkOrder> {
      const { workOrder } = await backend.getWorkOrder(id);
      return mapWorkOrder(workOrder, siteCustomerCache);
    },
    async createWorkOrder(dto: CreateWorkOrderDto): Promise<WorkOrder> {
      const { workOrder } = await backend.createWorkOrder(
        {
          siteId: dto.siteId,
          assetId: dto.assetId ?? undefined,
          title: dto.title,
          instructions: dto.instructions || undefined,
          priority: UI_TO_PRIORITY[dto.priority],
          dueDate: dto.dueAt ?? undefined,
        },
        typeof crypto !== "undefined" ? crypto.randomUUID() : undefined,
      );
      if (dto.assignedTechnicianId) {
        const assigned = await backend.assignWorkOrder(
          workOrder.id,
          dto.assignedTechnicianId,
        );
        return mapWorkOrder(assigned.workOrder, siteCustomerCache);
      }
      return mapWorkOrder(workOrder, siteCustomerCache);
    },
    async assignWorkOrder(
      id: string,
      dto: AssignWorkOrderDto,
    ): Promise<WorkOrder> {
      if (!dto.technicianId) {
        return adapter.getWorkOrder(id);
      }
      const { workOrder } = await backend.assignWorkOrder(id, dto.technicianId);
      return mapWorkOrder(workOrder, siteCustomerCache);
    },
    async updateWorkOrderStatus(
      id: string,
      dto: UpdateWorkOrderStatusDto,
    ): Promise<WorkOrder> {
      const { workOrder } = await backend.transitionWorkOrder(
        id,
        UI_TO_STATUS[dto.status as LifecycleStatus],
        dto.notes,
        typeof crypto !== "undefined" ? crypto.randomUUID() : undefined,
      );
      return mapWorkOrder(workOrder, siteCustomerCache);
    },
    async reportBlocked(
      id: string,
      dto: ReportBlockedDto,
    ): Promise<WorkOrder> {
      const { workOrder } = await backend.reportBlocked(id, {
        category: dto.category,
        notes: dto.notes,
      });
      return mapWorkOrder(workOrder, siteCustomerCache);
    },
    async clearBlocked(id: string): Promise<WorkOrder> {
      await backend.clearBlocked(id);
      return adapter.getWorkOrder(id);
    },
    async cancelWorkOrder(
      id: string,
      dto: CancelWorkOrderDto,
    ): Promise<WorkOrder> {
      const { workOrder } = await backend.transitionWorkOrder(
        id,
        "CANCELLED",
        dto.cancellationReason,
      );
      return mapWorkOrder(workOrder, siteCustomerCache);
    },
    async getChecklistResponses(
      workOrderId: string,
    ): Promise<Record<string, ChecklistResponse>> {
      const { workOrder } = await backend.getWorkOrder(workOrderId);
      const map: Record<string, ChecklistResponse> = {};
      for (const item of workOrder.checklistResponses ?? []) {
        if (item.responseType === "YES_NO") {
          map[item.itemKey] = {
            itemId: item.itemKey,
            type: "yesNo",
            value: item.boolValue,
          };
        } else if (item.responseType === "NUMBER") {
          map[item.itemKey] = {
            itemId: item.itemKey,
            type: "numeric",
            value: item.numValue,
          };
        } else {
          map[item.itemKey] = {
            itemId: item.itemKey,
            type: "text",
            value: item.textValue ?? "",
          };
        }
      }
      return map;
    },
    async submitChecklistResponses(
      workOrderId: string,
      responses: Record<string, ChecklistResponse>,
    ) {
      for (const [key, res] of Object.entries(responses)) {
        await backend.submitChecklist(workOrderId, {
          itemKey: key,
          itemPrompt: key,
          responseType:
            res.type === "yesNo"
              ? "YES_NO"
              : res.type === "numeric"
                ? "NUMBER"
                : "TEXT",
          boolValue:
            res.type === "yesNo" ? (res.value ?? undefined) : undefined,
          numValue:
            res.type === "numeric" ? (res.value ?? undefined) : undefined,
          textValue: res.type === "text" ? res.value : undefined,
        });
      }
      return { status: "ok", workOrderId };
    },
    async getEvidence(workOrderId: string): Promise<PhotoEvidence[]> {
      const { workOrder } = await backend.getWorkOrder(workOrderId);
      return (workOrder.evidence ?? []).map((e) => ({
        id: e.id,
        organizationId: workOrder.organizationId,
        workOrderId: e.workOrderId,
        context: e.stage === "BEFORE" ? "Before" : "After",
        fileUri: e.storageUrl,
        caption: e.caption ?? undefined,
        capturedAt: e.capturedAt,
        createdAt: e.capturedAt,
        updatedAt: e.capturedAt,
      }));
    },
    async addEvidence(
      workOrderId: string,
      evidence: {
        context: EvidenceContext;
        fileUri: string;
        caption?: string;
      },
    ): Promise<PhotoEvidence> {
      const { evidence: saved } = await backend.recordEvidence(workOrderId, {
        stage: evidence.context === "Before" ? "BEFORE" : "AFTER",
        storageUrl: evidence.fileUri,
        caption: evidence.caption,
      });
      return {
        id: saved.id,
        organizationId: activeOrgId ?? "",
        workOrderId: saved.workOrderId,
        context: saved.stage === "BEFORE" ? "Before" : "After",
        fileUri: saved.storageUrl,
        caption: saved.caption ?? undefined,
        capturedAt: saved.capturedAt,
        createdAt: saved.capturedAt,
        updatedAt: saved.capturedAt,
      };
    },
    async getSignature(
      workOrderId: string,
    ): Promise<CustomerSignatureRecord | null> {
      const { workOrder } = await backend.getWorkOrder(workOrderId);
      if (!workOrder.signature) return null;
      return {
        id: workOrder.signature.id,
        organizationId: workOrder.organizationId,
        workOrderId: workOrder.signature.workOrderId,
        signerName: workOrder.signature.signerName,
        signerRoleOrTitle: workOrder.signature.signerTitle ?? "",
        signatureVectorSvg: workOrder.signature.signatureImageUrl,
        capturedAt: workOrder.signature.signedAt,
        createdAt: workOrder.signature.signedAt,
        updatedAt: workOrder.signature.signedAt,
      };
    },
    async submitSignature(
      workOrderId: string,
      dto: SubmitSignatureDto,
    ): Promise<CustomerSignatureRecord> {
      const { signature } = await backend.recordSignature(workOrderId, {
        signerName: dto.signerName,
        signerTitle: dto.signerRoleOrTitle,
        signatureImageUrl: dto.signatureVectorSvg,
      });
      return {
        id: signature.id,
        organizationId: activeOrgId ?? "",
        workOrderId: signature.workOrderId,
        signerName: signature.signerName,
        signerRoleOrTitle: signature.signerTitle ?? "",
        signatureVectorSvg: signature.signatureImageUrl,
        capturedAt: signature.signedAt,
        createdAt: signature.signedAt,
        updatedAt: signature.signedAt,
      };
    },
    async getAuditEvents(workOrderId: string): Promise<AuditEvent[]> {
      const { events } = await backend.listAuditEvents(workOrderId);
      return events.map(mapAuditEvent);
    },
    async logSignIn() {
      return {
        success: true,
        event: {
          id: "auth-login",
          organizationId: activeOrgId ?? "",
          workOrderId: null,
          action: "user_signed_in" as const,
          actor: { id: "", name: "", role: "owner" as const },
          timestamp: new Date().toISOString(),
          summary: "User signed in",
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      };
    },
    async getOrganizationActivity(
      organizationId?: string,
      params?: { page?: number; limit?: number; action?: string },
    ): Promise<AuditEvent[]> {
      if (organizationId) backend.setOrganizationId(organizationId);
      const { items } = await backend.getOrganizationActivity(params);
      return items.map(mapAuditEvent);
    },
  };

  return adapter as unknown as FieldOpsApiClient;
}
