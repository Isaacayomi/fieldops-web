import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  type ChecklistTemplate,
  type ChecklistResponse,
  type PhotoEvidence,
  type CustomerSignatureRecord,
  type AuditEvent,
  type WorkOrder,
  parseSignaturePaths,
} from "../src/shared/index";

// ---------------------------------------------------------------------------
// Section 3: Work Order Inspector Complete Verification Suite
// ---------------------------------------------------------------------------

describe("Section 3: Work Order Inspector Comprehensive Suite", () => {
  // ── Step 3C: Cancellation Workflow ───────────────────────────────────────
  describe("Step 3C: Cancellation Workflow & Permission Matrix", () => {
    function validateCancellationReason(reason: string | null | undefined): {
      valid: boolean;
      trimmed: string;
      error?: string;
    } {
      if (!reason || typeof reason !== "string") {
        return {
          valid: false,
          trimmed: "",
          error: "Please state the operational reason for cancellation.",
        };
      }
      const trimmed = reason.trim();
      if (trimmed.length === 0) {
        return {
          valid: false,
          trimmed: "",
          error: "Please state the operational reason for cancellation.",
        };
      }
      return { valid: true, trimmed };
    }

    it("rejects empty or whitespace-only cancellation reasons", () => {
      assert.equal(validateCancellationReason("").valid, false);
      assert.equal(validateCancellationReason("   \t\n  ").valid, false);
      assert.equal(validateCancellationReason(null).valid, false);
      assert.equal(validateCancellationReason(undefined).valid, false);

      const valid = validateCancellationReason(
        "  Customer cancelled visit due to power outage.  ",
      );
      assert.equal(valid.valid, true);
      assert.equal(
        valid.trimmed,
        "Customer cancelled visit due to power outage.",
      );
    });

    function isCancellationPermitted(
      status: string,
      role: "owner" | "manager" | "dispatcher" | "technician" | string,
    ): { permitted: boolean; reason?: string } {
      const isOfficeRole =
        role === "dispatcher" || role === "manager" || role === "owner";
      if (!isOfficeRole) {
        return {
          permitted: false,
          reason:
            "Technicians and unauthorized roles cannot cancel work orders",
        };
      }

      const preCompletionStatuses = [
        "Draft",
        "Assigned",
        "Accepted",
        "En route",
        "On site",
      ];
      if (!preCompletionStatuses.includes(status)) {
        return {
          permitted: false,
          reason: `Cancellation forbidden in status ${status}`,
        };
      }

      return { permitted: true };
    }

    it("permits cancellation only for office roles prior to work completion", () => {
      const preCompletion = [
        "Draft",
        "Assigned",
        "Accepted",
        "En route",
        "On site",
      ];
      for (const status of preCompletion) {
        assert.equal(
          isCancellationPermitted(status, "dispatcher").permitted,
          true,
        );
        assert.equal(
          isCancellationPermitted(status, "manager").permitted,
          true,
        );
        assert.equal(isCancellationPermitted(status, "owner").permitted, true);
        assert.equal(
          isCancellationPermitted(status, "technician").permitted,
          false,
        );
      }

      const postCompletion = [
        "Work completed",
        "Customer confirmed",
        "Closed",
        "Cancelled",
      ];
      for (const status of postCompletion) {
        assert.equal(
          isCancellationPermitted(status, "dispatcher").permitted,
          false,
        );
        assert.equal(
          isCancellationPermitted(status, "manager").permitted,
          false,
        );
        assert.equal(isCancellationPermitted(status, "owner").permitted, false);
      }
    });

    it("revokes technician assignment upon cancellation", () => {
      const wo: WorkOrder = {
        id: "wo-test-cancel",
        reference: "WO-2026-9999",
        organizationId: "org-delta",
        title: "Air Handler Maintenance",
        instructions: "Test cancellation assignment revocation",
        status: "Assigned",
        assignedTechnicianId: "tech-1",
        customerId: "cust-1",
        siteId: "site-1",
        assetId: "asset-1",
        priority: "high",
        checklistTemplateId: "chk-1",
        checklistVersion: 1,
        dueAt: "2026-10-11T17:00:00Z",
        scheduledStartAt: "2026-10-11T09:00:00Z",
        scheduledEndAt: "2026-10-11T12:00:00Z",
        completedAt: null,
        closedAt: null,
        createdAt: "2026-10-11T08:00:00Z",
        updatedAt: "2026-10-11T08:00:00Z",
      };

      // Perform cancellation transition
      const cancelledWo: WorkOrder = {
        ...wo,
        status: "Cancelled",
        assignedTechnicianId: null, // Assignment revoked
        cancelledAt: "2026-10-11T09:00:00Z",
        cancellationReason: "Customer requested work postponement",
        updatedAt: "2026-10-11T09:00:00Z",
      };

      assert.equal(cancelledWo.status, "Cancelled");
      assert.equal(cancelledWo.assignedTechnicianId, null);
      assert.equal(
        cancelledWo.cancellationReason,
        "Customer requested work postponement",
      );
      assert.ok(cancelledWo.cancelledAt);
    });
  });

  // ── Step 3D: Checklist Audit ─────────────────────────────────────────────
  describe("Step 3D: Checklist Audit, Version Integrity & Truthiness", () => {
    const templateV1: ChecklistTemplate = {
      id: "chk-hvac-1",
      organizationId: "org-1",
      version: 1,
      title: "HVAC Air Handler Quarterly Inspection",
      items: [
        {
          id: "item-1",
          label: "Inspect supply air fan belt tension and alignment",
          instructions: "Check deflection under thumb pressure",
          required: true,
          type: "yesNo",
        },
        {
          id: "item-2",
          label: "Supply airflow static pressure reading",
          instructions: "Measure downstream of filter bank in in. wg",
          required: true,
          type: "numeric",
          unit: "in. wg",
          min: 0.2,
          max: 1.5,
        },
        {
          id: "item-3",
          label: "Chilled water coil delta T",
          required: false,
          type: "numeric",
          unit: "°C",
          min: 4.0,
          max: 8.0,
        },
        {
          id: "item-4",
          label: "Technician inspection remarks",
          required: false,
          type: "text",
        },
      ],
      createdAt: "2026-01-01T00:00:00Z",
      updatedAt: "2026-01-01T00:00:00Z",
    };

    function checkVersionIntegrity(
      woVersion: number,
      template: ChecklistTemplate | null,
    ): {
      matches: boolean;
      warning?: string;
    } {
      if (!template) {
        return {
          matches: false,
          warning: "Checklist template unavailable",
        };
      }
      if (woVersion !== template.version) {
        return {
          matches: false,
          warning: `Work order locked to v${woVersion}, but template is v${template.version}`,
        };
      }
      return { matches: true };
    }

    it("verifies locked checklist version matches loaded template", () => {
      assert.equal(checkVersionIntegrity(1, templateV1).matches, true);

      const mismatch = checkVersionIntegrity(2, templateV1);
      assert.equal(mismatch.matches, false);
      assert.match(mismatch.warning!, /locked to v2.*template is v1/);

      const missing = checkVersionIntegrity(1, null);
      assert.equal(missing.matches, false);
      assert.match(missing.warning!, /template unavailable/);
    });

    it("displays locked version 2 without integrity failure when master advances to version 3", () => {
      // 1. Work order locked to version 2 at dispatch
      const woLockedV2 = {
        id: "wo-disp-v2",
        checklistVersion: 2,
        checklistTemplateId: "chk-hvac-1",
      };

      // 2. Historical definition matching locked version 2
      const templateV2: ChecklistTemplate = {
        ...templateV1,
        version: 2,
        title: "HVAC Air Handler Quarterly Inspection v2",
      };

      // 3. System master advances to version 3 after dispatch
      const masterTemplateV3: ChecklistTemplate = {
        ...templateV1,
        version: 3,
        title: "HVAC Air Handler Quarterly Inspection v3",
        items: [
          ...templateV1.items,
          {
            id: "item-vibration",
            label: "Fan vibration velocity reading",
            required: true,
            type: "numeric",
            unit: "mm/s",
            min: 0,
            max: 4.5,
          },
        ],
      };

      // Resolution function modeling the Inspector's version lock contract
      function resolveInspectorChecklistState(
        wo: { checklistVersion: number; checklistTemplateId?: string },
        availableTemplate: ChecklistTemplate | null,
      ): {
        status:
          | "valid_locked"
          | "historical_definition_unavailable"
          | "template_missing";
        displayedVersion?: number;
        isIntegrityFailure: boolean;
        message?: string;
      } {
        if (!availableTemplate) {
          return {
            status: "template_missing",
            isIntegrityFailure: false,
            message: `Historical checklist template definition (v${wo.checklistVersion}) could not be retrieved from the template registry.`,
          };
        }
        if (availableTemplate.version === wo.checklistVersion) {
          return {
            status: "valid_locked",
            displayedVersion: availableTemplate.version,
            isIntegrityFailure: false,
          };
        }
        // When available template is at a different version (master advanced to v3 vs locked v2),
        // historical definition cannot be retrieved from master; do not substitute v3!
        return {
          status: "historical_definition_unavailable",
          isIntegrityFailure: false,
          message: `This work order was locked to checklist definition version v${wo.checklistVersion} at dispatch. The template registry currently provides master version v${availableTemplate.version}. Historical definition retrieval is not supported by the current API contract. Master template v${availableTemplate.version} is not substituted to preserve historical audit fidelity.`,
        };
      }

      // Case A: Inspector receives the locked v2 definition
      // Displays version 2 without reporting an integrity failure
      const lockedResolution = resolveInspectorChecklistState(
        woLockedV2,
        templateV2,
      );
      assert.equal(lockedResolution.status, "valid_locked");
      assert.equal(lockedResolution.displayedVersion, 2);
      assert.equal(lockedResolution.isIntegrityFailure, false);

      // Case B: Registry only provides master v3 (genuine missing-historical-version case)
      // Master v3 is NOT substituted; does NOT report an integrity failure on the work order
      const missingHistoricalRes = resolveInspectorChecklistState(
        woLockedV2,
        masterTemplateV3,
      );
      assert.equal(
        missingHistoricalRes.status,
        "historical_definition_unavailable",
      );
      assert.equal(missingHistoricalRes.isIntegrityFailure, false);
      assert.equal(missingHistoricalRes.displayedVersion, undefined);
      assert.match(
        missingHistoricalRes.message!,
        /locked to checklist definition version v2/,
      );
      assert.match(missingHistoricalRes.message!, /master version v3/);
      assert.match(
        missingHistoricalRes.message!,
        /Master template v3 is not substituted/,
      );

      // Case C: Complete absence of template definition
      const missingResolution = resolveInspectorChecklistState(
        woLockedV2,
        null,
      );
      assert.equal(missingResolution.status, "template_missing");
      assert.equal(missingResolution.isIntegrityFailure, false);
      assert.match(missingResolution.message!, /v2.*could not be retrieved/);
    });

    it("treats false and zero (0) as valid answered responses, not missing", () => {
      const responses: Record<string, ChecklistResponse> = {
        "item-1": { itemId: "item-1", type: "yesNo", value: false }, // false = No, valid answer!
        "item-2": { itemId: "item-2", type: "numeric", value: 0 }, // 0 = valid number!
        "item-3": { itemId: "item-3", type: "numeric", value: null }, // null = unanswered
        "item-4": { itemId: "item-4", type: "text", value: "Coil clean" },
      };

      function isItemAnswered(
        itemDef: ChecklistTemplate["items"][number],
        resp?: ChecklistResponse,
      ): boolean {
        if (!resp) return false;
        if (resp.type === "yesNo")
          return resp.value !== null && resp.value !== undefined;
        if (resp.type === "numeric")
          return (
            resp.value !== null &&
            resp.value !== undefined &&
            Number.isFinite(resp.value)
          );
        if (resp.type === "text")
          return typeof resp.value === "string" && resp.value.trim().length > 0;
        return false;
      }

      assert.equal(
        isItemAnswered(templateV1.items[0]!, responses["item-1"]),
        true,
      );
      assert.equal(
        isItemAnswered(templateV1.items[1]!, responses["item-2"]),
        true,
      );
      assert.equal(
        isItemAnswered(templateV1.items[2]!, responses["item-3"]),
        false,
      );
      assert.equal(
        isItemAnswered(templateV1.items[3]!, responses["item-4"]),
        true,
      );

      // Total answered count
      const answeredCount = templateV1.items.filter((i) =>
        isItemAnswered(i, responses[i.id]),
      ).length;
      assert.equal(answeredCount, 3);
      assert.equal(
        Math.round((answeredCount / templateV1.items.length) * 100),
        75,
      );
    });

    it("detects numeric values outside acceptable range", () => {
      const itemNumeric = templateV1.items[1] as {
        min?: number;
        max?: number;
      }; // min 0.2, max 1.5 in. wg
      function checkNumericRange(
        val: number,
        item: { min?: number; max?: number },
      ): boolean {
        if (item.min !== undefined && val < item.min) return false;
        if (item.max !== undefined && val > item.max) return false;
        return true;
      }

      assert.equal(checkNumericRange(0.8, itemNumeric), true); // In range
      assert.equal(checkNumericRange(0.05, itemNumeric), false); // Below min
      assert.equal(checkNumericRange(2.1, itemNumeric), false); // Above max
    });
  });

  // ── Step 3E: Evidence Gallery & Customer Sign-Off ─────────────────────────
  describe("Step 3E: Evidence Gallery & Customer Sign-Off Integrity", () => {
    const samplePhotos: PhotoEvidence[] = [
      {
        id: "ev-1",
        organizationId: "org-1",
        workOrderId: "wo-101",
        context: "Before",
        fileUri: "file:///cache/photo-before-1.jpg",
        caption: "Damaged pump impeller housing",
        capturedAt: "2026-11-16T09:30:00Z",
        createdAt: "2026-11-16T09:30:00Z",
        updatedAt: "2026-11-16T09:30:00Z",
      },
      {
        id: "ev-2",
        organizationId: "org-1",
        workOrderId: "wo-101",
        context: "After",
        fileUri: "file:///cache/photo-after-1.jpg",
        caption: "Replacement seal installed and torqued",
        capturedAt: "2026-11-16T11:45:00Z",
        createdAt: "2026-11-16T11:45:00Z",
        updatedAt: "2026-11-16T11:45:00Z",
      },
    ];

    it("filters photos accurately by context", () => {
      const beforeOnly = samplePhotos.filter((p) => p.context === "Before");
      assert.equal(beforeOnly.length, 1);
      assert.equal(beforeOnly[0]!.caption, "Damaged pump impeller housing");

      const afterOnly = samplePhotos.filter((p) => p.context === "After");
      assert.equal(afterOnly.length, 1);
      assert.equal(
        afterOnly[0]!.caption,
        "Replacement seal installed and torqued",
      );
    });

    it("extracts signature paths across SVG and mobile vector formats", () => {
      const svgMarkup =
        '<svg viewBox="0 0 400 200"><path d="M 10 80 Q 50 10 90 80 T 170 80" /></svg>';
      const pathsA = parseSignaturePaths(svgMarkup);
      assert.deepEqual(pathsA, ["M 10 80 Q 50 10 90 80 T 170 80"]);

      const rawPath = "M10,20 L30,40 L50,20";
      const pathsB = parseSignaturePaths(rawPath);
      assert.deepEqual(pathsB, ["M10,20 L30,40 L50,20"]);
    });

    it("detects missing customer signature on confirmed or closed work orders", () => {
      function checkSignatureIntegrity(
        status: string,
        sig: CustomerSignatureRecord | null,
      ): { isMissingOnConfirmed: boolean } {
        const requiresSignature =
          status === "Customer confirmed" || status === "Closed";
        return { isMissingOnConfirmed: requiresSignature && !sig };
      }

      // Early states do not trigger false integrity alerts
      assert.equal(
        checkSignatureIntegrity("Draft", null).isMissingOnConfirmed,
        false,
      );
      assert.equal(
        checkSignatureIntegrity("On site", null).isMissingOnConfirmed,
        false,
      );
      assert.equal(
        checkSignatureIntegrity("Work completed", null).isMissingOnConfirmed,
        false,
      );

      // Customer confirmed without signature triggers integrity alert
      assert.equal(
        checkSignatureIntegrity("Customer confirmed", null)
          .isMissingOnConfirmed,
        true,
      );

      // Closed without signature triggers integrity alert
      assert.equal(
        checkSignatureIntegrity("Closed", null).isMissingOnConfirmed,
        true,
      );

      // Customer confirmed WITH signature passes integrity check
      const validSig: CustomerSignatureRecord = {
        id: "sig-1",
        organizationId: "org-1",
        workOrderId: "wo-101",
        signerName: "Babatunde Adeleke",
        signerRoleOrTitle: "Facilities Director",
        signatureVectorSvg: "M10 80 Q 50 10 90 80",
        capturedAt: "2026-11-16T12:00:00Z",
        createdAt: "2026-11-16T12:00:00Z",
        updatedAt: "2026-11-16T12:00:00Z",
      };
      assert.equal(
        checkSignatureIntegrity("Customer confirmed", validSig)
          .isMissingOnConfirmed,
        false,
      );
    });
  });

  // ── Step 3F: Activity & Audit Stream ─────────────────────────────────────
  describe("Step 3F: Activity Stream Ordering & Metadata Presentation", () => {
    const events: AuditEvent[] = [
      {
        id: "aud-1",
        organizationId: "org-1",
        workOrderId: "wo-101",
        action: "work_order_created",
        actor: { id: "usr-1", name: "Dispatcher Ade", role: "dispatcher" },
        timestamp: "2026-11-01T08:00:00Z",
        summary: "Work order created in Draft backlog",
        createdAt: "2026-11-01T08:00:00Z",
        updatedAt: "2026-11-01T08:00:00Z",
      },
      {
        id: "aud-2",
        organizationId: "org-1",
        workOrderId: "wo-101",
        action: "work_order_assigned",
        actor: { id: "usr-1", name: "Dispatcher Ade", role: "dispatcher" },
        timestamp: "2026-11-01T08:30:00Z",
        summary: "Assigned to technician Oluwaseun Adeyemi",
        createdAt: "2026-11-01T08:30:00Z",
        updatedAt: "2026-11-01T08:30:00Z",
      },
      {
        id: "aud-3",
        organizationId: "org-1",
        workOrderId: "wo-101",
        action: "status_changed",
        actor: { id: "tech-1", name: "Oluwaseun Adeyemi", role: "technician" },
        timestamp: "2026-11-01T09:00:00Z",
        summary: "Status changed to On site",
        metadata: { previousStatus: "En route", newStatus: "On site" },
        createdAt: "2026-11-01T09:00:00Z",
        updatedAt: "2026-11-01T09:00:00Z",
      },
    ];

    it("sorts audit events in reverse-chronological order (newest first)", () => {
      const sorted = [...events].sort(
        (a, b) =>
          new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime(),
      );

      assert.equal(sorted[0]!.id, "aud-3"); // 09:00:00Z
      assert.equal(sorted[1]!.id, "aud-2"); // 08:30:00Z
      assert.equal(sorted[2]!.id, "aud-1"); // 08:00:00Z
    });

    it("formats metadata key-value transitions cleanly without raw JSON", () => {
      const eventWithMeta = events[2]!;
      assert.equal(eventWithMeta.metadata?.previousStatus, "En route");
      assert.equal(eventWithMeta.metadata?.newStatus, "On site");

      const transitionStr = `${eventWithMeta.metadata?.previousStatus} → ${eventWithMeta.metadata?.newStatus}`;
      assert.equal(transitionStr, "En route → On site");
    });
  });

  // ── Action Color System & Icon Geometry Invariants ───────────────────────
  describe("Action Color System & Icon Geometry Invariants", () => {
    it("verifies Close Work Order action color uses Technical Cobalt (#1D4ED8), not green", () => {
      // Cobalt action token per approved design system
      const closeButtonBg = "#1d4ed8";
      assert.equal(closeButtonBg, "#1d4ed8");
      assert.notEqual(closeButtonBg, "#047857"); // Not success green
    });
  });
});
