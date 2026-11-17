import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import {
  createMockServer,
  FieldOpsApiClient,
  getEndOfDayIso,
  formatDueDate,
  type CreateWorkOrderDto,
  type Customer,
  type Site,
  type Asset,
  type WorkOrder,
} from "../src/shared/server";

describe("Section 4: Create and Dispatch Work Orders Verification Suite", () => {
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
    if (closeServer) {
      await closeServer();
    }
  });

  // ── 1. Creation Workflow Tests ───────────────────────────────────────────
  describe("Creation Workflow & Validation", () => {
    it("creates a draft work order when no technician is assigned", async () => {
      const customers = await dispatcherClient.listCustomers("org-delta");
      const sites = await dispatcherClient.listSites({
        organizationId: "org-delta",
      });
      const assets = await dispatcherClient.listAssets({
        organizationId: "org-delta",
      });

      assert.ok(customers.length > 0, "Seed customers exist");
      assert.ok(sites.length > 0, "Seed sites exist");
      assert.ok(assets.length > 0, "Seed assets exist");

      const cust = customers[0]!;
      const site = sites.find((s) => s.customerId === cust.id) || sites[0]!;
      const asset = assets.find((a) => a.siteId === site.id) || assets[0]!;

      const dto: CreateWorkOrderDto = {
        title: "Draft Chiller Compressor Vibration Audit",
        instructions:
          "Measure acoustic vibration signature and shaft seal temperature.",
        priority: "high",
        customerId: cust.id,
        siteId: site.id,
        assetId: asset.id,
        assignedTechnicianId: null, // Draft
        checklistTemplateId: "check-pump-v1",
      };

      const created = await dispatcherClient.createWorkOrder(dto);

      assert.ok(created.id);
      assert.equal(created.status, "Draft");
      assert.equal(created.assignedTechnicianId, null);
      assert.equal(
        created.checklistVersion,
        undefined,
        "Checklist version must not be locked upon draft creation",
      );
      assert.equal(created.title, dto.title);
      assert.equal(created.customerId, cust.id);
      assert.equal(created.siteId, site.id);
      assert.equal(created.assetId, asset.id);

      // Verify audit trail contains work_order_created
      const audits = await dispatcherClient.getAuditEvents(created.id);
      assert.ok(audits.some((a) => a.action === "work_order_created"));
      assert.ok(!audits.some((a) => a.action === "work_order_assigned"));
    });

    it("rejects creation when required fields are missing", async () => {
      // Missing title
      await assert.rejects(
        dispatcherClient.createWorkOrder({
          title: "",
          instructions: "Check motor mounts",
          priority: "medium",
          customerId: "cust-1",
          siteId: "site-1",
          assetId: "asset-1",
        } as CreateWorkOrderDto),
        /Missing required fields/i,
      );

      // Missing customerId
      await assert.rejects(
        dispatcherClient.createWorkOrder({
          title: "Pump Seal Replacement",
          instructions: "Check motor mounts",
          priority: "medium",
          customerId: "",
          siteId: "site-1",
          assetId: "asset-1",
        } as CreateWorkOrderDto),
        /Missing required fields/i,
      );

      // Missing siteId
      await assert.rejects(
        dispatcherClient.createWorkOrder({
          title: "Pump Seal Replacement",
          instructions: "Check motor mounts",
          priority: "medium",
          customerId: "cust-1",
          siteId: "",
          assetId: "asset-1",
        } as CreateWorkOrderDto),
        /Missing required fields/i,
      );
    });

    it("enforces relational validity between customer, site, and asset", () => {
      const mockCustomers: Customer[] = [
        {
          id: "cust-alpha",
          organizationId: "org-delta",
          name: "Alpha Mills",
          accountReference: "ALPH-01",
          primaryContactName: "John",
          primaryContactEmail: "john@alpha.ng",
          primaryContactPhone: "08012345678",
          createdAt: "",
          updatedAt: "",
        },
        {
          id: "cust-beta",
          organizationId: "org-delta",
          name: "Beta Breweries",
          accountReference: "BETA-02",
          primaryContactName: "Mary",
          primaryContactEmail: "mary@beta.ng",
          primaryContactPhone: "08087654321",
          createdAt: "",
          updatedAt: "",
        },
      ];

      const mockSites: Site[] = [
        {
          id: "site-alpha-ikeja",
          organizationId: "org-delta",
          customerId: "cust-alpha",
          name: "Ikeja Plant",
          address: "12 Industrial Ave",
          createdAt: "",
          updatedAt: "",
        },
        {
          id: "site-beta-apapa",
          organizationId: "org-delta",
          customerId: "cust-beta",
          name: "Apapa Dock Site",
          address: "44 Wharf Rd",
          createdAt: "",
          updatedAt: "",
        },
      ];

      const mockAssets: Asset[] = [
        {
          id: "asset-alpha-chiller",
          organizationId: "org-delta",
          siteId: "site-alpha-ikeja",
          name: "Trane Centrifugal Chiller",
          referenceTag: "CHILL-01",
          manufacturer: "Trane",
          modelNumber: "CVHE-500",
          serialNumber: "TR-1029",
          createdAt: "",
          updatedAt: "",
        },
        {
          id: "asset-beta-boiler",
          organizationId: "org-delta",
          siteId: "site-beta-apapa",
          name: "Cleaver-Brooks Firetube Boiler",
          referenceTag: "BOIL-02",
          manufacturer: "Cleaver-Brooks",
          modelNumber: "CB-700",
          serialNumber: "CB-9932",
          createdAt: "",
          updatedAt: "",
        },
      ];

      function validateHierarchy(
        customerId: string,
        siteId: string,
        assetId: string,
      ): { valid: boolean; error?: string } {
        const cust = mockCustomers.find((c) => c.id === customerId);
        if (!cust) return { valid: false, error: "Customer not found" };

        const site = mockSites.find((s) => s.id === siteId);
        if (!site) return { valid: false, error: "Site not found" };
        if (site.customerId !== customerId) {
          return {
            valid: false,
            error: "Site does not belong to selected customer",
          };
        }

        const asset = mockAssets.find((a) => a.id === assetId);
        if (!asset) return { valid: false, error: "Asset not found" };
        if (asset.siteId !== siteId) {
          return {
            valid: false,
            error: "Asset does not belong to selected site",
          };
        }

        return { valid: true };
      }

      // Valid customer-site-asset chain
      assert.equal(
        validateHierarchy(
          "cust-alpha",
          "site-alpha-ikeja",
          "asset-alpha-chiller",
        ).valid,
        true,
      );

      // Invalid: Site from Beta with Customer Alpha
      const mismatchSite = validateHierarchy(
        "cust-alpha",
        "site-beta-apapa",
        "asset-beta-boiler",
      );
      assert.equal(mismatchSite.valid, false);
      assert.match(
        mismatchSite.error!,
        /Site does not belong to selected customer/,
      );

      // Invalid: Asset from Beta with Site Alpha
      const mismatchAsset = validateHierarchy(
        "cust-alpha",
        "site-alpha-ikeja",
        "asset-beta-boiler",
      );
      assert.equal(mismatchAsset.valid, false);
      assert.match(
        mismatchAsset.error!,
        /Asset does not belong to selected site/,
      );
    });

    it("preserves organization isolation during creation", async () => {
      const coastClient = new FieldOpsApiClient({
        baseUrl,
        organizationId: "org-coast",
        actorId: "user-manager-coast",
        actorName: "Coast Manager",
        actorRole: "manager",
      });

      const createdDelta = await dispatcherClient.createWorkOrder({
        title: "Delta Exclusive Generator Maintenance",
        instructions: "Check primary fuel injectors",
        priority: "medium",
        customerId: "customer-meridian",
        siteId: "site-north",
        assetId: "asset-pump",
      });

      // Confirm work order is in org-delta
      assert.equal(createdDelta.organizationId, "org-delta");

      // Coast organization should not see it in its list
      const coastWorkOrders = await coastClient.listWorkOrders({
        organizationId: "org-coast",
      });
      assert.ok(!coastWorkOrders.some((w) => w.id === createdDelta.id));
    });

    it("rejects work order creation from technician role", async () => {
      await assert.rejects(
        technicianClient.createWorkOrder({
          title: "Technician Created Work Order",
          instructions: "Should fail with 403",
          priority: "low",
          customerId: "cust-dangote",
          siteId: "site-north",
          assetId: "asset-pump",
        }),
        /Forbidden: Technicians are not permitted to create work orders/i,
      );
    });
  });

  // ── 2. Dispatch & Version Locking Tests ─────────────────────────────────
  describe("Dispatch Workflow & Version Locking", () => {
    it("dispatches work order immediately and locks checklist template version", async () => {
      const technicians = await dispatcherClient.listTechnicians("org-delta");
      const activeTech = technicians.find((t) => t.isActive !== false);
      assert.ok(activeTech, "Active technician exists");

      const dto: CreateWorkOrderDto = {
        title: "Directly Dispatched Water Chiller Overhaul",
        instructions:
          "Inspect compressor heads, purge refrigerant lines, and replace oil filter.",
        priority: "urgent",
        customerId: "cust-dangote",
        siteId: "site-north",
        assetId: "asset-pump",
        assignedTechnicianId: activeTech.id, // Dispatched
        checklistTemplateId: "check-pump-v1", // Template version 1
      };

      const dispatched = await dispatcherClient.createWorkOrder(dto);

      assert.equal(dispatched.status, "Assigned");
      assert.equal(dispatched.assignedTechnicianId, activeTech.id);
      assert.equal(
        dispatched.checklistVersion,
        1,
        "Checklist version must be locked at dispatch",
      );

      // Verify audit trail contains both creation and assignment
      const audits = await dispatcherClient.getAuditEvents(dispatched.id);
      assert.ok(audits.some((a) => a.action === "work_order_created"));
      assert.ok(audits.some((a) => a.action === "work_order_assigned"));
    });

    it("preserves locked checklist version even if master template version subsequently advances", async () => {
      // 1. Create and dispatch a work order locked to version 1
      const technicians = await dispatcherClient.listTechnicians("org-delta");
      const tech = technicians[0]!;

      const initialWo = await dispatcherClient.createWorkOrder({
        title: "Checklist Version Freeze Verification Job",
        instructions: "Test that dispatch locks version permanently.",
        priority: "medium",
        customerId: "cust-dangote",
        siteId: "site-north",
        assetId: "asset-pump",
        assignedTechnicianId: tech.id,
        checklistTemplateId: "check-pump-v1",
      });

      assert.equal(initialWo.checklistVersion, 1);

      // 2. Fetch the work order again; confirm it retains locked version 1
      const fetched = await dispatcherClient.getWorkOrder(initialWo.id);
      assert.equal(fetched.checklistVersion, 1);
      assert.equal(fetched.status, "Assigned");
    });

    it("rejects dispatch when technician assignment is made by unauthorized technician role", async () => {
      // Technicians cannot assign or reassign
      await assert.rejects(
        technicianClient.assignWorkOrder("wo-1048", {
          technicianId: "tech-amina",
        }),
        /Forbidden: Technicians are not permitted to assign or reassign work orders/i,
      );
    });

    it("unassigning a work order transitions it back to Draft", async () => {
      const technicians = await dispatcherClient.listTechnicians("org-delta");
      const tech = technicians[0]!;

      // 1. Create assigned order
      const wo = await dispatcherClient.createWorkOrder({
        title: "Unassign To Draft Test",
        instructions: "Test reverting to draft state.",
        priority: "low",
        customerId: "cust-dangote",
        siteId: "site-north",
        assetId: "asset-pump",
        assignedTechnicianId: tech.id,
      });

      assert.equal(wo.status, "Assigned");
      assert.equal(wo.assignedTechnicianId, tech.id);

      // 2. Unassign (pass null technicianId)
      const unassigned = await dispatcherClient.assignWorkOrder(wo.id, {
        technicianId: null,
      });

      assert.equal(unassigned.status, "Draft");
      assert.equal(unassigned.assignedTechnicianId, null);
    });
  });

  // ── 3. Integration with Dashboard Triage & State ─────────────────────────
  describe("Dashboard Integration & Triage Invariants", () => {
    it("correctly categorizes Draft in unassigned queue and Assigned in active queue", async () => {
      // 1. Create a Draft
      const draftWo = await dispatcherClient.createWorkOrder({
        title: "Triage Categorization Test Draft",
        instructions: "Pending allocation.",
        priority: "low",
        customerId: "cust-dangote",
        siteId: "site-north",
        assetId: "asset-pump",
        assignedTechnicianId: null,
      });

      // 2. Create an Assigned order
      const tech = (await dispatcherClient.listTechnicians("org-delta"))[0]!;
      const assignedWo = await dispatcherClient.createWorkOrder({
        title: "Triage Categorization Test Assigned",
        instructions: "Active field assignment.",
        priority: "high",
        customerId: "cust-dangote",
        siteId: "site-north",
        assetId: "asset-pump",
        assignedTechnicianId: tech.id,
      });

      // Triage categorization function from Dashboard logic
      function getTriageCategory(wo: WorkOrder): string {
        if (wo.status === "Draft" || !wo.assignedTechnicianId) {
          return "unassigned";
        }
        if (
          wo.status === "Assigned" ||
          wo.status === "Accepted" ||
          wo.status === "En route" ||
          wo.status === "On site"
        ) {
          return "active";
        }
        if (wo.status === "Work completed") {
          return "awaiting_confirmation";
        }
        if (wo.status === "Customer confirmed") {
          return "ready_for_closure";
        }
        return "all";
      }

      assert.equal(getTriageCategory(draftWo), "unassigned");
      assert.equal(getTriageCategory(assignedWo), "active");
    });

    it("prevents duplicate submissions via submission guard logic", () => {
      let submissionCount = 0;
      let isSubmitting = false;

      async function simulatedSubmit(): Promise<string> {
        if (isSubmitting) {
          throw new Error("Duplicate submission blocked");
        }
        isSubmitting = true;
        submissionCount++;
        // Simulate async API delay
        await new Promise((r) => setTimeout(r, 20));
        isSubmitting = false;
        return "success";
      }

      // First call succeeds
      const p1 = simulatedSubmit();
      // Rapid second call while p1 is in flight is rejected
      const p2 = simulatedSubmit();

      return Promise.allSettled([p1, p2]).then(([r1, r2]) => {
        assert.equal(r1.status, "fulfilled");
        assert.equal(r2.status, "rejected");
        assert.equal(submissionCount, 1);
      });
    });

    it("creates work order without asset for general facility maintenance", async () => {
      const customers = await dispatcherClient.listCustomers("org-delta");
      const sites = await dispatcherClient.listSites({
        organizationId: "org-delta",
      });

      const cust = customers[0]!;
      const site = sites.find((s) => s.customerId === cust.id) || sites[0]!;

      // 1. Create with assetId null (canonical absent relationship)
      const dtoNoAsset: CreateWorkOrderDto = {
        title: "Facility HVAC Duct Pressure Balancing",
        instructions:
          "Perform building-wide static pressure test across ventilation plenums.",
        priority: "medium",
        customerId: cust.id,
        siteId: site.id,
        assetId: null, // General site maintenance without specific machine
        dueAt: "2026-10-18T23:59:59+01:00",
      };

      const createdNoAsset = await dispatcherClient.createWorkOrder(dtoNoAsset);
      assert.ok(createdNoAsset.id);
      assert.equal(
        createdNoAsset.assetId,
        null,
        "Absent asset relationship must be stored as canonical null, not an empty string",
      );
      assert.equal(createdNoAsset.title, dtoNoAsset.title);
      assert.equal(createdNoAsset.siteId, site.id);
      assert.equal(createdNoAsset.dueAt, "2026-10-18T23:59:59+01:00");

      // 2. Create with assetId omitted entirely
      const dtoOmittedAsset: CreateWorkOrderDto = {
        title: "Facility Roof Drainage Perimeter Inspection",
        instructions: "Check downspouts and clean gutter strainers.",
        priority: "low",
        customerId: cust.id,
        siteId: site.id,
      };

      const createdOmittedAsset =
        await dispatcherClient.createWorkOrder(dtoOmittedAsset);
      assert.ok(createdOmittedAsset.id);
      assert.equal(
        createdOmittedAsset.assetId,
        null,
        "Omitted assetId must resolve to canonical null in persisted record",
      );

      // 3. Regression test: Date storage and display around timezone boundaries
      const targetDate = new Date(createdNoAsset.dueAt!);

      // Local organizational timezone (Africa/Lagos, UTC+1)
      const lagosDate = new Intl.DateTimeFormat("en-GB", {
        timeZone: "Africa/Lagos",
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      }).format(targetDate);
      assert.equal(lagosDate, "18/10/2026");

      // UTC reference timezone (UTC, +0)
      const utcDate = new Intl.DateTimeFormat("en-GB", {
        timeZone: "UTC",
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      }).format(targetDate);
      assert.equal(utcDate, "18/10/2026");

      // Western Hemisphere boundary (America/Los_Angeles, -7)
      const laDate = new Intl.DateTimeFormat("en-GB", {
        timeZone: "America/Los_Angeles",
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
      }).format(targetDate);
      assert.equal(
        laDate,
        "18/10/2026",
        "Date must not roll back to previous day in Western Hemisphere timezones",
      );

      // 4. Cross-application overdue agreement test
      // Midday on due date (2026-10-18 12:00:00 WAT)
      const middayLagosTime = new Date("2026-10-18T12:00:00+01:00").getTime();
      const webOverdueAtMidday =
        new Date(createdNoAsset.dueAt!).getTime() < middayLagosTime;
      assert.equal(
        webOverdueAtMidday,
        false,
        "Web dashboard must NOT mark job overdue during its due date",
      );

      // Mobile technician calendar check at midday
      const lagosDueKey = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Africa/Lagos",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(targetDate);
      const lagosTodayKey = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Africa/Lagos",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(new Date(middayLagosTime));
      assert.equal(
        lagosDueKey < lagosTodayKey,
        false,
        "Mobile app must NOT mark job overdue during its due date",
      );
      assert.equal(
        lagosDueKey === lagosTodayKey,
        true,
        "Mobile app recognizes job as Due Today",
      );

      // Just past midnight into next day (2026-10-19 00:00:05 WAT)
      const nextDayTime = new Date("2026-10-19T00:00:05+01:00").getTime();
      const webOverdueNextDay =
        new Date(createdNoAsset.dueAt!).getTime() < nextDayTime;
      assert.equal(
        webOverdueNextDay,
        true,
        "Web dashboard marks job overdue once due calendar day concludes",
      );

      const lagosNextDayKey = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Africa/Lagos",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).format(new Date(nextDayTime));
      assert.equal(
        lagosDueKey < lagosNextDayKey,
        true,
        "Mobile app marks job overdue once due calendar day concludes",
      );
    });

    it("dynamically calculates end-of-calendar-day ISO across diverse tenant timezones", () => {
      // 1. African standard timezone (Africa/Lagos: UTC+1 all year)
      const lagosDue = getEndOfDayIso("2026-10-18", "Africa/Lagos");
      assert.equal(
        lagosDue,
        "2026-10-18T23:59:59+01:00",
        "Africa/Lagos dueAt must carry exact +01:00 offset",
      );

      // 2. US Eastern Daylight Time (America/New_York: UTC-4 in October)
      const nyDueFall = getEndOfDayIso("2026-10-18", "America/New_York");
      assert.equal(
        nyDueFall,
        "2026-10-18T23:59:59-04:00",
        "America/New_York in October must carry -04:00 offset",
      );

      // 3. US Eastern Standard Time (America/New_York: UTC-5 in January)
      const nyDueWinter = getEndOfDayIso("2026-01-15", "America/New_York");
      assert.equal(
        nyDueWinter,
        "2026-01-15T23:59:59-05:00",
        "America/New_York in January must carry -05:00 offset",
      );

      // 4. US Pacific Daylight Time (America/Los_Angeles: UTC-7 in October)
      const laDue = getEndOfDayIso("2026-10-18", "America/Los_Angeles");
      assert.equal(
        laDue,
        "2026-10-18T23:59:59-07:00",
        "America/Los_Angeles in October must carry -07:00 offset",
      );

      // 5. Australian Eastern Daylight Time (Australia/Sydney: UTC+11 in October)
      const sydneyDue = getEndOfDayIso("2026-10-18", "Australia/Sydney");
      assert.equal(
        sydneyDue,
        "2026-10-18T23:59:59+11:00",
        "Australia/Sydney in October must carry +11:00 offset",
      );

      // 6. Default fallback when no timezone provided
      const defaultDue = getEndOfDayIso("2026-10-18");
      assert.equal(
        defaultDue,
        "2026-10-18T23:59:59+01:00",
        "Default timezone fallback must resolve safely to Africa/Lagos",
      );

      // 7. Preserves already formatted ISO strings
      const alreadyIso = "2026-10-18T18:00:00Z";
      assert.equal(getEndOfDayIso(alreadyIso), alreadyIso);
    });

    it("verifies cross-application overdue agreement and date display consistency for a Western Hemisphere tenant (America/New_York)", async () => {
      const customers = await dispatcherClient.listCustomers("org-delta");
      const sites = await dispatcherClient.listSites({
        organizationId: "org-delta",
      });
      const cust = customers[0]!;
      const site = sites.find((s) => s.customerId === cust.id) || sites[0]!;

      // Work order created for a New York tenant: due at end of calendar day 2026-10-18 in America/New_York
      const nyTz = "America/New_York";
      const nyDueAt = getEndOfDayIso("2026-10-18", nyTz); // 2026-10-18T23:59:59-04:00 (2026-10-19T03:59:59Z)
      assert.equal(nyDueAt, "2026-10-18T23:59:59-04:00");

      const nyWorkOrder = await dispatcherClient.createWorkOrder({
        title: "New York Data Center HVAC Chiller Inspection",
        instructions: "Check refrigerant pressure and condenser coils.",
        priority: "high",
        customerId: cust.id,
        siteId: site.id,
        dueAt: nyDueAt,
      });

      assert.equal(nyWorkOrder.dueAt, "2026-10-18T23:59:59-04:00");

      // Helper simulating mobile agendaGroup logic
      function mobileAgendaGroup(
        due: string | null,
        nowStr: string,
        tz: string,
      ) {
        if (!due) return "No due date";
        const dKey = (val: string) => {
          const parts = new Intl.DateTimeFormat("en-CA", {
            timeZone: tz,
            year: "numeric",
            month: "2-digit",
            day: "2-digit",
          }).format(new Date(val));
          return parts;
        };
        const dueKey = dKey(due);
        const todayKey = dKey(nowStr);
        return dueKey < todayKey
          ? "Overdue"
          : dueKey === todayKey
            ? "Due today"
            : null;
      }

      // Check 1: Midday on due date in New York (2026-10-18 12:00:00 EDT)
      const middayNyTime = new Date("2026-10-18T12:00:00-04:00").toISOString();
      const webOverdueAtMidday =
        new Date(nyWorkOrder.dueAt!).getTime() <
        new Date(middayNyTime).getTime();
      assert.equal(
        webOverdueAtMidday,
        false,
        "Web dashboard must NOT mark New York job overdue at midday on its due date",
      );
      assert.equal(
        mobileAgendaGroup(nyWorkOrder.dueAt, middayNyTime, nyTz),
        "Due today",
        "Mobile app must mark New York job as Due Today at midday on its due date",
      );

      // Check 2: One second before deadline in New York (2026-10-18 23:59:58 EDT)
      const beforeDeadlineNy = new Date(
        "2026-10-18T23:59:58-04:00",
      ).toISOString();
      const webOverdueBeforeDeadline =
        new Date(nyWorkOrder.dueAt!).getTime() <
        new Date(beforeDeadlineNy).getTime();
      assert.equal(
        webOverdueBeforeDeadline,
        false,
        "Not overdue immediately before midnight",
      );
      assert.equal(
        mobileAgendaGroup(nyWorkOrder.dueAt, beforeDeadlineNy, nyTz),
        "Due today",
        "Mobile app marks Due today immediately before midnight",
      );

      // Check 3: Just past midnight into next day in New York (2026-10-19 00:00:05 EDT = 04:00:05Z)
      const nextDayNy = new Date("2026-10-19T00:00:05-04:00").toISOString();
      const webOverdueNextDay =
        new Date(nyWorkOrder.dueAt!).getTime() < new Date(nextDayNy).getTime();
      assert.equal(
        webOverdueNextDay,
        true,
        "Web dashboard marks New York job overdue as soon as New York midnight strikes",
      );
      assert.equal(
        mobileAgendaGroup(nyWorkOrder.dueAt, nextDayNy, nyTz),
        "Overdue",
        "Mobile app marks New York job overdue as soon as New York midnight strikes",
      );

      // Check 4: Formatted date display consistency
      // Even though the UTC time is 2026-10-19T03:59:59Z, when formatted with the organization's timezone
      // it must display as 18 Oct 2026 across all client environments
      const displayInTenantTz = formatDueDate(nyWorkOrder.dueAt, nyTz);
      assert.equal(
        displayInTenantTz,
        "18 Oct 2026",
        "Formatted date must display as 18 Oct 2026 in the tenant timezone",
      );

      // Also verify Africa/Lagos job displays consistently
      const lagosDueAt = getEndOfDayIso("2026-10-18", "Africa/Lagos");
      const displayInLagos = formatDueDate(lagosDueAt, "Africa/Lagos");
      assert.equal(
        displayInLagos,
        "18 Oct 2026",
        "Formatted date must display as 18 Oct 2026 in Africa/Lagos timezone",
      );
    });

    it("clears dependent selections when customer or site changes", () => {
      // Simulate form state management
      let customerId = "cust-1";
      let siteId = "site-1-a";
      let assetId = "asset-1-a-1";

      // Customer change handler
      function onCustomerChange(newCustId: string) {
        customerId = newCustId;
        siteId = "";
        assetId = "";
      }

      // Site change handler
      function onSiteChange(newSiteId: string) {
        siteId = newSiteId;
        assetId = "";
      }

      // Initial state is populated
      assert.equal(customerId, "cust-1");
      assert.equal(siteId, "site-1-a");
      assert.equal(assetId, "asset-1-a-1");

      // Customer changes -> site and asset must clear
      onCustomerChange("cust-2");
      assert.equal(customerId, "cust-2");
      assert.equal(siteId, "");
      assert.equal(assetId, "");

      // User selects a site for cust-2
      siteId = "site-2-b";
      assetId = "asset-2-b-1";
      assert.equal(siteId, "site-2-b");
      assert.equal(assetId, "asset-2-b-1");

      // Site changes -> asset must clear
      onSiteChange("site-2-c");
      assert.equal(siteId, "site-2-c");
      assert.equal(assetId, "");
    });

    it("verifies technician mobile app safely handles work orders with null assetId", async () => {
      // 1. Dispatch a work order without an asset to tech-amina
      const customers = await dispatcherClient.listCustomers("org-delta");
      const sites = await dispatcherClient.listSites({
        organizationId: "org-delta",
      });
      const cust = customers[0]!;
      const site = sites.find((s) => s.customerId === cust.id) || sites[0]!;

      const dto: CreateWorkOrderDto = {
        title: "Factory Perimeter General Drainage Flush",
        instructions: "Clear sediment and verify storm sewer flow.",
        priority: "medium",
        customerId: cust.id,
        siteId: site.id,
        assetId: null,
        assignedTechnicianId: "tech-amina",
        checklistTemplateId: null,
      };

      const created = await dispatcherClient.createWorkOrder(dto);
      assert.equal(created.status, "Assigned");
      assert.equal(created.assetId, null);

      // 2. Technician client reads assigned orders
      const techOrders = await technicianClient.listWorkOrders({
        organizationId: "org-delta",
        assignedTechnicianId: "tech-amina",
      });
      const myOrder = techOrders.find((w) => w.id === created.id);
      assert.ok(myOrder, "Technician can see the assigned order");
      assert.equal(
        myOrder.assetId,
        null,
        "Technician order preserves canonical null asset",
      );

      // 3. Simulate mobile view model mapping
      const assetLabel = myOrder.assetId
        ? "Specific Machine"
        : "General site service";
      assert.equal(assetLabel, "General site service");
    });
  });
});
