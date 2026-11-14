import { describe, it } from "node:test";
import assert from "node:assert/strict";
import type { WorkOrder } from "../src/shared/index";

// Replicate pure filter invariants from web/src/app/page.tsx
function isJobBlocked(wo: WorkOrder): boolean {
  if (wo.status === "Closed" || wo.status === "Cancelled") return false;
  return Boolean(wo.blockedState?.isBlocked);
}

function isJobUnassigned(wo: WorkOrder): boolean {
  return wo.status === "Draft" && wo.assignedTechnicianId === null;
}

function isJobActiveInField(wo: WorkOrder): boolean {
  if (isJobBlocked(wo)) return false;
  return (
    wo.status === "Accepted" ||
    wo.status === "En route" ||
    wo.status === "On site"
  );
}

function isJobAwaitingConfirmation(wo: WorkOrder): boolean {
  return wo.status === "Work completed";
}

function isJobReadyForClosure(wo: WorkOrder): boolean {
  return wo.status === "Customer confirmed";
}

function isJobOverdue(wo: WorkOrder, now: number = Date.now()): boolean {
  if (
    !wo.dueAt ||
    wo.status === "Closed" ||
    wo.status === "Cancelled" ||
    wo.status === "Customer confirmed"
  ) {
    return false;
  }
  return new Date(wo.dueAt).getTime() < now;
}

function computeTriageCounts(workOrders: WorkOrder[]) {
  let unassigned = 0;
  let active = 0;
  let blocked = 0;
  let awaitingConfirmation = 0;
  let readyForClosure = 0;
  let overdue = 0;
  let nonCancelled = 0;

  for (const w of workOrders) {
    if (w.status !== "Cancelled") {
      nonCancelled++;
    }
    if (isJobBlocked(w)) {
      blocked++;
    }
    if (isJobUnassigned(w)) {
      unassigned++;
    }
    if (isJobActiveInField(w)) {
      active++;
    }
    if (isJobAwaitingConfirmation(w)) {
      awaitingConfirmation++;
    }
    if (isJobReadyForClosure(w)) {
      readyForClosure++;
    }
    if (isJobOverdue(w)) {
      overdue++;
    }
  }

  return {
    all: nonCancelled,
    unassigned,
    active,
    blocked,
    awaiting_confirmation: awaitingConfirmation,
    ready_for_closure: readyForClosure,
    overdue,
  };
}

function filterWorkOrders(
  workOrders: WorkOrder[],
  activeTriage:
    | "all"
    | "unassigned"
    | "active"
    | "blocked"
    | "awaiting_confirmation"
    | "ready_for_closure",
  statusFilter: string = "all",
) {
  return workOrders.filter((wo) => {
    if (activeTriage === "unassigned" && !isJobUnassigned(wo)) return false;
    if (activeTriage === "active" && !isJobActiveInField(wo)) return false;
    if (activeTriage === "blocked" && !isJobBlocked(wo)) return false;
    if (
      activeTriage === "awaiting_confirmation" &&
      !isJobAwaitingConfirmation(wo)
    )
      return false;
    if (activeTriage === "ready_for_closure" && !isJobReadyForClosure(wo))
      return false;

    if (
      activeTriage === "all" &&
      statusFilter === "all" &&
      wo.status === "Cancelled"
    ) {
      return false;
    }

    if (statusFilter !== "all" && wo.status !== statusFilter) return false;

    return true;
  });
}

