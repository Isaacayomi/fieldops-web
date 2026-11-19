import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import {
  createMockServer,
  FieldOpsApiClient,
  type WorkOrder,
  type Site,
} from "../src/shared/server";

describe("Manager Dashboard: Map/List View & Unassign Technician Suite", () => {
  let closeServer: () => Promise<void>;
  let baseUrl: string;
  let dispatcherClient: FieldOpsApiClient;
  let technicianClient: FieldOpsApiClient;

  before(async () => {
    const { listen, close } = createMockServer();
    closeServer = close;
    const port = await listen(0, "127.0.0.1");
    baseUrl = `http://127.0.0.1:${port}`;

    dispatcherClient = new FieldOpsApiClient({
      baseUrl,
      organizationId: "org-delta",
      actorId: "user-chidi",
      actorName: "Chidi Okafor",
      actorRole: "dispatcher",
    });

    technicianClient = new FieldOpsApiClient({
      baseUrl,
      organizationId: "org-delta",
      actorId: "user-amina",
      actorName: "Amina Bello",
      actorRole: "technician",
    });
  });

  after(async () => {
    if (closeServer) await closeServer();
  });

  describe("Unassign Technician Workflow", () => {
    it("unassigns an assigned work order: clears technicianId and reverts status to Draft", async () => {
      // Find an assigned work order for org-delta
      const workOrders = await dispatcherClient.listWorkOrders({
        organizationId: "org-delta",
      });
      const assignedWo = workOrders.find(
        (w) => w.assignedTechnicianId && w.status === "Assigned",
      );
      assert.ok(
        assignedWo,
        "Should find at least one assigned work order in mock fixtures",
      );

      const formerTechId = assignedWo.assignedTechnicianId;

      // Dispatcher calls unassign: technicianId = null
      const updatedWo = await dispatcherClient.assignWorkOrder(assignedWo.id, {
        technicianId: null,
      });

      assert.equal(updatedWo.id, assignedWo.id);
      assert.equal(
        updatedWo.assignedTechnicianId,
        null,
        "assignedTechnicianId must be cleared",
      );
      assert.equal(updatedWo.status, "Draft", "status must revert to Draft");

      // Verify audit event is recorded
      const auditEvents = await dispatcherClient.getAuditEvents(assignedWo.id);
      const unassignEvent = auditEvents.find((e) =>
        e.summary?.includes("Unassigned"),
      );
      assert.ok(unassignEvent, "Audit event stream must record unassignment");
      assert.equal(unassignEvent.actor.role, "dispatcher");

      // Verify technician mobile feed no longer contains the unassigned job
      const technicianJobs = await technicianClient.listWorkOrders({
        assignedTechnicianId: formerTechId!,
      });
      const foundInTechFeed = technicianJobs.find(
        (w) => w.id === assignedWo.id,
      );
      assert.equal(
        foundInTechFeed,
        undefined,
        "Unassigned work order must disappear from former technician mobile feed",
      );

      // Verify work order is now returned to unassigned triage queue
      const allOrders = await dispatcherClient.listWorkOrders({
        organizationId: "org-delta",
      });
      const freshlyUnassigned = allOrders.find((w) => w.id === assignedWo.id);
      assert.ok(freshlyUnassigned);
      assert.equal(freshlyUnassigned.status, "Draft");
      assert.equal(freshlyUnassigned.assignedTechnicianId, null);
    });

    it("can reassign a previously unassigned Draft order to another technician", async () => {
      // Find a Draft order
      const workOrders = await dispatcherClient.listWorkOrders({
        organizationId: "org-delta",
      });
      const draftWo = workOrders.find(
        (w) => w.status === "Draft" && !w.assignedTechnicianId,
      );
      assert.ok(draftWo, "Should have a draft order");

      // Assign to tech-taiwo
      const reassigned = await dispatcherClient.assignWorkOrder(draftWo.id, {
        technicianId: "tech-taiwo",
      });

      assert.equal(reassigned.status, "Assigned");
      assert.equal(reassigned.assignedTechnicianId, "tech-taiwo");

      // Now unassign it back
      const unassignedAgain = await dispatcherClient.assignWorkOrder(
        draftWo.id,
        {
          technicianId: null,
        },
      );

      assert.equal(unassignedAgain.status, "Draft");
      assert.equal(unassignedAgain.assignedTechnicianId, null);
    });
  });

  describe("Map View Site Grouping & Coordinate Integrity", () => {
    it("verifies all org-delta sites have valid latitude and longitude coordinates", async () => {
      const sites = await dispatcherClient.listSites({
        organizationId: "org-delta",
      });
      assert.ok(sites.length > 0, "Should return org-delta sites");

      for (const site of sites) {
        assert.equal(
          typeof site.latitude,
          "number",
          `Site ${site.name} must have numeric latitude`,
        );
        assert.equal(
          typeof site.longitude,
          "number",
          `Site ${site.name} must have numeric longitude`,
        );
        assert.ok(
          site.latitude !== undefined && !isNaN(site.latitude),
          `Site ${site.name} latitude must not be NaN`,
        );
        assert.ok(
          site.longitude !== undefined && !isNaN(site.longitude),
          `Site ${site.name} longitude must not be NaN`,
        );
        // Lagos coordinates bounds check: latitude ~6-7, longitude ~3-4
        assert.ok(
          site.latitude !== undefined &&
            site.latitude >= 6.0 &&
            site.latitude <= 7.0,
        );
        assert.ok(
          site.longitude !== undefined &&
            site.longitude >= 3.0 &&
            site.longitude <= 4.0,
        );
      }
    });

    it("groups multiple work orders by site to avoid marker overlapping", async () => {
      const sites = await dispatcherClient.listSites({
        organizationId: "org-delta",
      });
      const workOrders = await dispatcherClient.listWorkOrders({
        organizationId: "org-delta",
      });

      // Grouping logic mirror
      const siteGroups = new Map<
        string,
        { site: Site; workOrders: WorkOrder[] }
      >();
      const unmapped: WorkOrder[] = [];

      workOrders.forEach((wo) => {
        const site = sites.find((s) => s.id === wo.siteId);
        if (
          site &&
          typeof site.latitude === "number" &&
          typeof site.longitude === "number" &&
          !isNaN(site.latitude) &&
          !isNaN(site.longitude)
        ) {
          const existing = siteGroups.get(site.id);
          if (existing) {
            existing.workOrders.push(wo);
          } else {
            siteGroups.set(site.id, {
              site,
              workOrders: [wo],
            });
          }
        } else {
          unmapped.push(wo);
        }
      });

      // There should be distinct site markers with aggregated work orders
      assert.ok(
        siteGroups.size > 0,
        "Must have at least one site group with coordinates",
      );
      assert.equal(
        unmapped.length,
        0,
        "All org-delta mock work orders map to geocoded sites",
      );

      // Verify each group has valid coordinate marker target
      for (const group of siteGroups.values()) {
        assert.ok(group.workOrders.length >= 1);
        assert.ok(group.site.latitude !== undefined);
        assert.ok(group.site.longitude !== undefined);
      }
    });

    it("confirms technician models do not contain fabricated GPS coordinates", async () => {
      const technicians = await dispatcherClient.listTechnicians("org-delta");
      for (const tech of technicians) {
        // Strict boundary: technician GPS is not supported in backend fixtures
        assert.equal(
          (tech as any).latitude,
          undefined,
          "Technician model must not have latitude",
        );
        assert.equal(
          (tech as any).longitude,
          undefined,
          "Technician model must not have longitude",
        );
        assert.equal(
          (tech as any).coordinates,
          undefined,
          "Technician model must not have coordinates",
        );
      }
    });
  });
});
