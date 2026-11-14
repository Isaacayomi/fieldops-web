export type BlockedCategory =
  "Access" | "Parts" | "Safety" | "Equipment" | "Other";

export interface BlockedState {
  isBlocked: boolean;
  blockedAt?: string;
  category?: BlockedCategory;
  notes?: string;
}

export interface BlockedHistoryEntry {
  blockedAt: string;
  clearedAt?: string;
  category: BlockedCategory;
  notes: string;
  reportedByUserId: string;
  clearedByUserId?: string;
}
