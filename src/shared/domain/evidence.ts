import type { TenantEntity } from "./common";

export type EvidenceContext = "Before" | "After";

export type EvidenceType = "photo" | "document";

export interface PhotoEvidence extends TenantEntity {
  workOrderId: string;
  context: EvidenceContext;
  fileUri: string;
  capturedAt: string;
  caption?: string;
  fileSizeBytes?: number;
  type?: EvidenceType;
  mimeType?: string;
  fileName?: string;
  fileData?: string;
}

export interface PhotoEvidenceDraft {
  id: string;
  context: EvidenceContext;
  uri: string;
  type?: EvidenceType;
  mimeType?: string;
  fileName?: string;
  fileSizeBytes?: number;
  fileData?: string;
}

// Backward-compatible alias for existing mobile code
export type EvidenceDraft = PhotoEvidenceDraft;
