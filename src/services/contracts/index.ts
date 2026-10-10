import type {
  CreateDraft,
  Scope,
  Session,
  WorkOrder,
  WorkQuery,
  WorkspaceData,
} from "@/domain/model";
export type ServiceCode =
  "validation" | "access" | "not-found" | "conflict" | "unavailable";
export class ServiceError extends Error {
  constructor(
    public code: ServiceCode,
    message: string,
  ) {
    super(message);
  }
}
export interface FieldOpsService {
  signIn(email: string, password: string): Promise<Session>;
  getWorkspace(scope: Scope): Promise<WorkspaceData>;
  listWorkOrders(
    scope: Scope,
    query: WorkQuery,
  ): Promise<{ items: WorkOrder[]; total: number }>;
  createDraft(scope: Scope, input: CreateDraft): Promise<WorkOrder>;
  assign(
    scope: Scope,
    id: string,
    technicianId: string,
    version: number,
    operationId: string,
  ): Promise<void>;
  reset(): void;
  subscribe(listener: () => void): () => void;
  setMode(mode: "normal" | "offline" | "error"): void;
}
