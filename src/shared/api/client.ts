import type {
  Session,
  Technician,
  Customer,
  Site,
  Asset,
  ChecklistTemplate,
  ChecklistResponse,
  WorkOrder,
  PhotoEvidence,
  CustomerSignatureRecord,
  AuditEvent,
  CreateWorkOrderDto,
  AssignWorkOrderDto,
  UpdateWorkOrderStatusDto,
  ReportBlockedDto,
  CancelWorkOrderDto,
  SubmitSignatureDto,
  EvidenceContext,
} from "../index";

export interface FieldOpsApiClientOptions {
  baseUrl?: string | undefined;
  organizationId?: string | undefined;
  actorId?: string | undefined;
  actorName?: string | undefined;
  actorRole?: string | undefined;
  fetchFn?: typeof fetch | undefined;
}

export class FieldOpsApiClient {
  private baseUrl: string;
  private organizationId?: string | undefined;
  private actorId?: string | undefined;
  private actorName?: string | undefined;
  private actorRole?: string | undefined;
  private fetch: typeof fetch;

  constructor(options: FieldOpsApiClientOptions = {}) {
    this.baseUrl = (
      options.baseUrl ??
      process.env.NEXT_PUBLIC_API_URL ??
      "https://fieldops-api-production-921ffc6f.up.railway.app"
    ).replace(/\/+$/, "");
    this.organizationId = options.organizationId;
    this.actorId = options.actorId;
    this.actorName = options.actorName;
    this.actorRole = options.actorRole;
    this.fetch = options.fetchFn ?? ((...args) => globalThis.fetch(...args));
  }

  public setActor(id: string, name: string, role: string): void {
    this.actorId = id;
    this.actorName = name;
    this.actorRole = role;
  }

  public setOrganization(orgId: string): void {
    this.organizationId = orgId;
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit = {},
  ): Promise<T> {
    const url = `${this.baseUrl}${endpoint.startsWith("/") ? "" : "/"}${endpoint}`;
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...((options.headers as Record<string, string>) || {}),
    };

    if (this.organizationId && !headers["x-organization-id"]) {
      headers["x-organization-id"] = this.organizationId;
    }
    if (this.actorId && !headers["x-actor-id"]) {
      headers["x-actor-id"] = this.actorId;
    }
    if (this.actorName && !headers["x-actor-name"]) {
      headers["x-actor-name"] = this.actorName;
    }
    if (this.actorRole && !headers["x-actor-role"]) {
      headers["x-actor-role"] = this.actorRole;
    }

    const response = await this.fetch(url, {
      ...options,
      headers,
    });

    if (!response.ok) {
      let errorMsg = `HTTP ${response.status} ${response.statusText}`;
      try {
        const body = await response.json();
        if (body.error) errorMsg = body.error;
      } catch {
        // ignore json parse error
      }
      throw new Error(errorMsg);
    }

    if (response.status === 204) {
      return null as T;
    }

