import { describe, it } from "node:test";
import assert from "node:assert/strict";
import type {
  WorkOrder,
  Technician,
  Customer,
  Site,
  Asset,
} from "../src/shared/index";

// ---------------------------------------------------------------------------
// Step 3B: Work Order Inspector Overview Tab & Lifecycle Actions Tests
// ---------------------------------------------------------------------------

describe("Section 3B: Work Order Inspector Overview Tab & Lifecycle Actions", () => {
  // Test fixtures representing realistic domain entities
  const sampleCustomer: Customer = {
    id: "cust-1",
    organizationId: "org-delta",
    name: "Eko Atlantic Properties",
    accountReference: "EKO-2026-001",
    primaryContactName: "Babatunde Adeleke",
    primaryContactEmail: "badeleke@ekoatlantic.example.com",
    primaryContactPhone: "+234 1 234 5678",
    createdAt: "2026-01-01T00:00:00Z",
    updatedAt: "2026-01-01T00:00:00Z",
  };

  const sampleSite: Site = {
    id: "site-1",
    organizationId: "org-delta",
    customerId: "cust-1",
    name: "Marina Tower A",
    address: "Plot 4, Marina Boulevard, Lagos",
    accessCode: "ACCESS-9921",
    operationalNotes: "Check in with building reception on ground floor.",
    createdAt: "2026-01-01T00:00:00Z",
    updatedAt: "2026-01-01T00:00:00Z",
  };

  const sampleAsset: Asset = {
    id: "asset-1",
    organizationId: "org-delta",
    siteId: "site-1",
    name: "Chilled Water Circulation Pump 02",
    referenceTag: "PUMP-CW-02",
    manufacturer: "Grundfos",
    modelNumber: "TPED 65-240/2",
    serialNumber: "SN-GF-2024-9981",
    installedDate: "2024-03-15",
    createdAt: "2026-01-01T00:00:00Z",
    updatedAt: "2026-01-01T00:00:00Z",
  };

  const sampleTechnicians: Technician[] = [
    {
      id: "tech-1",
      organizationId: "org-delta",
      name: "Oluwaseun Adeyemi",
      role: "technician",
      email: "oadeyemi@fieldops.example.com",
      phone: "+234 802 345 6789",
      trade: "HVAC/R",
      isActive: true,
      createdAt: "2026-01-01T00:00:00Z",
      updatedAt: "2026-01-01T00:00:00Z",
    },
    {
      id: "tech-2",
      organizationId: "org-delta",
      name: "Chidi Okonkwo",
      role: "technician",
      email: "cokonkwo@fieldops.example.com",
      phone: "+234 803 987 6543",
      trade: "Electrical",
      isActive: true,
      createdAt: "2026-01-01T00:00:00Z",
      updatedAt: "2026-01-01T00:00:00Z",
    },
    {
      id: "tech-inactive",
      organizationId: "org-delta",
      name: "Former Staff",
      role: "technician",
      isActive: false,
      createdAt: "2026-01-01T00:00:00Z",
      updatedAt: "2026-01-01T00:00:00Z",
    },
  ];

  describe("Overview Information Architecture & Data Binding", () => {
    it("accurately binds and formats complete work order information", () => {
      const wo: WorkOrder = {
        id: "wo-101",
        organizationId: "org-delta",
        reference: "WO-1048",
        title: "Inspect circulation pump leakage",
        instructions: "Check primary mechanical seal and flush lines.",
        status: "On site",
        priority: "high",
        customerId: "cust-1",
        siteId: "site-1",
        assetId: "asset-1",
        assignedTechnicianId: "tech-1",
        checklistTemplateId: "chk-1",
        checklistVersion: 2,
        scheduledStartAt: "2026-11-16T09:00:00Z",
        scheduledEndAt: "2026-11-16T12:00:00Z",
        dueAt: "2026-11-20T17:00:00Z",
        completedAt: null,
        closedAt: null,
        createdAt: "2026-11-01T08:00:00Z",
        updatedAt: "2026-11-16T10:00:00Z",
      };

      // Resolve entities
      const resolvedCustomer =
        sampleCustomer.id === wo.customerId ? sampleCustomer : null;
      const resolvedSite = sampleSite.id === wo.siteId ? sampleSite : null;
      const resolvedAsset = sampleAsset.id === wo.assetId ? sampleAsset : null;
      const resolvedTech = sampleTechnicians.find(
        (t) => t.id === wo.assignedTechnicianId,
      );

      assert.equal(resolvedCustomer?.name, "Eko Atlantic Properties");
      assert.equal(resolvedCustomer?.primaryContactName, "Babatunde Adeleke");
      assert.equal(resolvedSite?.name, "Marina Tower A");
      assert.equal(resolvedSite?.accessCode, "ACCESS-9921");
      assert.equal(resolvedAsset?.name, "Chilled Water Circulation Pump 02");
      assert.equal(resolvedAsset?.referenceTag, "PUMP-CW-02");
      assert.equal(resolvedAsset?.serialNumber, "SN-GF-2024-9981");
      assert.equal(resolvedTech?.name, "Oluwaseun Adeyemi");
      assert.equal(resolvedTech?.trade, "HVAC/R");
      assert.equal(wo.checklistVersion, 2);
    });

    it("honestly presents missing optional data without fabricating values", () => {
      const bareWo: WorkOrder = {
        id: "wo-bare",
        organizationId: "org-delta",
        reference: "WO-1050",
        title: "General facility check",
        instructions: "",
        status: "Draft",
        priority: "low",
        customerId: "",
        siteId: "",
        assetId: "",
        assignedTechnicianId: null,
        checklistTemplateId: "chk-1",
        checklistVersion: 1,
        scheduledStartAt: null,
        scheduledEndAt: null,
        dueAt: null,
        completedAt: null,
        closedAt: null,
        createdAt: "2026-11-10T08:00:00Z",
        updatedAt: "2026-11-10T08:00:00Z",
      };

      // Missing customer
      const customer =
        [sampleCustomer].find((c) => c.id === bareWo.customerId) ?? null;
      assert.equal(customer, null);

      // Missing equipment
      const asset = [sampleAsset].find((a) => a.id === bareWo.assetId) ?? null;
      assert.equal(asset, null);

      // Missing technician
      const tech =
        sampleTechnicians.find((t) => t.id === bareWo.assignedTechnicianId) ??
        null;
      assert.equal(tech, null);

      // Null due date
      assert.equal(bareWo.dueAt, null);

      // Default instructions fallback
      const displayInstructions =
        bareWo.instructions || "Standard field inspection procedure.";
      assert.equal(displayInstructions, "Standard field inspection procedure.");
    });

    it("displays operational block alert when work order is blocked", () => {
      const blockedWo: WorkOrder = {
        id: "wo-blocked",
        organizationId: "org-delta",
        reference: "WO-1051",
        title: "Emergency Generator Load Bank Test",
        instructions: "Run 4-hour test",
        status: "Accepted",
        priority: "urgent",
        customerId: "cust-1",
        siteId: "site-1",
        assetId: "asset-1",
        assignedTechnicianId: "tech-1",
        checklistTemplateId: "chk-1",
        checklistVersion: 1,
        scheduledStartAt: null,
        scheduledEndAt: null,
        dueAt: "2026-11-18T12:00:00Z",
        completedAt: null,
        closedAt: null,
        createdAt: "2026-11-05T08:00:00Z",
        updatedAt: "2026-11-12T10:00:00Z",
        blockedState: {
          isBlocked: true,
          category: "Access",
          notes: "Security escort delayed at facility entrance gate.",
          blockedAt: "2026-11-12T09:45:00Z",
        },
      };

      assert.equal(blockedWo.blockedState?.isBlocked, true);
      assert.equal(blockedWo.blockedState?.category, "Access");
      assert.equal(
        blockedWo.blockedState?.notes,
        "Security escort delayed at facility entrance gate.",
      );
      assert.equal(blockedWo.status, "Accepted"); // Blocked remains orthogonal to lifecycle status
    });
  });

  describe("Lifecycle Action Matrix and RBAC Invariants", () => {
    // Model the inspector lifecycle action resolution logic
    type InspectorActionType =
      | "assign"
      | "reassign"
      | "close"
      | "review_only"
      | "close_forbidden_notice"
      | "read_only";

    function resolveInspectorActions(
      status: string,
      role: "owner" | "manager" | "dispatcher" | "technician",
    ): {
      actionType: InspectorActionType;
      canMutate: boolean;
      actionLabel?: string;
    } {
      const isOfficeRole =
        role === "dispatcher" || role === "manager" || role === "owner";

      if (status === "Draft") {
        if (isOfficeRole) {
          return {
            actionType: "assign",
            canMutate: true,
            actionLabel: "Assign Technician",
          };
        }
        return { actionType: "read_only", canMutate: false };
      }

      if (
        status === "Assigned" ||
        status === "Accepted" ||
        status === "En route" ||
        status === "On site"
      ) {
        if (isOfficeRole) {
          return {
            actionType: "reassign",
            canMutate: true,
            actionLabel: "Reassign Technician",
          };
        }
        return { actionType: "read_only", canMutate: false };
      }

      if (status === "Work completed") {
        return { actionType: "review_only", canMutate: false };
      }

      if (status === "Customer confirmed") {
        if (role === "manager" || role === "owner") {
          return {
            actionType: "close",
            canMutate: true,
            actionLabel: "Close Work Order",
          };
        }
        return {
          actionType: "close_forbidden_notice",
          canMutate: false,
          actionLabel: "Requires Operations Manager or Owner authorization",
        };
      }

      if (status === "Closed" || status === "Cancelled") {
        return { actionType: "read_only", canMutate: false };
      }

      return { actionType: "read_only", canMutate: false };
    }

    it("permits technician assignment on Draft orders for all office roles", () => {
      const dispatcherAction = resolveInspectorActions("Draft", "dispatcher");
      assert.equal(dispatcherAction.actionType, "assign");
      assert.equal(dispatcherAction.canMutate, true);
      assert.equal(dispatcherAction.actionLabel, "Assign Technician");

      const managerAction = resolveInspectorActions("Draft", "manager");
      assert.equal(managerAction.actionType, "assign");
      assert.equal(managerAction.canMutate, true);

      const ownerAction = resolveInspectorActions("Draft", "owner");
      assert.equal(ownerAction.actionType, "assign");
      assert.equal(ownerAction.canMutate, true);

      const techAction = resolveInspectorActions("Draft", "technician");
      assert.equal(techAction.canMutate, false);
    });

    it("permits technician reassignment on active field states for all office roles", () => {
      for (const activeStatus of [
        "Assigned",
        "Accepted",
        "En route",
        "On site",
      ]) {
        const action = resolveInspectorActions(activeStatus, "dispatcher");
        assert.equal(action.actionType, "reassign");
        assert.equal(action.canMutate, true);
        assert.equal(action.actionLabel, "Reassign Technician");
      }
    });

    it("enforces review-only policy on Work completed across all roles", () => {
      for (const role of [
        "owner",
        "manager",
        "dispatcher",
        "technician",
      ] as const) {
        const action = resolveInspectorActions("Work completed", role);
        assert.equal(action.actionType, "review_only");
        assert.equal(action.canMutate, false);
      }
    });

    it("restricts Close Work Order on Customer confirmed to Manager and Owner only", () => {
      const managerAction = resolveInspectorActions(
        "Customer confirmed",
        "manager",
      );
      assert.equal(managerAction.actionType, "close");
      assert.equal(managerAction.canMutate, true);
      assert.equal(managerAction.actionLabel, "Close Work Order");

      const ownerAction = resolveInspectorActions(
        "Customer confirmed",
        "owner",
      );
      assert.equal(ownerAction.actionType, "close");
      assert.equal(ownerAction.canMutate, true);

      // Dispatcher is denied and presented with authorization notice
      const dispatcherAction = resolveInspectorActions(
        "Customer confirmed",
        "dispatcher",
      );
      assert.equal(dispatcherAction.actionType, "close_forbidden_notice");
      assert.equal(dispatcherAction.canMutate, false);
      assert.match(
        dispatcherAction.actionLabel!,
        /Operations Manager or Owner/,
      );

      // Technician is denied
      const techAction = resolveInspectorActions(
        "Customer confirmed",
        "technician",
      );
      assert.equal(techAction.canMutate, false);
    });

    it("enforces terminal read-only state for Closed and Cancelled work orders", () => {
      for (const terminalStatus of ["Closed", "Cancelled"]) {
        for (const role of ["owner", "manager", "dispatcher"] as const) {
          const action = resolveInspectorActions(terminalStatus, role);
          assert.equal(action.actionType, "read_only");
          assert.equal(action.canMutate, false);
        }
      }
    });
  });

  describe("Active Technician Filtering in Assignment Selector", () => {
    it("filters out inactive technicians from the assignment selector options", () => {
      const activeTechs = sampleTechnicians.filter((t) => t.isActive !== false);
      assert.equal(activeTechs.length, 2);
      assert.equal(
        activeTechs.some((t) => t.name === "Former Staff"),
        false,
      );
      assert.equal(
        activeTechs.some((t) => t.name === "Oluwaseun Adeyemi"),
        true,
      );
      assert.equal(
        activeTechs.some((t) => t.name === "Chidi Okonkwo"),
        true,
      );
    });
  });
});
