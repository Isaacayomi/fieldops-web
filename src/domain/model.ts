export const statuses = [
  "Draft",
  "Assigned",
  "Accepted",
  "En route",
  "On site",
  "Work completed",
  "Customer confirmed",
  "Closed",
] as const;
export type Status = (typeof statuses)[number];
export type Role = "dispatcher" | "manager";
export type Session = {
  name: string;
  email: string;
  role: Role;
  organizationIds: string[];
};
export type Scope = { organizationId: string; session: Session };
export type Entity = {
  id: string;
  organizationId: string;
  createdAt: string;
  updatedAt: string;
};
export type Organization = { id: string; name: string; timezone: string };
export type Technician = Entity & {
  name: string;
  initials: string;
  specialty: string;
  availability: string;
};
export type Customer = Entity & {
  name: string;
  contact: string;
  email: string;
};
export type Site = Entity & {
  name: string;
  customerId: string;
  address: string;
  contact: string;
  notes: string;
};
export type Asset = Entity & {
  name: string;
  reference: string;
  siteId: string;
  manufacturer: string;
  model: string;
  serial: string;
};
export type Checklist = Entity & {
  title: string;
  version: number;
  items: {
    id: string;
    label: string;
    type: "yesNo" | "numeric" | "text";
    required: boolean;
    unit?: string;
  }[];
};
export type Activity = {
  id: string;
  at: string;
  actor: string;
  source: "user" | "system";
  message: string;
};
export type Evidence = {
  id: string;
  context: "Before" | "After";
  caption: string;
  available: boolean;
};
export type WorkOrder = Entity & {
  reference: string;
  title: string;
  instructions: string;
  siteId: string;
  assetId: string;
  checklistId: string;
  technicianId: string | null;
  status: Status;
  dueAt: string | null;
  version: number;
  createdAt: string;
  responses: Record<string, string | number | boolean>;
  evidence: Evidence[];
  activity: Activity[];
  acknowledgement: string | null;
  exception?: {
    kind: "Blocked report" | "Evidence unavailable";
    message: string;
  };
};
export type Assignment = Entity & {
  workOrderId: string;
  technicianId: string;
  assignedAt: string;
};
export type WorkspaceData = {
  organizations: Organization[];
  technicians: Technician[];
  customers: Customer[];
  sites: Site[];
  assets: Asset[];
  checklists: Checklist[];
  workOrders: WorkOrder[];
  assignments: Assignment[];
};
export type WorkQuery = {
  search?: string;
  status?: string;
  technician?: string;
  site?: string;
  due?: string;
  sort?: string;
  page?: number;
  pageSize?: number;
};
export type CreateDraft = {
  title: string;
  instructions: string;
  siteId: string;
  assetId: string;
  checklistId: string;
  dueAt: string | null;
  operationId: string;
};
export const clock = "2026-10-11T08:00:00+01:00";
export const isOpen = (w: WorkOrder) =>
  !["Work completed", "Customer confirmed", "Closed"].includes(w.status);
export const isOverdue = (w: WorkOrder) =>
  isOpen(w) &&
  !!w.dueAt &&
  (w.dueAt.length === 10
    ? w.dueAt < "2026-10-11"
    : Date.parse(w.dueAt) < Date.parse(clock));
export const dueToday = (w: WorkOrder) =>
  w.dueAt?.slice(0, 10) === "2026-10-11";
export function attention(w: WorkOrder) {
  return [
    w.status === "Draft" && !w.technicianId ? "Unassigned draft" : null,
    isOverdue(w) ? "Overdue" : null,
    w.status === "Work completed" ? "Awaiting acknowledgement" : null,
    w.exception?.kind ?? null,
  ].filter((x): x is string => !!x);
}
export function formatDue(value: string | null) {
  if (!value) return "No due date";
  if (value.length === 10)
    return new Intl.DateTimeFormat("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    }).format(new Date(value));
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Africa/Lagos",
  }).format(new Date(value));
}
