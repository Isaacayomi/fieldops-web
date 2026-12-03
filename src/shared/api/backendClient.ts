export type BackendMembershipRole =
  | "OWNER"
  | "MANAGER"
  | "DISPATCHER"
  | "TECHNICIAN";

export type BackendWorkOrderPriority = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";

export type BackendWorkOrderStatus =
  | "DRAFT"
  | "ASSIGNED"
  | "ACCEPTED"
  | "EN_ROUTE"
  | "ON_SITE"
  | "WORK_COMPLETED"
  | "CUSTOMER_CONFIRMED"
  | "CLOSED"
  | "CANCELLED";

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

export interface BackendUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
}

export interface BackendMembershipSummary {
  organizationId: string;
  organizationName: string;
  organizationSlug: string;
  role: BackendMembershipRole;
}

export interface AuthRegisterRequest {
  email: string;
  password: string;
  firstName: string;
  lastName: string;
  organizationName: string;
}

export interface AuthLoginRequest {
  email: string;
  password: string;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface BackendCustomer {
  id: string;
  organizationId: string;
  name: string;
  contactEmail: string | null;
  contactPhone: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface BackendSite {
  id: string;
  organizationId: string;
  customerId: string;
  name: string;
  addressLine1: string;
  addressLine2: string | null;
  city: string;
  stateOrProvince: string;
  postalCode: string;
  accessNotes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface BackendAsset {
  id: string;
  organizationId: string;
  siteId: string;
  name: string;
  assetTag: string | null;
  modelNumber: string | null;
  serialNumber: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface BackendAssignment {
  id: string;
  workOrderId: string;
  technicianId: string;
  assignedById: string;
  assignedAt: string;
  status: "PENDING" | "ACCEPTED" | "DECLINED" | "REASSIGNED";
}

export interface BackendChecklistResponse {
  id: string;
  workOrderId: string;
  itemKey: string;
  itemPrompt: string;
  responseType: "YES_NO" | "TEXT" | "NUMBER";
  boolValue: boolean | null;
  textValue: string | null;
  numValue: number | null;
  submittedAt: string;
}

export interface BackendEvidence {
  id: string;
  workOrderId: string;
  stage: "BEFORE" | "AFTER";
  storageUrl: string;
  caption: string | null;
  capturedAt: string;
}

export interface BackendSignature {
  id: string;
  workOrderId: string;
  signerName: string;
  signerTitle: string | null;
  signatureImageUrl: string;
  signedAt: string;
}

export interface BackendWorkOrder {
  id: string;
  organizationId: string;
  referenceNumber: string;
  title: string;
  instructions: string | null;
  priority: BackendWorkOrderPriority;
  status: BackendWorkOrderStatus;
  dueDate: string | null;
  siteId: string;
  assetId: string | null;
  createdById: string;
  createdAt: string;
  updatedAt: string;
  assignments?: BackendAssignment[];
  checklistResponses?: BackendChecklistResponse[];
  evidence?: BackendEvidence[];
  signature?: BackendSignature | null;
}

export interface BackendAuditEvent {
  id: string;
  organizationId: string;
  workOrderId: string | null;
  actorId: string | null;
  eventType: string;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export class ApiClientError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: unknown;

  constructor(
    message: string,
    statusCode: number,
    code = "API_ERROR",
    details?: unknown,
  ) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}

const ACCESS_TOKEN_KEY = "fieldops_access_token";
const REFRESH_TOKEN_KEY = "fieldops_refresh_token";

export interface BackendApiClientOptions {
  baseUrl?: string;
  fetchFn?: typeof fetch;
}

export class BackendApiClient {
  private readonly baseUrl: string;
  private readonly fetchFn: typeof fetch;
  private accessToken: string | null = null;
  private refreshToken: string | null = null;
  private organizationId: string | null = null;
  private refreshInFlight: Promise<boolean> | null = null;

  constructor(options: BackendApiClientOptions = {}) {
    this.baseUrl = (
      options.baseUrl ??
      process.env.NEXT_PUBLIC_API_URL ??
      "https://fieldops-api-production-921ffc6f.up.railway.app"
    ).replace(/\/+$/, "");
    this.fetchFn = options.fetchFn ?? ((...args) => globalThis.fetch(...args));

    if (typeof window !== "undefined") {
      this.accessToken = window.localStorage.getItem(ACCESS_TOKEN_KEY);
      this.refreshToken = window.localStorage.getItem(REFRESH_TOKEN_KEY);
    }
  }

  public setTokens(tokens: AuthTokens): void {
    this.accessToken = tokens.accessToken;
    this.refreshToken = tokens.refreshToken;
    if (typeof window !== "undefined") {
      window.localStorage.setItem(ACCESS_TOKEN_KEY, tokens.accessToken);
      window.localStorage.setItem(REFRESH_TOKEN_KEY, tokens.refreshToken);
    }
  }

  public clearTokens(): void {
    this.accessToken = null;
    this.refreshToken = null;
    if (typeof window !== "undefined") {
      window.localStorage.removeItem(ACCESS_TOKEN_KEY);
      window.localStorage.removeItem(REFRESH_TOKEN_KEY);
    }
  }

  public hasAccessToken(): boolean {
    return Boolean(this.accessToken);
  }

  public setOrganizationId(orgId: string | null): void {
    this.organizationId = orgId;
  }

  private async tryRefreshTokens(): Promise<boolean> {
    if (!this.refreshToken) return false;
    if (this.refreshInFlight) return this.refreshInFlight;

    this.refreshInFlight = (async () => {
      try {
        const res = await this.fetchFn(`${this.baseUrl}/auth/refresh`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
          },
          body: JSON.stringify({ refreshToken: this.refreshToken }),
        });
        if (!res.ok) {
          this.clearTokens();
          return false;
        }
        const data = (await res.json()) as { tokens: AuthTokens };
        this.setTokens(data.tokens);
        return true;
      } catch {
        return false;
      } finally {
        this.refreshInFlight = null;
      }
    })();

    return this.refreshInFlight;
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit & { skipAuth?: boolean; retryOn401?: boolean } = {},
  ): Promise<T> {
    const { skipAuth = false, retryOn401 = true, ...init } = options;
    const url = `${this.baseUrl}${endpoint.startsWith("/") ? "" : "/"}${endpoint}`;

    const headers: Record<string, string> = {
      "Content-Type": "application/json",
      Accept: "application/json",
      ...((init.headers as Record<string, string>) || {}),
    };

    if (!skipAuth && this.accessToken) {
      headers["Authorization"] = `Bearer ${this.accessToken}`;
    }

    if (this.organizationId && !headers["X-Organization-Id"]) {
      headers["X-Organization-Id"] = this.organizationId;
    }

    const response = await this.fetchFn(url, { ...init, headers });

    if (response.status === 401 && !skipAuth && retryOn401) {
      const refreshed = await this.tryRefreshTokens();
      if (refreshed) {
        return this.request<T>(endpoint, {
          ...options,
          retryOn401: false,
        });
      }
    }

    if (!response.ok) {
      let message = `HTTP ${response.status} ${response.statusText}`;
      let code = "API_ERROR";
      let details: unknown;
      try {
        const body = await response.json();
        if (body?.error) {
          message = body.error.message ?? message;
          code = body.error.code ?? code;
          details = body.error.details;
        }
      } catch {
        // Ignore JSON parse errors on non-JSON error responses
      }
      throw new ApiClientError(message, response.status, code, details);
    }

    if (response.status === 204) {
      return undefined as T;
    }

    return response.json() as Promise<T>;
  }

  // --- System ---

  public async checkHealth() {
    return this.request<{ status: string; timestamp: string }>("/health", {
      skipAuth: true,
    });
  }

  public async checkDatabaseHealth() {
    return this.request<{
      status: string;
      database: string;
      timestamp: string;
    }>("/health/db", { skipAuth: true });
  }

  // --- Auth ---

  public async register(input: AuthRegisterRequest): Promise<{
    user: BackendUser;
    organization: { id: string; name: string; slug: string };
    role: BackendMembershipRole;
    tokens: AuthTokens;
  }> {
    const data = await this.request<{
      user: BackendUser;
      organization: { id: string; name: string; slug: string };
      role: BackendMembershipRole;
      tokens: AuthTokens;
    }>("/auth/register", {
      method: "POST",
      body: JSON.stringify(input),
      skipAuth: true,
    });
    this.setTokens(data.tokens);
    this.setOrganizationId(data.organization.id);
    return data;
  }

  public async login(input: AuthLoginRequest): Promise<{
    user: BackendUser;
    memberships: BackendMembershipSummary[];
    tokens: AuthTokens;
  }> {
    const data = await this.request<{
      user: BackendUser;
      memberships: BackendMembershipSummary[];
      tokens: AuthTokens;
    }>("/auth/login", {
      method: "POST",
      body: JSON.stringify(input),
      skipAuth: true,
    });
    this.setTokens(data.tokens);
    if (data.memberships[0]) {
      this.setOrganizationId(data.memberships[0].organizationId);
    }
    return data;
  }

  public async logout(): Promise<void> {
    if (this.refreshToken) {
      try {
        await this.request<void>("/auth/logout", {
          method: "POST",
          body: JSON.stringify({ refreshToken: this.refreshToken }),
          skipAuth: true,
        });
      } catch {
        // Best-effort server revocation; always clear local tokens
      }
    }
    this.clearTokens();
    this.setOrganizationId(null);
  }

  public async getMe(): Promise<{
    user: BackendUser;
    memberships: BackendMembershipSummary[];
  }> {
    return this.request("/auth/me");
  }

  // --- Organizations & Members ---

  public async getCurrentOrganization() {
    return this.request<{
      organization: { id: string; name: string; slug: string; createdAt: string };
      role: BackendMembershipRole;
    }>("/organizations/current");
  }

  public async listMembers() {
    return this.request<{
      members: Array<{
        id: string;
        userId: string;
        role: BackendMembershipRole;
        status: "ACTIVE" | "INVITED" | "SUSPENDED";
        createdAt: string;
        user: BackendUser;
      }>;
    }>("/organizations/members");
  }

  public async addMember(email: string, role: BackendMembershipRole) {
    return this.request("/organizations/members", {
      method: "POST",
      body: JSON.stringify({ email, role }),
    });
  }

  public async updateMemberRole(memberId: string, role: BackendMembershipRole) {
    return this.request(`/organizations/members/${encodeURIComponent(memberId)}/role`, {
      method: "PATCH",
      body: JSON.stringify({ role }),
    });
  }

  // --- Directory (Customers, Sites, Assets) ---

  public async listCustomers(page = 1, limit = 20) {
    return this.request<{
      items: BackendCustomer[];
      pagination: PaginationMeta;
    }>(`/customers?page=${page}&limit=${limit}`);
  }

  public async getCustomer(customerId: string) {
    return this.request<{ customer: BackendCustomer }>(
      `/customers/${encodeURIComponent(customerId)}`,
    );
  }

  public async createCustomer(input: {
    name: string;
    contactEmail?: string;
    contactPhone?: string;
  }) {
    return this.request<{ customer: BackendCustomer }>("/customers", {
      method: "POST",
      body: JSON.stringify(input),
    });
  }

  public async updateCustomer(
    customerId: string,
    input: { name?: string; contactEmail?: string; contactPhone?: string },
  ) {
    return this.request<{ customer: BackendCustomer }>(
      `/customers/${encodeURIComponent(customerId)}`,
      { method: "PATCH", body: JSON.stringify(input) },
    );
  }

  public async deleteCustomer(customerId: string) {
    return this.request<void>(`/customers/${encodeURIComponent(customerId)}`, {
      method: "DELETE",
    });
  }

  public async listSites(params?: {
    customerId?: string;
    page?: number;
    limit?: number;
  }) {
    const q = new URLSearchParams();
    if (params?.customerId) q.set("customerId", params.customerId);
    if (params?.page) q.set("page", String(params.page));
    if (params?.limit) q.set("limit", String(params.limit));
    const qs = q.toString() ? `?${q.toString()}` : "";
    return this.request<{ items: BackendSite[]; pagination: PaginationMeta }>(
      `/sites${qs}`,
    );
  }

  public async getSite(siteId: string) {
    return this.request<{ site: BackendSite }>(
      `/sites/${encodeURIComponent(siteId)}`,
    );
  }

  public async createSite(input: {
    customerId: string;
    name: string;
    addressLine1: string;
    addressLine2?: string;
    city: string;
    stateOrProvince: string;
    postalCode: string;
    accessNotes?: string;
  }) {
    return this.request<{ site: BackendSite }>("/sites", {
      method: "POST",
      body: JSON.stringify(input),
    });
  }

  public async updateSite(
    siteId: string,
    input: Partial<{
      name: string;
      addressLine1: string;
      addressLine2: string;
      city: string;
      stateOrProvince: string;
      postalCode: string;
      accessNotes: string;
    }>,
  ) {
    return this.request<{ site: BackendSite }>(
      `/sites/${encodeURIComponent(siteId)}`,
      { method: "PATCH", body: JSON.stringify(input) },
    );
  }

  public async deleteSite(siteId: string) {
    return this.request<void>(`/sites/${encodeURIComponent(siteId)}`, {
      method: "DELETE",
    });
  }

  public async listAssets(params?: {
    siteId?: string;
    page?: number;
    limit?: number;
  }) {
    const q = new URLSearchParams();
    if (params?.siteId) q.set("siteId", params.siteId);
    if (params?.page) q.set("page", String(params.page));
    if (params?.limit) q.set("limit", String(params.limit));
    const qs = q.toString() ? `?${q.toString()}` : "";
    return this.request<{ items: BackendAsset[]; pagination: PaginationMeta }>(
      `/assets${qs}`,
    );
  }

  public async getAsset(assetId: string) {
    return this.request<{ asset: BackendAsset }>(
      `/assets/${encodeURIComponent(assetId)}`,
    );
  }

  public async createAsset(input: {
    siteId: string;
    name: string;
    assetTag?: string;
    modelNumber?: string;
    serialNumber?: string;
  }) {
    return this.request<{ asset: BackendAsset }>("/assets", {
      method: "POST",
      body: JSON.stringify(input),
    });
  }

  public async updateAsset(
    assetId: string,
    input: Partial<{
      name: string;
      assetTag: string;
      modelNumber: string;
      serialNumber: string;
    }>,
  ) {
    return this.request<{ asset: BackendAsset }>(
      `/assets/${encodeURIComponent(assetId)}`,
      { method: "PATCH", body: JSON.stringify(input) },
    );
  }

  public async deleteAsset(assetId: string) {
    return this.request<void>(`/assets/${encodeURIComponent(assetId)}`, {
      method: "DELETE",
    });
  }

  // --- Work Orders & Execution ---

  public async listWorkOrders(params?: {
    status?: BackendWorkOrderStatus;
    priority?: BackendWorkOrderPriority;
    siteId?: string;
    page?: number;
    limit?: number;
  }) {
    const q = new URLSearchParams();
    if (params?.status) q.set("status", params.status);
    if (params?.priority) q.set("priority", params.priority);
    if (params?.siteId) q.set("siteId", params.siteId);
    if (params?.page) q.set("page", String(params.page));
    if (params?.limit) q.set("limit", String(params.limit));
    const qs = q.toString() ? `?${q.toString()}` : "";
    return this.request<{
      items: BackendWorkOrder[];
      pagination: PaginationMeta;
    }>(`/work-orders${qs}`);
  }

  public async getWorkOrder(workOrderId: string) {
    return this.request<{ workOrder: BackendWorkOrder }>(
      `/work-orders/${encodeURIComponent(workOrderId)}`,
    );
  }

  public async createWorkOrder(
    input: {
      siteId: string;
      assetId?: string;
      title: string;
      instructions?: string;
      priority?: BackendWorkOrderPriority;
      dueDate?: string;
    },
    idempotencyKey?: string,
  ) {
    return this.request<{ workOrder: BackendWorkOrder }>("/work-orders", {
      method: "POST",
      headers: idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {},
      body: JSON.stringify(input),
    });
  }

  public async assignWorkOrder(workOrderId: string, technicianId: string) {
    return this.request<{ workOrder: BackendWorkOrder }>(
      `/work-orders/${encodeURIComponent(workOrderId)}/assign`,
      {
        method: "POST",
        body: JSON.stringify({ technicianId }),
      },
    );
  }

  public async transitionWorkOrder(
    workOrderId: string,
    status: BackendWorkOrderStatus,
    notes?: string,
    idempotencyKey?: string,
  ) {
    return this.request<{ workOrder: BackendWorkOrder }>(
      `/work-orders/${encodeURIComponent(workOrderId)}/transition`,
      {
        method: "POST",
        headers: idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {},
        body: JSON.stringify({ status, notes }),
      },
    );
  }

  public async listAuditEvents(workOrderId: string) {
    return this.request<{ events: BackendAuditEvent[] }>(
      `/work-orders/${encodeURIComponent(workOrderId)}/audit`,
    );
  }

  public async getOrganizationActivity(params?: {
    page?: number;
    limit?: number;
    action?: string;
  }) {
    const q = new URLSearchParams();
    if (params?.page) q.set("page", String(params.page));
    if (params?.limit) q.set("limit", String(params.limit));
    if (params?.action) q.set("action", params.action);
    const qs = q.toString() ? `?${q.toString()}` : "";
    return this.request<{
      items: BackendAuditEvent[];
      pagination: PaginationMeta;
    }>(`/organizations/activity${qs}`);
  }

  public async submitChecklist(
    workOrderId: string,
    input: {
      itemKey: string;
      itemPrompt: string;
      responseType: "YES_NO" | "TEXT" | "NUMBER";
      boolValue?: boolean;
      textValue?: string;
      numValue?: number;
    },
  ) {
    return this.request<{ checklistResponse: BackendChecklistResponse }>(
      `/work-orders/${encodeURIComponent(workOrderId)}/checklists`,
      { method: "POST", body: JSON.stringify(input) },
    );
  }

  public async presignEvidenceUpload(
    workOrderId: string,
    contentType: "image/jpeg" | "image/png" | "image/webp",
    fileSizeBytes: number,
  ) {
    return this.request<{
      objectKey: string;
      uploadUrl: string;
      publicUrl: string;
      expiresInSeconds: number;
    }>(
      `/work-orders/${encodeURIComponent(workOrderId)}/evidence/upload-url`,
      {
        method: "POST",
        body: JSON.stringify({ contentType, fileSizeBytes }),
      },
    );
  }

  public async recordEvidence(
    workOrderId: string,
    input: { stage: "BEFORE" | "AFTER"; storageUrl: string; caption?: string },
  ) {
    return this.request<{ evidence: BackendEvidence }>(
      `/work-orders/${encodeURIComponent(workOrderId)}/evidence`,
      { method: "POST", body: JSON.stringify(input) },
    );
  }

  public async recordSignature(
    workOrderId: string,
    input: {
      signerName: string;
      signerTitle?: string;
      signatureImageUrl: string;
    },
  ) {
    return this.request<{ signature: BackendSignature }>(
      `/work-orders/${encodeURIComponent(workOrderId)}/signature`,
      { method: "POST", body: JSON.stringify(input) },
    );
  }

  public async reportBlocked(
    workOrderId: string,
    input: { category: string; notes: string },
  ) {
    return this.request<{ workOrder: BackendWorkOrder; blocker: unknown }>(
      `/work-orders/${encodeURIComponent(workOrderId)}/block`,
      { method: "POST", body: JSON.stringify(input) },
    );
  }

  public async clearBlocked(workOrderId: string) {
    return this.request<{ workOrder: BackendWorkOrder; blocker: null }>(
      `/work-orders/${encodeURIComponent(workOrderId)}/block`,
      { method: "DELETE" },
    );
  }

  // --- Notifications ---

  public async registerDeviceToken(
    token: string,
    platform: "ios" | "android" | "web",
  ) {
    return this.request("/notifications/devices", {
      method: "POST",
      body: JSON.stringify({ token, platform }),
    });
  }
}