describe("Dispatcher Operational Triage Ribbon Invariants", () => {
  const baseOrder: WorkOrder = {
    id: "wo-test-1",
    organizationId: "org-delta",
    reference: "WO-9901",
    title: "Test Work Order",
    instructions: "Test instructions",
    priority: "medium",
    status: "Draft",
    customerId: "cust-1",
    siteId: "site-1",
    assetId: "asset-1",
    assignedTechnicianId: null,
    checklistTemplateId: "chk-1",
    scheduledStartAt: null,
    scheduledEndAt: null,
    completedAt: null,
    closedAt: null,
    dueAt: "2026-10-10T12:00:00Z",
    createdAt: "2026-10-01T08:00:00Z",
    updatedAt: "2026-10-01T08:00:00Z",
  };

  it("excludes Cancelled work orders from default All Orders count and view", () => {
    const orders: WorkOrder[] = [
      { ...baseOrder, id: "wo-1", status: "Draft" },
      {
        ...baseOrder,
        id: "wo-2",
        status: "Assigned",
        assignedTechnicianId: "tech-1",
      },
      { ...baseOrder, id: "wo-3", status: "Cancelled" },
    ];

    const counts = computeTriageCounts(orders);
    assert.equal(counts.all, 2, "All Orders count must exclude Cancelled");

    const defaultFiltered = filterWorkOrders(orders, "all", "all");
    assert.equal(
      defaultFiltered.length,
      2,
      "Default All Orders view must exclude Cancelled",
    );
    assert.deepEqual(
      defaultFiltered.map((o) => o.id),
      ["wo-1", "wo-2"],
    );

    const explicitCancelled = filterWorkOrders(orders, "all", "Cancelled");
    assert.equal(
      explicitCancelled.length,
      1,
      'Explicit status filter "Cancelled" can still surface cancelled orders',
    );
    assert.equal(explicitCancelled[0]?.id, "wo-3");
  });

  it("keeps Blocked as orthogonal flag for Work completed (Awaiting Confirmation) orders", () => {
    const blockedCompletedOrder: WorkOrder = {
      ...baseOrder,
      id: "wo-blocked-completed",
      status: "Work completed",
      assignedTechnicianId: "tech-1",
      blockedState: {
        isBlocked: true,
        category: "Access",
        notes: "Customer gate locked, cannot access site for sign-off",
        blockedAt: "2026-10-11T09:00:00Z",
      },
    };

    const orders = [blockedCompletedOrder];
    const counts = computeTriageCounts(orders);

    assert.equal(
      counts.active,
      0,
      "Active in Field must strictly exclude Work completed",
    );
    assert.equal(
      counts.awaiting_confirmation,
      1,
      "Awaiting Confirmation must include blocked Work completed orders",
    );
    assert.equal(
      counts.blocked,
      1,
      "Blocked filter must independently count blocked Work completed orders",
    );

    const awaitingFiltered = filterWorkOrders(
      orders,
      "awaiting_confirmation",
      "all",
    );
    assert.equal(
      awaitingFiltered.length,
      1,
      "Order must remain visible under Awaiting Confirmation",
    );

    const blockedFiltered = filterWorkOrders(orders, "blocked", "all");
    assert.equal(
      blockedFiltered.length,
      1,
      "Order must simultaneously remain visible under Blocked triage",
    );

    const activeFiltered = filterWorkOrders(orders, "active", "all");
    assert.equal(
      activeFiltered.length,
      0,
      "Blocked Work completed order must NOT appear in Active in Field",
    );
  });

  it("keeps Blocked as orthogonal flag for Customer confirmed (Ready for Closure) orders", () => {
    const blockedConfirmedOrder: WorkOrder = {
      ...baseOrder,
      id: "wo-blocked-confirmed",
      status: "Customer confirmed",
      assignedTechnicianId: "tech-1",
      blockedState: {
        isBlocked: true,
        category: "Parts",
        notes: "Waiting on financial clearance before closure",
        blockedAt: "2026-10-11T10:00:00Z",
      },
    };

    const orders = [blockedConfirmedOrder];
    const counts = computeTriageCounts(orders);

    assert.equal(
      counts.ready_for_closure,
      1,
      "Ready for Closure must include Customer confirmed orders even if blocked",
    );
    assert.equal(
      counts.blocked,
      1,
      "Blocked filter must include non-terminal Customer confirmed orders",
    );

    const closureFiltered = filterWorkOrders(
      orders,
      "ready_for_closure",
      "all",
    );
    assert.equal(
      closureFiltered.length,
      1,
      "Order must remain visible under Ready for Closure",
    );

    const blockedFiltered = filterWorkOrders(orders, "blocked", "all");
    assert.equal(
      blockedFiltered.length,
      1,
      "Order must remain visible under Blocked",
    );
  });

  it("strictly excludes blocked jobs from Active in Field", () => {
    const onSiteBlocked: WorkOrder = {
      ...baseOrder,
      id: "wo-onsite-blocked",
      status: "On site",
      assignedTechnicianId: "tech-1",
      blockedState: {
        isBlocked: true,
        category: "Safety",
        notes: "Gas leak detected on site",
        blockedAt: "2026-10-11T11:00:00Z",
      },
    };

    const onSiteClear: WorkOrder = {
      ...baseOrder,
      id: "wo-onsite-clear",
      status: "On site",
      assignedTechnicianId: "tech-1",
    };

    const orders = [onSiteBlocked, onSiteClear];
    const counts = computeTriageCounts(orders);

    assert.equal(
      counts.active,
      1,
      "Active in Field must count only non-blocked active jobs",
    );
    assert.equal(counts.blocked, 1, "Blocked must count blocked active job");

    const activeFiltered = filterWorkOrders(orders, "active", "all");
    assert.equal(activeFiltered.length, 1);
    assert.equal(activeFiltered[0]?.id, "wo-onsite-clear");

    const blockedFiltered = filterWorkOrders(orders, "blocked", "all");
    assert.equal(blockedFiltered.length, 1);
    assert.equal(blockedFiltered[0]?.id, "wo-onsite-blocked");
  });
});
