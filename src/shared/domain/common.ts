/**
 * Common tenant and pagination models.
 * All operational data in FieldOps is strictly tenant-scoped.
 */

export interface AuditMetadata {
  createdAt: string; // ISO 8601 UTC
  updatedAt: string; // ISO 8601 UTC
}

export interface TenantEntity extends AuditMetadata {
  id: string;
  organizationId: string;
}

export interface RequestScope {
  organizationId: string;
  technicianId?: string;
  userId?: string;
}

export interface Page<T> {
  items: readonly T[];
  nextCursor: string | null;
  totalCount?: number;
}
