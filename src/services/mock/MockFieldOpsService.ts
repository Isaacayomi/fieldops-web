import { queryWork } from "@/domain/queryWork";
import {
  clock,
  type CreateDraft,
  type Scope,
  type Session,
  type WorkOrder,
  type WorkQuery,
} from "@/domain/model";
import { ServiceError, type FieldOpsService } from "@/services/contracts";
import { createSeed } from "./fixtures";
export class MockFieldOpsService implements FieldOpsService {
  private data = createSeed();
  private listeners = new Set<() => void>();
  private operations = new Map<
    string,
    { fingerprint: string; result: WorkOrder | null }
  >();
  private mode: "normal" | "offline" | "error" = "normal";
  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  };
  private emit() {
    this.listeners.forEach((fn) => fn());
  }
  setMode(mode: "normal" | "offline" | "error") {
    this.mode = mode;
    this.emit();
  }
  private check(scope: Scope, write = false) {
    if (
      !scope.session.organizationIds.includes(scope.organizationId) ||
      !["dispatcher", "manager"].includes(scope.session.role)
    )
      throw new ServiceError(
        "access",
        "This workspace is unavailable to this account.",
      );
    if (write && scope.session.role !== "dispatcher")
      throw new ServiceError(
        "access",
        "Only the dispatcher demo can create and assign work.",
      );
    if (this.mode !== "normal")
      throw new ServiceError(
        "unavailable",
        this.mode === "offline"
          ? "Offline preview: new reads and changes are unavailable."
          : "Simulated service failure. Restore normal mode to retry.",
      );
  }
  async signIn(email: string, password: string): Promise<Session> {
    const role =
      email === "dispatcher@fieldops.example"
        ? "dispatcher"
        : email === "manager@fieldops.example"
          ? "manager"
          : null;
    if (!role || password !== "fieldops-demo")
      throw new ServiceError(
        "access",
        "Use one of the displayed demo accounts and the demo password.",
      );
    return {
      name: role === "dispatcher" ? "Dara Ogunleye" : "Ifeoma Eze",
      email,
      role,
      organizationIds: ["org-delta", "org-coast"],
    };
  }
  async getWorkspace(scope: Scope) {
    this.check(scope);
    const id = scope.organizationId;
    return structuredClone({
      organizations: this.data.organizations.filter((o) =>
        scope.session.organizationIds.includes(o.id),
      ),
      technicians: this.data.technicians.filter((x) => x.organizationId === id),
      customers: this.data.customers.filter((x) => x.organizationId === id),
      sites: this.data.sites.filter((x) => x.organizationId === id),
      assets: this.data.assets.filter((x) => x.organizationId === id),
      checklists: this.data.checklists.filter((x) => x.organizationId === id),
      workOrders: this.data.workOrders.filter((x) => x.organizationId === id),
      assignments: this.data.assignments.filter((x) => x.organizationId === id),
    });
  }
  async listWorkOrders(scope: Scope, q: WorkQuery) {
    return queryWork(await this.getWorkspace(scope), q);
  }
  private duplicate(id: string, fingerprint: string) {
    const old = this.operations.get(id);
    if (old && old.fingerprint !== fingerprint)
      throw new ServiceError(
        "conflict",
        "Operation ID already used for a different change.",
      );
    return old;
  }
  async createDraft(scope: Scope, input: CreateDraft) {
    this.check(scope, true);
    const fingerprint = JSON.stringify({ scope, input });
    const old = this.duplicate(input.operationId, fingerprint);
    if (old?.result) return structuredClone(old.result);
    if (
      !input.title.trim() ||
      input.title.trim().length > 120 ||
      !input.instructions.trim() ||
      input.instructions.length > 2000
    )
      throw new ServiceError(
        "validation",
        "Enter a title (1–120 characters) and instructions (1–2,000 characters).",
      );
    const site = this.data.sites.find(
      (s) => s.id === input.siteId && s.organizationId === scope.organizationId,
    );
    const asset = this.data.assets.find(
      (a) =>
        a.id === input.assetId &&
        a.siteId === site?.id &&
        a.organizationId === scope.organizationId,
    );
    const checklist = this.data.checklists.find(
      (c) =>
        c.id === input.checklistId && c.organizationId === scope.organizationId,
    );
    if (!site || !asset || !checklist)
      throw new ServiceError(
        "validation",
        "Select a site, an asset at that site, and a checklist in this workspace.",
      );
    if (
      input.dueAt &&
      (!/^\d{4}-\d{2}-\d{2}$/.test(input.dueAt) ||
        Number.isNaN(Date.parse(input.dueAt)) ||
        new Date(input.dueAt).toISOString().slice(0, 10) !== input.dueAt)
    )
      throw new ServiceError("validation", "Enter a valid due date.");
    const n =
      Math.max(
        ...this.data.workOrders.map((w) => Number(w.reference.slice(3))),
      ) + 1;
    const w: WorkOrder = {
      id: `wo-${n}`,
      organizationId: scope.organizationId,
      updatedAt: clock,
      reference: `WO-${n}`,
      title: input.title.trim(),
      instructions: input.instructions.trim(),
      siteId: site.id,
      assetId: asset.id,
      checklistId: checklist.id,
      dueAt: input.dueAt,
      technicianId: null,
      status: "Draft",
      version: 1,
      createdAt: clock,
      responses: {},
      evidence: [],
      acknowledgement: null,
      activity: [
        {
          id: input.operationId,
          at: clock,
          actor: scope.session.name,
          source: "user",
          message: "Demo draft created.",
        },
      ],
    };
    this.data.workOrders.push(w);
    this.operations.set(input.operationId, {
      fingerprint,
      result: structuredClone(w),
    });
    this.emit();
    return structuredClone(w);
  }
  async assign(
    scope: Scope,
    id: string,
    technicianId: string,
    version: number,
    operationId: string,
  ) {
    this.check(scope, true);
    const fingerprint = JSON.stringify({ scope, id, technicianId, version });
    if (this.duplicate(operationId, fingerprint)) return;
    const w = this.data.workOrders.find(
      (w) => w.id === id && w.organizationId === scope.organizationId,
    );
    if (!w) throw new ServiceError("not-found", "Work order unavailable.");
    if (w.version !== version || w.status !== "Draft" || w.technicianId)
      throw new ServiceError(
        "conflict",
        "This record changed or is already assigned. Refresh and review it.",
      );
    if (
      !this.data.technicians.some(
        (t) =>
          t.id === technicianId && t.organizationId === scope.organizationId,
      )
    )
      throw new ServiceError(
        "validation",
        "Choose a technician in this workspace.",
      );
    w.technicianId = technicianId;
    w.status = "Assigned";
    w.version++;
    w.updatedAt = clock;
    w.activity.push({
      id: operationId,
      at: clock,
      actor: scope.session.name,
      source: "user",
      message: "Demo assignment confirmed.",
    });
    this.data.assignments.push({
      id: operationId,
      organizationId: scope.organizationId,
      updatedAt: clock,
      createdAt: clock,
      workOrderId: id,
      technicianId,
      assignedAt: clock,
    });
    this.operations.set(operationId, { fingerprint, result: null });
    this.emit();
  }
  reset() {
    this.data = createSeed();
    this.operations.clear();
    this.mode = "normal";
    this.emit();
  }
}
