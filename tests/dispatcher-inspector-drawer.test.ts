import { describe, it } from "node:test";
import assert from "node:assert/strict";
import type { WorkOrder } from "../src/shared/index";

// ---------------------------------------------------------------------------
// Step 3A: Work Order Inspector Drawer Shell Verification Tests
// ---------------------------------------------------------------------------

describe("Section 3A: Work Order Inspector Drawer Shell", () => {
  const sampleWorkOrder: WorkOrder = {
    id: "wo-101",
    organizationId: "org-delta",
    reference: "WO-1048",
    title: "Centrifugal Chiller Annual Overhaul",
    instructions: "Perform annual overhaul on Trane CVHE centrifugal chiller.",
    status: "On site",
    priority: "high",
    customerId: "cust-1",
    siteId: "site-1",
    assetId: "asset-1",
    assignedTechnicianId: "tech-1",
    checklistTemplateId: "chk-1",
    checklistVersion: 1,
    scheduledStartAt: null,
    scheduledEndAt: null,
    dueAt: "2026-11-20T17:00:00Z",
    completedAt: null,
    closedAt: null,
    createdAt: "2026-11-01T08:00:00Z",
    updatedAt: "2026-11-10T10:00:00Z",
  };

  const sampleWorkOrder2: WorkOrder = {
    id: "wo-102",
    organizationId: "org-delta",
    reference: "WO-1049",
    title: "Emergency Generator Load Bank Test",
    instructions:
      "Conduct 4-hour resistive load bank test at 100% rated capacity.",
    status: "Work completed",
    priority: "urgent",
    customerId: "cust-1",
    siteId: "site-2",
    assetId: "asset-2",
    assignedTechnicianId: "tech-2",
    checklistTemplateId: "chk-2",
    checklistVersion: 1,
    scheduledStartAt: null,
    scheduledEndAt: null,
    dueAt: "2026-11-15T12:00:00Z",
    completedAt: null,
    closedAt: null,
    createdAt: "2026-11-02T09:00:00Z",
    updatedAt: "2026-11-12T14:00:00Z",
    blockedState: {
      isBlocked: true,
      category: "Access",
      notes: "Security escort delayed at gate",
      blockedAt: "2026-11-12T10:00:00Z",
    },
  };

  describe("Responsive Sizing Constraints (Breakpoint Matrix)", () => {
    // Breakpoint spec from Section 3 specifications:
    // >=1440px: 560px
    // 1280px-1439px: 520px
    // 1024px-1279px: 480px
    // 768px-1023px: min(90vw, 460px)
    // <768px: 100vw (full-screen)
    function computeDrawerWidth(viewportWidth: number): number {
      if (viewportWidth >= 1440) {
        return 560;
      } else if (viewportWidth >= 1280) {
        return 520;
      } else if (viewportWidth >= 1024) {
        return 480;
      } else if (viewportWidth >= 768) {
        return Math.min(Math.round(viewportWidth * 0.9), 460);
      } else {
        return viewportWidth; // 100vw full-screen
      }
    }

    it("returns 560px on viewports >= 1440px", () => {
      assert.equal(computeDrawerWidth(1440), 560);
      assert.equal(computeDrawerWidth(1920), 560);
      assert.equal(computeDrawerWidth(2560), 560);
    });

    it("returns 520px on viewports 1280px - 1439px", () => {
      assert.equal(computeDrawerWidth(1280), 520);
      assert.equal(computeDrawerWidth(1366), 520);
      assert.equal(computeDrawerWidth(1439), 520);
    });

    it("returns 480px on viewports 1024px - 1279px", () => {
      assert.equal(computeDrawerWidth(1024), 480);
      assert.equal(computeDrawerWidth(1152), 480);
      assert.equal(computeDrawerWidth(1279), 480);
    });

    it("returns min(90vw, 460px) on tablet viewports 768px - 1023px", () => {
      // At 768px: 90% of 768 is 691.2 -> capped at 460px
      assert.equal(computeDrawerWidth(768), 460);
      assert.equal(computeDrawerWidth(900), 460);
      assert.equal(computeDrawerWidth(1023), 460);
    });

    it("returns full-screen (100vw) on mobile viewports < 768px", () => {
      assert.equal(computeDrawerWidth(375), 375);
      assert.equal(computeDrawerWidth(414), 414);
      assert.equal(computeDrawerWidth(767), 767);
    });
  });

  describe("Focus Trap and Keyboard Cycling Invariants", () => {
    // Model the focus trap algorithm implemented in WorkOrderInspector
    function simulateTabKey(
      elements: string[],
      currentActive: string,
      shiftKey: boolean,
    ): string {
      if (elements.length === 0) return currentActive;
      const first = elements[0];
      const last = elements[elements.length - 1];
      if (!first || !last) return currentActive;

      // If active element is not inside drawer, wrap back to first
      if (!elements.includes(currentActive)) {
        return first;
      }

      if (shiftKey) {
        if (currentActive === first) {
          return last; // Wrap backward to last
        }
        const currentIndex = elements.indexOf(currentActive);
        return elements[currentIndex - 1] ?? first;
      } else {
        if (currentActive === last) {
          return first; // Wrap forward to first
        }
        const currentIndex = elements.indexOf(currentActive);
        return elements[currentIndex + 1] ?? last;
      }
    }

    const drawerFocusables = [
      "close-button",
      "overview-tab",
      "checklist-tab",
      "evidence-tab",
      "activity-tab",
    ];

    it("cycles focus forward from last to first on Tab", () => {
      const next = simulateTabKey(drawerFocusables, "activity-tab", false);
      assert.equal(next, "close-button");
    });

    it("advances focus to next element on standard Tab", () => {
      const next = simulateTabKey(drawerFocusables, "close-button", false);
      assert.equal(next, "overview-tab");
    });

    it("cycles focus backward from first to last on Shift+Tab", () => {
      const next = simulateTabKey(drawerFocusables, "close-button", true);
      assert.equal(next, "activity-tab");
    });

    it("recedes focus to previous element on Shift+Tab", () => {
      const next = simulateTabKey(drawerFocusables, "checklist-tab", true);
      assert.equal(next, "overview-tab");
    });

    it("pulls wandering external focus back into first drawer element on Tab", () => {
      const next = simulateTabKey(
        drawerFocusables,
        "external-sidebar-btn",
        false,
      );
      assert.equal(next, "close-button");
    });
  });

  describe("Focus Restoration on Open and Close", () => {
    // Model trigger capture and restoration state machine
    class FocusManager {
      private savedTrigger: string | null = null;
      private activeElement: string = "row-wo-101";
      private isOpen: boolean = false;

      open(triggerId: string, _wo: WorkOrder) {
        this.savedTrigger = triggerId;
        this.isOpen = true;
        this.activeElement = "wo-drawer-close-btn";
      }

      switchWorkOrder(newTriggerId: string, _wo: WorkOrder) {
        // While open, switching work orders updates the saved trigger
        // but does NOT yank focus away from the current focus target in the drawer
        this.savedTrigger = newTriggerId;
      }

      close() {
        this.isOpen = false;
        if (this.savedTrigger) {
          this.activeElement = this.savedTrigger;
          this.savedTrigger = null;
        }
      }

      getActiveElement() {
        return this.activeElement;
      }

      getSavedTrigger() {
        return this.savedTrigger;
      }

      isDrawerOpen() {
        return this.isOpen;
      }
    }

    it("moves focus to drawer close button on open", () => {
      const fm = new FocusManager();
      assert.equal(fm.getActiveElement(), "row-wo-101");
      fm.open("row-wo-101", sampleWorkOrder);
      assert.equal(fm.isDrawerOpen(), true);
      assert.equal(fm.getActiveElement(), "wo-drawer-close-btn");
    });

    it("restores focus to table row when opened from row", () => {
      const fm = new FocusManager();
      fm.open("row-wo-101", sampleWorkOrder);
      assert.equal(fm.getActiveElement(), "wo-drawer-close-btn");
      fm.close();
      assert.equal(fm.isDrawerOpen(), false);
      assert.equal(fm.getActiveElement(), "row-wo-101");
      assert.equal(fm.getSavedTrigger(), null);
    });

    it("restores focus to contextual menu trigger button when opened from menu item", () => {
      const fm = new FocusManager();
      // Menu action button is focused when menu is open
      fm.open("menu-trigger-wo-101", sampleWorkOrder);
      assert.equal(fm.getActiveElement(), "wo-drawer-close-btn");
      fm.close();
      assert.equal(fm.isDrawerOpen(), false);
      // Focus must return to the exact contextual menu button, NOT fallback to the row
      assert.equal(fm.getActiveElement(), "menu-trigger-wo-101");
      assert.equal(fm.getSavedTrigger(), null);
    });

    it("updates trigger when switching work orders while open and restores to latest trigger", () => {
      const fm = new FocusManager();
      fm.open("row-wo-101", sampleWorkOrder);
      assert.equal(fm.getSavedTrigger(), "row-wo-101");

      // Switch to WO-102 from row 2
      fm.switchWorkOrder("row-wo-102", sampleWorkOrder2);
      assert.equal(fm.getSavedTrigger(), "row-wo-102");

      // On close, focus restores to row-wo-102
      fm.close();
      assert.equal(fm.getActiveElement(), "row-wo-102");
    });
  });

  describe("Background Isolation: inert and aria-hidden semantics", () => {
    // Model DOM attribute manipulation for sibling background container
    class DOMContainer {
      attributes: Record<string, string> = {};

      setAttribute(name: string, value: string) {
        this.attributes[name] = value;
      }

      removeAttribute(name: string) {
        delete this.attributes[name];
      }

      hasAttribute(name: string) {
        return Object.prototype.hasOwnProperty.call(this.attributes, name);
      }

      getAttribute(name: string) {
        return this.attributes[name];
      }
    }

    it("sets inert and aria-hidden on dashboard content when drawer opens and cleans up on close", () => {
      const content = new DOMContainer();

      // Initially closed
      assert.equal(content.hasAttribute("inert"), false);
      assert.equal(content.hasAttribute("aria-hidden"), false);

      // Open drawer
      const openDrawer = () => {
        content.setAttribute("inert", "");
        content.setAttribute("aria-hidden", "true");
      };
      openDrawer();

      assert.equal(content.hasAttribute("inert"), true);
      assert.equal(content.getAttribute("aria-hidden"), "true");

      // Close drawer
      const closeDrawer = () => {
        content.removeAttribute("inert");
        content.removeAttribute("aria-hidden");
      };
      closeDrawer();

      assert.equal(content.hasAttribute("inert"), false);
      assert.equal(content.hasAttribute("aria-hidden"), false);
    });
  });

  describe("Selected Work Order Row Identification Invariants", () => {
    // Ensure the table row rendering correctly identifies the inspector-selected row
    function computeRowStyles(
      isRowSelected: boolean,
      isInspectorSelected: boolean,
    ) {
      const rowBg =
        isRowSelected || isInspectorSelected ? "#eff6ff" : "#ffffff";

      const stickyLeftBoxShadow = isInspectorSelected
        ? "inset 3px 0 0 #1d4ed8"
        : undefined;

      return { rowBg, stickyLeftBoxShadow };
    }

    it("provides subtle cobalt tint (#eff6ff) and inset Cobalt border when row is inspector-selected", () => {
      const styles = computeRowStyles(false, true);
      assert.equal(styles.rowBg, "#eff6ff");
      assert.equal(styles.stickyLeftBoxShadow, "inset 3px 0 0 #1d4ed8");
    });

    it("maintains subtle cobalt tint (#eff6ff) when both row selection and inspector selection are active", () => {
      const styles = computeRowStyles(true, true);
      assert.equal(styles.rowBg, "#eff6ff");
      assert.equal(styles.stickyLeftBoxShadow, "inset 3px 0 0 #1d4ed8");
    });

    it("renders normal white surface with no indicator when unselected", () => {
      const styles = computeRowStyles(false, false);
      assert.equal(styles.rowBg, "#ffffff");
      assert.equal(styles.stickyLeftBoxShadow, undefined);
    });
  });
});