    return response.json() as Promise<T>;
  }

  public async checkHealth(): Promise<{
    status: string;
    service: string;
    timestamp: string;
  }> {
    return this.request("/health");
  }

  public async resetStore(): Promise<{ status: string; message: string }> {
    return this.request("/api/dev/reset", { method: "POST" });
  }

  public async getSession(): Promise<Session> {
    return this.request("/api/v1/session");
  }

  public async listTechnicians(organizationId?: string): Promise<Technician[]> {
    const q = organizationId
      ? `?organizationId=${encodeURIComponent(organizationId)}`
      : "";
    return this.request(`/api/v1/technicians${q}`);
  }

  public async listCustomers(organizationId?: string): Promise<Customer[]> {
    const q = organizationId
      ? `?organizationId=${encodeURIComponent(organizationId)}`
      : "";
    return this.request(`/api/v1/facilities/customers${q}`);
  }

  public async listSites(params?: {
    organizationId?: string;
    customerId?: string;
  }): Promise<Site[]> {
    const searchParams = new URLSearchParams();
    if (params?.organizationId)
      searchParams.set("organizationId", params.organizationId);
    if (params?.customerId) searchParams.set("customerId", params.customerId);
    const q = searchParams.toString() ? `?${searchParams.toString()}` : "";
    return this.request(`/api/v1/facilities/sites${q}`);
  }

  public async listAssets(params?: {
    organizationId?: string;
    siteId?: string;
  }): Promise<Asset[]> {
    const searchParams = new URLSearchParams();
    if (params?.organizationId)
      searchParams.set("organizationId", params.organizationId);
    if (params?.siteId) searchParams.set("siteId", params.siteId);
    const q = searchParams.toString() ? `?${searchParams.toString()}` : "";
    return this.request(`/api/v1/facilities/assets${q}`);
  }

  public async listChecklistTemplates(
    organizationId?: string,
  ): Promise<ChecklistTemplate[]> {
    const q = organizationId
      ? `?organizationId=${encodeURIComponent(organizationId)}`
      : "";
    return this.request(`/api/v1/checklist-templates${q}`);
  }

  public async getChecklistTemplate(id: string): Promise<ChecklistTemplate> {
    return this.request(
      `/api/v1/checklist-templates/${encodeURIComponent(id)}`,
    );
  }

  public async listWorkOrders(params?: {
    organizationId?: string;
    assignedTechnicianId?: string;
    status?: string;
    priority?: string;
  }): Promise<WorkOrder[]> {
    const searchParams = new URLSearchParams();
    if (params?.organizationId)
      searchParams.set("organizationId", params.organizationId);
    if (params?.assignedTechnicianId)
      searchParams.set("assignedTechnicianId", params.assignedTechnicianId);
    if (params?.status) searchParams.set("status", params.status);
    if (params?.priority) searchParams.set("priority", params.priority);
    const q = searchParams.toString() ? `?${searchParams.toString()}` : "";
    return this.request(`/api/v1/work-orders${q}`);
  }

  public async getWorkOrder(id: string): Promise<WorkOrder> {
    return this.request(`/api/v1/work-orders/${encodeURIComponent(id)}`);
  }

  public async createWorkOrder(dto: CreateWorkOrderDto): Promise<WorkOrder> {
    return this.request("/api/v1/work-orders", {
      method: "POST",
      body: JSON.stringify(dto),
    });
  }

  public async assignWorkOrder(
    id: string,
    dto: AssignWorkOrderDto,
  ): Promise<WorkOrder> {
    return this.request(
      `/api/v1/work-orders/${encodeURIComponent(id)}/assign`,
      {
        method: "PATCH",
        body: JSON.stringify(dto),
      },
    );
  }

  public async updateWorkOrderStatus(
    id: string,
    dto: UpdateWorkOrderStatusDto,
  ): Promise<WorkOrder> {
    return this.request(
      `/api/v1/work-orders/${encodeURIComponent(id)}/status`,
      {
        method: "PATCH",
        body: JSON.stringify(dto),
      },
    );
  }

  public async reportBlocked(
    id: string,
    dto: ReportBlockedDto,
  ): Promise<WorkOrder> {
    return this.request(
      `/api/v1/work-orders/${encodeURIComponent(id)}/blocked`,
      {
        method: "POST",
        body: JSON.stringify(dto),
      },
    );
  }

  public async clearBlocked(id: string): Promise<WorkOrder> {
    return this.request(
      `/api/v1/work-orders/${encodeURIComponent(id)}/blocked`,
      {
        method: "DELETE",
      },
    );
  }

  public async cancelWorkOrder(
    id: string,
    dto: CancelWorkOrderDto,
  ): Promise<WorkOrder> {
    return this.request(
      `/api/v1/work-orders/${encodeURIComponent(id)}/cancel`,
      {
        method: "POST",
        body: JSON.stringify(dto),
      },
    );
  }

  public async getChecklistResponses(
    workOrderId: string,
  ): Promise<Record<string, ChecklistResponse>> {
    return this.request(
      `/api/v1/work-orders/${encodeURIComponent(workOrderId)}/checklist`,
    );
  }

  public async submitChecklistResponses(
    workOrderId: string,
    responses: Record<string, ChecklistResponse>,
  ): Promise<{ status: string; workOrderId: string }> {
    return this.request(
      `/api/v1/work-orders/${encodeURIComponent(workOrderId)}/checklist`,
      {
        method: "POST",
        body: JSON.stringify({ responses }),
      },
    );
  }

  public async getEvidence(workOrderId: string): Promise<PhotoEvidence[]> {
    return this.request(
      `/api/v1/work-orders/${encodeURIComponent(workOrderId)}/evidence`,
    );
  }

  public async addEvidence(
    workOrderId: string,
    evidence: {
      context: EvidenceContext;
      fileUri: string;
      caption?: string;
      type?: "photo" | "document";
      mimeType?: string;
      fileName?: string;
      fileSizeBytes?: number;
      fileData?: string;
    },
  ): Promise<PhotoEvidence> {
    return this.request(
      `/api/v1/work-orders/${encodeURIComponent(workOrderId)}/evidence`,
      {
        method: "POST",
        body: JSON.stringify(evidence),
      },
    );
  }

  public async getSignature(
    workOrderId: string,
  ): Promise<CustomerSignatureRecord | null> {
    return this.request(
      `/api/v1/work-orders/${encodeURIComponent(workOrderId)}/signature`,
    );
  }

  public async submitSignature(
    workOrderId: string,
    dto: SubmitSignatureDto,
  ): Promise<CustomerSignatureRecord> {
    return this.request(
      `/api/v1/work-orders/${encodeURIComponent(workOrderId)}/signature`,
      {
        method: "POST",
        body: JSON.stringify(dto),
      },
    );
  }

  public async getAuditEvents(workOrderId: string): Promise<AuditEvent[]> {
    return this.request(
      `/api/v1/work-orders/${encodeURIComponent(workOrderId)}/audit`,
    );
  }

  public async logSignIn(params: {
    userId: string;
    organizationId: string;
  }): Promise<{ success: boolean; event: AuditEvent }> {
    return this.request("/api/v1/auth/sign-in", {
      method: "POST",
      body: JSON.stringify(params),
    });
  }

  public async getOrganizationActivity(
    organizationId: string,
  ): Promise<AuditEvent[]> {
    return this.request(
      `/api/v1/organizations/${encodeURIComponent(organizationId)}/activity`,
    );
  }
}
