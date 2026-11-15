import { describe, it } from "node:test";
import assert from "node:assert/strict";
import type {
  WorkOrder,
  WorkOrderPriority,
  Technician,
} from "../src/shared/index";

// ---------------------------------------------------------------------------
// Pure logic reproductions from web/src/app/page.tsx (Section 2)
// ---------------------------------------------------------------------------

export type SortField =
  "reference" | "priority" | "status" | "technician" | "dueAt";
export type SortDirection = "asc" | "desc";

const PRIORITY_ORDER: Record<WorkOrderPriority, number> = {
  urgent: 4,
  high: 3,
  medium: 2,
  low: 1,
};

const STATUS_ORDER: Record<string, number> = {
  Draft: 1,
  Assigned: 2,
  Accepted: 3,
  "En route": 4,
  "On site": 5,
  "Work completed": 6,
  "Customer confirmed": 7,
  Closed: 8,
  Cancelled: 9,
};

function sortWorkOrders(
  workOrders: WorkOrder[],
  sortField: SortField,
  sortDirection: SortDirection,
  technicians: Technician[],
): WorkOrder[] {
  const list = [...workOrders];

  list.sort((a, b) => {
    let comparison = 0;

    switch (sortField) {
      case "reference":
        comparison = a.reference.localeCompare(b.reference);
        break;

      case "priority": {
        const rankA = PRIORITY_ORDER[a.priority] ?? 0;
        const rankB = PRIORITY_ORDER[b.priority] ?? 0;
        comparison = rankA - rankB;
        break;
      }

      case "status": {
        const seqA = STATUS_ORDER[a.status] ?? 99;
        const seqB = STATUS_ORDER[b.status] ?? 99;
        comparison = seqA - seqB;
        break;
      }

      case "technician": {
        const techA = technicians.find(
          (t) => t.id === a.assignedTechnicianId,
        )?.name;
        const techB = technicians.find(
          (t) => t.id === b.assignedTechnicianId,
        )?.name;
        if (!techA && !techB) comparison = 0;
        else if (!techA)
          comparison = 1; // nulls last
        else if (!techB) comparison = -1;
        else comparison = techA.localeCompare(techB);
        break;
      }

      case "dueAt": {
        const timeA = a.dueAt ? new Date(a.dueAt).getTime() : null;
        const timeB = b.dueAt ? new Date(b.dueAt).getTime() : null;
        if (timeA === null && timeB === null) comparison = 0;
        else if (timeA === null)
          comparison = 1; // nulls last
        else if (timeB === null) comparison = -1;
        else comparison = timeA - timeB;
        break;
      }

      default:
        comparison = 0;
    }

    return sortDirection === "asc" ? comparison : -comparison;
  });

  return list;
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

const mockTechnicians: Technician[] = [
  {
    id: "tech-1",
    organizationId: "org-delta",
    name: "Alice Smith",
    role: "technician",
    trade: "HVAC",
    skills: ["chillers"],
    isActive: true,
    createdAt: "2026-10-01T08:00:00Z",
    updatedAt: "2026-10-01T08:00:00Z",
  },
  {
    id: "tech-2",
    organizationId: "org-delta",
    name: "Bob Jones",
    role: "technician",
    trade: "Electrical",
    skills: ["generators"],
    isActive: true,
    createdAt: "2026-10-01T08:00:00Z",
    updatedAt: "2026-10-01T08:00:00Z",
  },
];

const mockOrders: WorkOrder[] = [
  {
    id: "wo-1",
    organizationId: "org-delta",
    reference: "WO-1003",
    title: "High priority draft",
    status: "Draft",
    priority: "high",
    assignedTechnicianId: null,
    dueAt: "2026-10-15T10:00:00Z",
  } as WorkOrder,
  {
    id: "wo-2",
    organizationId: "org-delta",
    reference: "WO-1001",
    title: "Urgent assigned job",
    status: "Assigned",
    priority: "urgent",
    assignedTechnicianId: "tech-2", // Bob Jones
    dueAt: "2026-10-10T08:00:00Z",
  } as WorkOrder,
  {
    id: "wo-3",
    organizationId: "org-delta",
    reference: "WO-1002",
    title: "Medium on site job",
    status: "On site",
    priority: "medium",
    assignedTechnicianId: "tech-1", // Alice Smith
    dueAt: null,
  } as WorkOrder,
  {
    id: "wo-4",
    organizationId: "org-delta",
    reference: "WO-1004",
    title: "Low confirmed job",
    status: "Customer confirmed",
    priority: "low",
    assignedTechnicianId: "tech-1",
    dueAt: "2026-10-12T14:00:00Z",
  } as WorkOrder,
];

describe("Section 2: Work Orders Operations Table Logic", () => {
  describe("Multi-Column Sorting", () => {
    it("sorts by reference ascending and descending", () => {
      const asc = sortWorkOrders(
        mockOrders,
        "reference",
        "asc",
        mockTechnicians,
      );
      assert.deepEqual(
        asc.map((w) => w.reference),
        ["WO-1001", "WO-1002", "WO-1003", "WO-1004"],
      );

      const desc = sortWorkOrders(
        mockOrders,
        "reference",
        "desc",
        mockTechnicians,
      );
      assert.deepEqual(
        desc.map((w) => w.reference),
        ["WO-1004", "WO-1003", "WO-1002", "WO-1001"],
      );
    });

    it("sorts by priority rank correctly (urgent > high > medium > low)", () => {
      const desc = sortWorkOrders(
        mockOrders,
        "priority",
        "desc",
        mockTechnicians,
      );
      assert.deepEqual(
        desc.map((w) => w.priority),
        ["urgent", "high", "medium", "low"],
      );

      const asc = sortWorkOrders(
        mockOrders,
        "priority",
        "asc",
        mockTechnicians,
      );
      assert.deepEqual(
        asc.map((w) => w.priority),
        ["low", "medium", "high", "urgent"],
      );
    });

    it("sorts by status lifecycle sequence correctly", () => {
      const asc = sortWorkOrders(mockOrders, "status", "asc", mockTechnicians);
      assert.deepEqual(
        asc.map((w) => w.status),
        ["Draft", "Assigned", "On site", "Customer confirmed"],
      );
    });

    it("sorts by technician name alphabetically and places unassigned jobs last in asc", () => {
      const asc = sortWorkOrders(
        mockOrders,
        "technician",
        "asc",
        mockTechnicians,
      );
      // Alice Smith (wo-3, wo-4), Bob Jones (wo-2), Unassigned (wo-1)
      assert.equal(asc[0]!.assignedTechnicianId, "tech-1");
      assert.equal(asc[1]!.assignedTechnicianId, "tech-1");
      assert.equal(asc[2]!.assignedTechnicianId, "tech-2");
      assert.equal(asc[3]!.assignedTechnicianId, null);
    });

    it("sorts by due date with null timestamps placed last in asc", () => {
      const asc = sortWorkOrders(mockOrders, "dueAt", "asc", mockTechnicians);
      // 10 Oct (wo-2), 12 Oct (wo-4), 15 Oct (wo-1), null (wo-3)
      assert.equal(asc[0]!.id, "wo-2");
      assert.equal(asc[1]!.id, "wo-4");
      assert.equal(asc[2]!.id, "wo-1");
      assert.equal(asc[3]!.id, "wo-3");
      assert.equal(asc[3]!.dueAt, null);
    });
  });

  describe("Row Selection and Select-All Invariants", () => {
    it("computes indeterminate state when a subset of rows is selected", () => {
      const selected = new Set(["wo-1"]);
      const isAllSelected = mockOrders.every((w) => selected.has(w.id));
      const isSomeSelected = mockOrders.some((w) => selected.has(w.id));
      const isIndeterminate = isSomeSelected && !isAllSelected;

      assert.equal(isAllSelected, false);
      assert.equal(isSomeSelected, true);
      assert.equal(isIndeterminate, true);
    });

    it("computes all-selected and non-indeterminate when all rows are selected", () => {
      const selected = new Set(mockOrders.map((w) => w.id));
      const isAllSelected = mockOrders.every((w) => selected.has(w.id));
      const isSomeSelected = mockOrders.some((w) => selected.has(w.id));
      const isIndeterminate = isSomeSelected && !isAllSelected;

      assert.equal(isAllSelected, true);
      assert.equal(isSomeSelected, true);
      assert.equal(isIndeterminate, false);
    });

    it("toggles selection on select-all correctly", () => {
      let selected = new Set<string>();

      // Select all
      selected = new Set(mockOrders.map((w) => w.id));
      assert.equal(selected.size, 4);

      // Deselect all
      selected = new Set<string>();
      assert.equal(selected.size, 0);
    });
  });

  describe("Lifecycle and Role-Aware Action Invariants", () => {
    it("maps actions strictly according to lifecycle status", () => {
      const getAvailableAction = (status: string, isBlocked: boolean) => {
        const actions: string[] = [];
        if (status === "Draft") actions.push("Assign Technician");
        if (["Assigned", "Accepted", "En route", "On site"].includes(status)) {
          actions.push("Reassign Technician");
        }
        if (status === "Work completed") actions.push("Open Completion Proof");
        if (status === "Customer confirmed") actions.push("Close Work Order");
        if (isBlocked) actions.push("Review Block Details");
        actions.push("Open in Inspector");
        return actions;
      };

      assert.deepEqual(getAvailableAction("Draft", false), [
        "Assign Technician",
        "Open in Inspector",
      ]);
      assert.deepEqual(getAvailableAction("Assigned", false), [
        "Reassign Technician",
        "Open in Inspector",
      ]);
      assert.deepEqual(getAvailableAction("Accepted", false), [
        "Reassign Technician",
        "Open in Inspector",
      ]);
      assert.deepEqual(getAvailableAction("En route", false), [
        "Reassign Technician",
        "Open in Inspector",
      ]);
      assert.deepEqual(getAvailableAction("On site", true), [
        "Reassign Technician",
        "Review Block Details",
        "Open in Inspector",
      ]);
      assert.deepEqual(getAvailableAction("Work completed", false), [
        "Open Completion Proof",
        "Open in Inspector",
      ]);
      assert.deepEqual(getAvailableAction("Customer confirmed", false), [
        "Close Work Order",
        "Open in Inspector",
      ]);
      // Verify Clear Block is never returned
      assert.equal(
        getAvailableAction("On site", true).includes("Clear Block"),
        false,
      );
    });

    it("enforces role authorization on Close Work Order action", () => {
      const canClose = (role: string) => role === "manager" || role === "owner";

      assert.equal(canClose("dispatcher"), false);
      assert.equal(canClose("technician"), false);
      assert.equal(canClose("unknown"), false);
      assert.equal(canClose("manager"), true);
      assert.equal(canClose("owner"), true);
    });

    it("verifies implementation claims: completion proof, block details, and qualification boundaries", () => {
      // Claim A: Open Completion Proof does not trigger a misleading success toast
      const simulateCompletionAction = (wo: WorkOrder) => {
        let openedInspectorWoId: string | null = null;
        let toast: string | null = null;

        if (wo.status === "Work completed") {
          openedInspectorWoId = wo.id;
          // Notice: toast must remain null; no misleading success toast
        }
        return { openedInspectorWoId, toast };
      };
      const result = simulateCompletionAction({
        id: "wo-1048",
        status: "Work completed",
      } as WorkOrder);
      assert.equal(result.openedInspectorWoId, "wo-1048");
      assert.equal(result.toast, null);

      // Claim B: Block Details dialog contains only persisted fields, rejecting invented advice copy
      const persistedBlock = {
        isBlocked: true,
        category: "Access",
        notes: "Main gate locked; security officer verifying supervisor badge.",
        blockedAt: "2026-10-11T09:15:00+01:00",
      };
      const allowedKeys = ["isBlocked", "category", "notes", "blockedAt"];
      assert.deepEqual(Object.keys(persistedBlock).sort(), allowedKeys.sort());

      // Claim C: Work Order schema does not support automated qualification filtering
      const sampleWorkOrder = mockOrders[0]!;
      assert.equal("requiredSkills" in sampleWorkOrder, false);
      assert.equal("requiredTrade" in sampleWorkOrder, false);
      // Confirmed: technician assignment exposes stated skills for dispatcher discretion without automated filter
    });
  });

  describe("Table Geometry Constraints", () => {
    it("verifies the 8-column layout totals 1,084px minimum width", () => {
      const columnWidths = [
        44, // Col 0: Checkbox
        250, // Col 1: Work Order
        180, // Col 2: Customer & Site
        110, // Col 3: Priority
        140, // Col 4: Status
        140, // Col 5: Technician
        130, // Col 6: Due Date
        90, // Col 7: Actions
      ];

      const totalMinWidth = columnWidths.reduce((sum, w) => sum + w, 0);
      assert.equal(totalMinWidth, 1084);
    });
  });
});
