"use client";

/**
 * WorkOrderInspector — Section 3 Complete: Work Order Inspector
 *
 * Implements:
 * - Step 3A: Drawer Shell & Focus Trap
 *     - Dialog semantics: role="dialog", aria-modal="true", aria-labelledby, aria-describedby
 *     - Focus trap on Tab/Shift+Tab, focus moved to close button on open, restored on close
 *     - Responsive sizing matrix:
 *         >=1440px: 560px
 *         1280px-1439px: 520px
 *         1024px-1279px: 480px
 *         768px-1023px: min(90vw, 460px)
 *         <768px: 100vw (full-screen mobile)
 *     - Reduced motion support via prefers-reduced-motion: reduce
 * - Step 3B: Overview Tab & Lifecycle Actions
 *     - Complete entity mapping (Customer, Site, Asset, Technician)
 *     - Honest handling of missing data
 *     - Operational exception banner for blocked states
 *     - Section 3 RBAC lifecycle actions (Assign/Reassign, Close Work Order in Technical Cobalt #1D4ED8)
 * - Step 3C: Cancellation Workflow
 *     - Modal dialog with mandatory trimmed cancellation reason
 *     - Enforces permitted roles (Dispatcher/Manager/Owner) and pre-completion statuses
 * - Step 3D: Checklist Audit Tab
 *     - Version lock integrity check between work order checklistVersion and template version
 *     - Complete items breakdown (Yes/No, numeric, text)
 *     - Zero (0) and false treated as valid answered responses
 *     - Completion progress bar and counts
 * - Step 3E: Evidence Gallery & Customer Sign-Off Tab
 *     - Grouped Before/After photo gallery with thumbnails, timestamps, and captions
 *     - Accessible high-resolution image lightbox with keyboard navigation and Escape dismissal
 *     - Vector customer signature rendering via parseSignaturePaths
 *     - Missing customer signature integrity warning on confirmed/closed work orders
 * - Step 3F: Activity & Audit History Tab
 *     - Reverse-chronological timeline (newest-first)
 *     - Actor identification, role badges, and formatted metadata (no raw JSON)
 * - Industrial Precision polish: Zero emojis, clean inline Lucide SVG icons throughout
 */

import React, {
  useEffect,
  useRef,
  useCallback,
  useState,
  type ReactNode,
} from "react";
import {
  type WorkOrder,
  type Technician,
  type Customer,
  type Site,
  type Asset,
  type AuditEvent,
  type PhotoEvidence,
  type CustomerSignatureRecord,
  type ChecklistTemplate,
  type ChecklistResponse,
  parseSignaturePaths,
} from "@fieldops/shared";

// ---------------------------------------------------------------------------
// Focus-trap helpers
// ---------------------------------------------------------------------------

const FOCUSABLE_SELECTOR = [
  "a[href]",
  "button:not([disabled])",
  "input:not([disabled])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  '[tabindex]:not([tabindex="-1"])',
].join(",");

function getFocusableElements(container: HTMLElement): HTMLElement[] {
  return Array.from(
    container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
  ).filter(
    (el) =>
      el.offsetParent !== null || el.offsetWidth > 0 || el.offsetHeight > 0,
  );
}

// ---------------------------------------------------------------------------
// Date & Time formatting helpers
// ---------------------------------------------------------------------------

function formatDueDate(
  isoString: string | null | undefined,
  timeZone: string = "Africa/Lagos",
): string {
  if (!isoString) return "—";
  try {
    const d = new Date(isoString);
    if (isNaN(d.getTime())) return "—";
    return d.toLocaleDateString("en-GB", {
      timeZone: timeZone || "Africa/Lagos",
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  } catch {
    return "—";
  }
}

function formatDateTime(
  isoString: string | null | undefined,
  timeZone: string = "Africa/Lagos",
): string {
  if (!isoString) return "—";
  try {
    const d = new Date(isoString);
    if (isNaN(d.getTime())) return "—";
    return d.toLocaleDateString("en-GB", {
      timeZone: timeZone || "Africa/Lagos",
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "—";
  }
}

// ---------------------------------------------------------------------------
// Inline Lucide SVG Icons (Zero external icon dependencies, strict Industrial Precision)
// ---------------------------------------------------------------------------

interface IconProps {
  size?: number;
  style?: React.CSSProperties;
  className?: string;
}

function IconWrapper({
  children,
  size = 16,
  style,
  className,
}: {
  children: React.ReactNode;
  size?: number;
  style?: React.CSSProperties;
  className?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      style={{
        display: "inline-block",
        verticalAlign: "middle",
        flexShrink: 0,
        ...style,
      }}
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

function AlertTriangleIcon(props: IconProps) {
  return (
    <IconWrapper {...props}>
      <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
      <line x1="12" y1="9" x2="12" y2="13" />
      <line x1="12" y1="17" x2="12.01" y2="17" />
    </IconWrapper>
  );
}

function CalendarIcon(props: IconProps) {
  return (
    <IconWrapper {...props}>
      <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
      <line x1="16" y1="2" x2="16" y2="6" />
      <line x1="8" y1="2" x2="8" y2="6" />
      <line x1="3" y1="10" x2="21" y2="10" />
    </IconWrapper>
  );
}

function ClipboardListIcon(props: IconProps) {
  return (
    <IconWrapper {...props}>
      <rect x="8" y="2" width="8" height="4" rx="1" ry="1" />
      <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
      <path d="M12 11h4" />
      <path d="M12 16h4" />
      <path d="M8 11h.01" />
      <path d="M8 16h.01" />
    </IconWrapper>
  );
}

function UserIcon(props: IconProps) {
  return (
    <IconWrapper {...props}>
      <path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2" />
      <circle cx="12" cy="7" r="4" />
    </IconWrapper>
  );
}

function UserMinusIcon(props: IconProps) {
  return (
    <IconWrapper {...props}>
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <line x1="22" y1="11" x2="16" y2="11" />
    </IconWrapper>
  );
}

function MailIcon(props: IconProps) {
  return (
    <IconWrapper {...props}>
      <rect width="20" height="16" x="2" y="4" rx="2" />
      <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
    </IconWrapper>
  );
}

function PhoneIcon(props: IconProps) {
  return (
    <IconWrapper {...props}>
      <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
    </IconWrapper>
  );
}

function MapPinIcon(props: IconProps) {
  return (
    <IconWrapper {...props}>
      <path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0" />
      <circle cx="12" cy="10" r="3" />
    </IconWrapper>
  );
}

function KeyIcon(props: IconProps) {
  return (
    <IconWrapper {...props}>
      <circle cx="7.5" cy="15.5" r="5.5" />
      <path d="m21 2-9.6 9.6" />
      <path d="m15.5 7.5 3 3L22 7l-3-3" />
    </IconWrapper>
  );
}

function CheckCircleIcon(props: IconProps) {
  return (
    <IconWrapper {...props}>
      <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
      <polyline points="22 4 12 14.01 9 11.01" />
    </IconWrapper>
  );
}

function CheckIcon(props: IconProps) {
  return (
    <IconWrapper {...props}>
      <polyline points="20 6 9 17 4 12" />
    </IconWrapper>
  );
}

function CloseIcon(props: IconProps) {
  return (
    <IconWrapper {...props}>
      <line x1="18" y1="6" x2="6" y2="18" />
      <line x1="6" y1="6" x2="18" y2="18" />
    </IconWrapper>
  );
}

function LockIcon(props: IconProps) {
  return (
    <IconWrapper {...props}>
      <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
      <path d="M7 11V7a5 5 0 0 1 10 0v4" />
    </IconWrapper>
  );
}

function RotateIcon(props: IconProps) {
  return (
    <IconWrapper {...props}>
      <path d="M21 12a9 9 0 0 0-9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
      <path d="M3 3v5h5" />
      <path d="M3 12a9 9 0 0 0 9 9 9.75 9.75 0 0 0 6.74-2.74L21 16" />
      <path d="M16 16h5v5" />
    </IconWrapper>
  );
}

function BanIcon(props: IconProps) {
  return (
    <IconWrapper {...props}>
      <circle cx="12" cy="12" r="10" />
      <line x1="4.93" y1="4.93" x2="19.07" y2="19.07" />
    </IconWrapper>
  );
}

function ImageIcon(props: IconProps) {
  return (
    <IconWrapper {...props}>
      <rect width="18" height="18" x="3" y="3" rx="2" ry="2" />
      <circle cx="9" cy="9" r="2" />
      <path d="m21 15-3.086-3.086a2 2 0 0 0-2.828 0L6 21" />
    </IconWrapper>
  );
}

function PenToolIcon(props: IconProps) {
  return (
    <IconWrapper {...props}>
      <path d="m12 19 7-7 3 3-7 7-3-3z" />
      <path d="m18 13-1.5-7.5L2 2l3.5 14.5L13 18l5-5z" />
      <path d="m2 2 7.586 7.586" />
      <circle cx="11" cy="11" r="2" />
    </IconWrapper>
  );
}

function ClockIcon(props: IconProps) {
  return (
    <IconWrapper {...props}>
      <circle cx="12" cy="12" r="10" />
      <polyline points="12 6 12 12 16 14" />
    </IconWrapper>
  );
}

function ChevronRightIcon(props: IconProps) {
  return (
    <IconWrapper {...props}>
      <polyline points="9 18 15 12 9 6" />
    </IconWrapper>
  );
}

function ChevronLeftIcon(props: IconProps) {
  return (
    <IconWrapper {...props}>
      <polyline points="15 18 9 12 15 6" />
    </IconWrapper>
  );
}

function ShieldCheckIcon(props: IconProps) {
  return (
    <IconWrapper {...props}>
      <path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" />
      <path d="m9 12 2 2 4-4" />
    </IconWrapper>
  );
}

function FileTextIcon(props: IconProps) {
  return (
    <IconWrapper {...props}>
      <path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" />
      <path d="M14 2v4a2 2 0 0 0 2 2h4" />
      <path d="M10 9H8" />
      <path d="M16 13H8" />
      <path d="M16 17H8" />
    </IconWrapper>
  );
}

function InfoIcon(props: IconProps) {
  return (
    <IconWrapper {...props}>
      <circle cx="12" cy="12" r="10" />
      <line x1="12" y1="16" x2="12" y2="12" />
      <line x1="12" y1="8" x2="12.01" y2="8" />
    </IconWrapper>
  );
}

// ---------------------------------------------------------------------------
// Props & Tab Types
// ---------------------------------------------------------------------------

export type InspectorTab = "overview" | "checklist" | "evidence" | "activity";

export interface WorkOrderInspectorProps {
  /** The work order to display. `null` means the drawer is closed. */
  workOrder: WorkOrder | null;
  /** Called when the drawer should close. */
  onClose: () => void;
  /**
   * Ref to the element that triggered opening. Focus returns here on close
   * if the element is still in the DOM and is focusable.
   */
  triggerRef: React.RefObject<HTMLElement | null>;
  /** Resolved technicians list from API */
  technicians?: Technician[];
  /** Resolved customers list from API */
  customers?: Customer[];
  /** Resolved sites list from API */
  sites?: Site[];
  /** Resolved assets list from API */
  assets?: Asset[];
  /** Active user role (owner, manager, dispatcher, technician) */
  activeRole?: string;
  /** Callback to assign/reassign technician */
  onAssignTechnician?: (wo: WorkOrder, technicianId: string) => Promise<void>;
  /** Callback to unassign technician (reverting to Draft) */
  onUnassignTechnician?: (wo: WorkOrder) => Promise<void>;
  /** Callback to close work order (manager/owner only) */
  onCloseWorkOrder?: (wo: WorkOrder) => Promise<void>;
  /** Callback to cancel work order (Step 3C) */
  onCancelWorkOrder?: (wo: WorkOrder, reason: string) => Promise<void>;
  /** Checklist responses map (Step 3D) */
  checklistResponses?: Record<string, ChecklistResponse>;
  /** Checklist template definition (Step 3D) */
  checklistTemplate?: ChecklistTemplate | null;
  /** Checklist template error/mismatch description */
  checklistTemplateError?: string | null;
  /** Attached photographic evidence list (Step 3E) */
  photoEvidence?: PhotoEvidence[];
  /** Customer signature record (Step 3E) */
  signatureRecord?: CustomerSignatureRecord | null;
  /** Chronological audit event stream (Step 3F) */
  auditEvents?: AuditEvent[];
  /** Tab data loading state */
  isLoadingTabData?: boolean;
  /** Organization timezone for interpreting dates and timestamps */
  orgTimezone?: string;
  /** Custom children override */
  children?: ReactNode;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

const resolveFileUrl = (uri: string): string => {
  if (!uri) return "";
  if (
    uri.startsWith("http://") ||
    uri.startsWith("https://") ||
    uri.startsWith("data:")
  ) {
    return uri;
  }
  const base = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:4001";
  return `${base}${uri.startsWith("/") ? "" : "/"}${uri}`;
};

export function WorkOrderInspector({
  workOrder,
  onClose,
  triggerRef,
  technicians = [],
  customers = [],
  sites = [],
  assets = [],
  activeRole = "dispatcher",
  orgTimezone = "Africa/Lagos",
  onAssignTechnician,
  onUnassignTechnician,
  onCloseWorkOrder,
  onCancelWorkOrder,
  checklistResponses = {},
  checklistTemplate = null,
  checklistTemplateError = null,
  photoEvidence = [],
  signatureRecord = null,
  auditEvents = [],
  isLoadingTabData = false,
  children,
}: WorkOrderInspectorProps) {
  const isOpen = workOrder !== null;
  const drawerRef = useRef<HTMLElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const savedTriggerRef = useRef<HTMLElement | null>(null);
  const prevWorkOrderRef = useRef<WorkOrder | null>(null);

  // Inspector internal tab & action state
  const [activeTab, setActiveTab] = useState<InspectorTab>("overview");
  const [isAssigningMode, setIsAssigningMode] = useState(false);
  const [selectedTechId, setSelectedTechId] = useState(
    workOrder?.assignedTechnicianId || "",
  );
  const [actionLoading, setActionLoading] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  // Step 3C Cancellation modal state
  const [isCancelModalOpen, setIsCancelModalOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [cancelLoading, setCancelLoading] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);
  const cancelTextareaRef = useRef<HTMLTextAreaElement>(null);

  // Unassign technician modal state
  const [isUnassignModalOpen, setIsUnassignModalOpen] = useState(false);
  const [unassignLoading, setUnassignLoading] = useState(false);
  const [unassignError, setUnassignError] = useState<string | null>(null);

  // Step 3E Lightbox state
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [evidenceFilter, setEvidenceFilter] = useState<
    "all" | "Before" | "After"
  >("all");

  // Reset assignment and modal state when selected work order changes
  useEffect(() => {
    if (workOrder) {
      setSelectedTechId(workOrder.assignedTechnicianId || "");
      setIsAssigningMode(false);
      setActionError(null);
      setIsCancelModalOpen(false);
      setCancelReason("");
      setCancelError(null);
      setIsUnassignModalOpen(false);
      setUnassignLoading(false);
      setUnassignError(null);
      setLightboxIndex(null);
    }
  }, [workOrder?.id, workOrder?.assignedTechnicianId]);

  // ── Close handler ────────────────────────────────────────────────────────
  const handleClose = useCallback(() => {
    // 1. Immediately remove inert/aria-hidden so dashboard elements can receive focus
    const content = document.querySelector<HTMLElement>(
      "[data-wo-dashboard-content]",
    );
    content?.removeAttribute("inert");
    content?.removeAttribute("aria-hidden");
    document.body.style.overflow = "";

    // 2. Restore focus to initiating trigger element
    let trigger = savedTriggerRef.current;
    if (!trigger || !document.contains(trigger)) {
      const woId = workOrder?.id;
      trigger = woId
        ? document.querySelector<HTMLElement>(`[data-wo-id="${woId}"]`)
        : null;
    }

    if (
      trigger &&
      document.contains(trigger) &&
      typeof trigger.focus === "function"
    ) {
      trigger.focus();
    }
    savedTriggerRef.current = null;

    onClose();
  }, [onClose, workOrder]);

  // ── Track and update trigger reference ───────────────────────────────────
  useEffect(() => {
    if (workOrder) {
      if (triggerRef.current) {
        savedTriggerRef.current = triggerRef.current;
      }
    }
  }, [workOrder, triggerRef]);

  // ── Manage focus on open and close transitions ───────────────────────────
  useEffect(() => {
    const wasOpen = prevWorkOrderRef.current !== null;
    const isNowOpen = workOrder !== null;

    if (!wasOpen && isNowOpen) {
      // Transition: Closed -> Open. Move focus into drawer close button
      const raf = requestAnimationFrame(() => {
        closeButtonRef.current?.focus();
      });
      return () => cancelAnimationFrame(raf);
    } else if (wasOpen && !isNowOpen) {
      // Transition: Open -> Closed via external state change
      const content = document.querySelector<HTMLElement>(
        "[data-wo-dashboard-content]",
      );
      content?.removeAttribute("inert");
      content?.removeAttribute("aria-hidden");
      document.body.style.overflow = "";

      const closedWoId = prevWorkOrderRef.current?.id;
      let trigger = savedTriggerRef.current;
      if (!trigger || !document.contains(trigger)) {
        trigger = closedWoId
          ? document.querySelector<HTMLElement>(`[data-wo-id="${closedWoId}"]`)
          : null;
      }

      if (
        trigger &&
        document.contains(trigger) &&
        typeof trigger.focus === "function"
      ) {
        trigger.focus();
      }
      savedTriggerRef.current = null;
    }

    prevWorkOrderRef.current = workOrder;
  }, [workOrder]);

  // ── Focus trap: Tab and Shift+Tab ────────────────────────────────────────
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      // If cancellation modal, unassign modal, or lightbox is open, modal handles its own trap
      if (isCancelModalOpen || isUnassignModalOpen || lightboxIndex !== null)
        return;

      if (!drawerRef.current) return;

      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        handleClose();
        return;
      }

      if (e.key !== "Tab") return;

      const focusable = getFocusableElements(drawerRef.current);
      if (focusable.length === 0) {
        e.preventDefault();
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!first || !last) return;
      const active = document.activeElement;

      // If focus wandered outside the drawer, wrap back into it
      if (!drawerRef.current.contains(active)) {
        e.preventDefault();
        first.focus();
        return;
      }

      if (e.shiftKey) {
        // Shift + Tab: wrap from first to last
        if (active === first) {
          e.preventDefault();
          last.focus();
        }
      } else {
        // Tab: wrap from last to first
        if (active === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown, true);
    return () => window.removeEventListener("keydown", handleKeyDown, true);
  }, [
    isOpen,
    handleClose,
    isCancelModalOpen,
    isUnassignModalOpen,
    lightboxIndex,
  ]);

  // Handle Escape key when unassign modal is open
  useEffect(() => {
    if (!isUnassignModalOpen) return;
    const handleUnassignEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !unassignLoading) {
        e.preventDefault();
        e.stopPropagation();
        setIsUnassignModalOpen(false);
      }
    };
    window.addEventListener("keydown", handleUnassignEscape, true);
    return () =>
      window.removeEventListener("keydown", handleUnassignEscape, true);
  }, [isUnassignModalOpen, unassignLoading]);

  // ── Background isolation: inert & aria-hidden on dashboard content ───────
  useEffect(() => {
    const content = document.querySelector<HTMLElement>(
      "[data-wo-dashboard-content]",
    );

    if (isOpen) {
      content?.setAttribute("inert", "");
      content?.setAttribute("aria-hidden", "true");
      document.body.style.overflow = "hidden";
    } else {
      content?.removeAttribute("inert");
      content?.removeAttribute("aria-hidden");
      document.body.style.overflow = "";
    }

    return () => {
      content?.removeAttribute("inert");
      content?.removeAttribute("aria-hidden");
      document.body.style.overflow = "";
    };
  }, [isOpen]);

  // Focus textarea when cancel modal opens
  useEffect(() => {
    if (isCancelModalOpen) {
      const raf = requestAnimationFrame(() => {
        cancelTextareaRef.current?.focus();
      });
      return () => cancelAnimationFrame(raf);
    }
  }, [isCancelModalOpen]);

  // ── Keyboard handling for Lightbox ───────────────────────────────────────
  useEffect(() => {
    if (lightboxIndex === null) return;

    const handleLightboxKeys = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setLightboxIndex(null);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        setLightboxIndex((prev) =>
          prev !== null && prev > 0 ? prev - 1 : photoEvidence.length - 1,
        );
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        setLightboxIndex((prev) =>
          prev !== null && prev < photoEvidence.length - 1 ? prev + 1 : 0,
        );
      }
    };

    window.addEventListener("keydown", handleLightboxKeys);
    return () => window.removeEventListener("keydown", handleLightboxKeys);
  }, [lightboxIndex, photoEvidence.length]);

  if (!isOpen || !workOrder) {
    return null;
  }

  // ── Entity Resolution ────────────────────────────────────────────────────
  const customer = customers.find((c) => c.id === workOrder.customerId) ?? null;
  const site = sites.find((s) => s.id === workOrder.siteId) ?? null;
  const asset = assets.find((a) => a.id === workOrder.assetId) ?? null;
  const assignedTech =
    technicians.find((t) => t.id === workOrder.assignedTechnicianId) ?? null;

  // Active technicians for assignment selector (filter out inactive)
  const availableTechnicians = technicians.filter((t) => t.isActive !== false);

  const isOfficeRole =
    activeRole === "dispatcher" ||
    activeRole === "manager" ||
    activeRole === "owner";

  // Section 3 Lifecycle Permissions
  const canAssignOnDraft = workOrder.status === "Draft" && isOfficeRole;
  const canReassignActive =
    (workOrder.status === "Assigned" ||
      workOrder.status === "Accepted" ||
      workOrder.status === "En route" ||
      workOrder.status === "On site") &&
    isOfficeRole;
  const canClose =
    workOrder.status === "Customer confirmed" &&
    (activeRole === "manager" || activeRole === "owner");

  // Step 3C Cancellation Eligibility: Permitted for office roles pre-completion
  const canCancel =
    isOfficeRole &&
    (workOrder.status === "Draft" ||
      workOrder.status === "Assigned" ||
      workOrder.status === "Accepted" ||
      workOrder.status === "En route" ||
      workOrder.status === "On site");

  // Filtered evidence photos
  const filteredEvidence = photoEvidence.filter((p) => {
    if (evidenceFilter === "all") return true;
    return p.context === evidenceFilter;
  });

  // ── Action Handlers ──────────────────────────────────────────────────────
  const handleConfirmAssignment = async () => {
    if (!selectedTechId || !onAssignTechnician) return;
    setActionLoading(true);
    setActionError(null);
    try {
      await onAssignTechnician(workOrder, selectedTechId);
      setIsAssigningMode(false);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Assignment failed";
      setActionError(msg);
    } finally {
      setActionLoading(false);
    }
  };

  const handleConfirmClose = async () => {
    if (!onCloseWorkOrder) return;
    setActionLoading(true);
    setActionError(null);
    try {
      await onCloseWorkOrder(workOrder);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Close operation failed";
      setActionError(msg);
    } finally {
      setActionLoading(false);
    }
  };

  const handleConfirmCancel = async () => {
    const trimmed = cancelReason.trim();
    if (!trimmed) {
      setCancelError("Please state the operational reason for cancellation.");
      return;
    }
    if (!onCancelWorkOrder) return;

    setCancelLoading(true);
    setCancelError(null);
    try {
      await onCancelWorkOrder(workOrder, trimmed);
      setIsCancelModalOpen(false);
      setCancelReason("");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Cancellation failed";
      setCancelError(msg);
    } finally {
      setCancelLoading(false);
    }
  };

  return (
    <>
      {/* ── Fixed Backdrop (Z-50) ─────────────────────────────────────────── */}
      <div
        className="wo-drawer-backdrop"
        onClick={handleClose}
        aria-hidden="true"
      />

      {/* ── Drawer Shell (Z-60) ───────────────────────────────────────────── */}
      <aside
        ref={drawerRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="inspector-drawer-title"
        aria-describedby="inspector-drawer-desc"
        tabIndex={-1}
        className="wo-drawer-shell"
        data-wo-inspector-drawer
      >
        {/* ── Drawer Header ──────────────────────────────────────────────── */}
        <header
          style={{
            padding: "20px 24px 16px",
            borderBottom: "1px solid var(--color-border-subtle, #e2e8f0)",
            display: "flex",
            alignItems: "flex-start",
            justifyContent: "space-between",
            gap: "12px",
            backgroundColor: "var(--color-bg-surface, #ffffff)",
            flexShrink: 0,
          }}
        >
          <div style={{ flex: 1, minWidth: 0 }}>
            {/* Reference & Priority Tag */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "8px",
                marginBottom: "4px",
              }}
            >
              <span
                style={{
                  fontSize: "12px",
                  fontWeight: 700,
                  fontFamily: "monospace",
                  color: "#1d4ed8",
                  letterSpacing: "0.05em",
                  textTransform: "uppercase",
                }}
              >
                {workOrder.reference}
              </span>
              <PriorityBadge priority={workOrder.priority} />
              <StatusBadge status={workOrder.status} />
            </div>

            {/* Title */}
            <h1
              id="inspector-drawer-title"
              style={{
                fontSize: "17px",
                fontWeight: 700,
                color: "var(--color-text-primary, #0f172a)",
                margin: 0,
                lineHeight: 1.35,
                wordBreak: "break-word",
              }}
            >
              {workOrder.title}
            </h1>

            {/* Accessible description for screen readers */}
            <p
              id="inspector-drawer-desc"
              style={{
                margin: "4px 0 0 0",
                fontSize: "12px",
                color: "var(--color-text-secondary, #475569)",
              }}
            >
              Inspecting {workOrder.reference} · {workOrder.status} ·{" "}
              {customer?.name || "Unassigned customer"}
            </p>
          </div>

          {/* Close button with primary focus */}
          <button
            ref={closeButtonRef}
            type="button"
            onClick={handleClose}
            aria-label="Close work order inspector drawer"
            className="wo-drawer-close-btn"
            style={{
              padding: "8px",
              border: "1px solid var(--color-border-subtle, #e2e8f0)",
              borderRadius: "6px",
              backgroundColor: "transparent",
              cursor: "pointer",
              color: "var(--color-text-secondary, #475569)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
              minWidth: "36px",
              minHeight: "36px",
              transition:
                "background-color 100ms ease, border-color 100ms ease",
            }}
          >
            <CloseIcon size={16} />
          </button>
        </header>

        {/* ── Tab Navigation Strip ────────────────────────────────────────── */}
        <nav
          role="tablist"
          aria-label="Work order sections"
          style={{
            display: "flex",
            borderBottom: "1px solid var(--color-border-subtle, #e2e8f0)",
            backgroundColor: "#f8fafc",
            padding: "0 24px",
            gap: "8px",
            flexShrink: 0,
          }}
        >
          <button
            role="tab"
            id="inspector-tab-overview"
            aria-selected={activeTab === "overview"}
            aria-controls="inspector-panel-overview"
            onClick={() => setActiveTab("overview")}
            style={getTabStyle(activeTab === "overview")}
          >
            Overview
          </button>
          <button
            role="tab"
            id="inspector-tab-checklist"
            aria-selected={activeTab === "checklist"}
            aria-controls="inspector-panel-checklist"
            onClick={() => setActiveTab("checklist")}
            style={getTabStyle(activeTab === "checklist")}
          >
            Checklist
          </button>
          <button
            role="tab"
            id="inspector-tab-evidence"
            aria-selected={activeTab === "evidence"}
            aria-controls="inspector-panel-evidence"
            onClick={() => setActiveTab("evidence")}
            style={getTabStyle(activeTab === "evidence")}
          >
            Evidence ({photoEvidence.length})
          </button>
          <button
            role="tab"
            id="inspector-tab-activity"
            aria-selected={activeTab === "activity"}
            aria-controls="inspector-panel-activity"
            onClick={() => setActiveTab("activity")}
            style={getTabStyle(activeTab === "activity")}
          >
            Activity ({auditEvents.length})
          </button>
        </nav>

        {/* ── Scrollable Drawer Body ─────────────────────────────────────── */}
        <div
          role="tabpanel"
          id={`inspector-panel-${activeTab}`}
          aria-labelledby={`inspector-tab-${activeTab}`}
          style={{
            flex: 1,
            overflowY: "auto",
            overflowX: "hidden",
            backgroundColor: "var(--color-bg-surface, #ffffff)",
          }}
        >
          {children ? (
            children
          ) : (
            <div
              style={{
                padding: "24px",
                display: "flex",
                flexDirection: "column",
                gap: "20px",
              }}
            >
              {/* ──────────────────────────────────────────────────────────── */}
              {/* TAB 1: OVERVIEW TAB                                          */}
              {/* ──────────────────────────────────────────────────────────── */}
              {activeTab === "overview" && (
                <>
                  {/* Summary Badges & Quick Indicators */}
                  <div
                    style={{
                      display: "flex",
                      gap: "8px",
                      flexWrap: "wrap",
                      alignItems: "center",
                    }}
                  >
                    {/* Operational Block Badge */}
                    {workOrder.blockedState?.isBlocked && (
                      <span
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "6px",
                          fontSize: "11px",
                          fontWeight: 700,
                          letterSpacing: "0.04em",
                          padding: "3px 10px",
                          borderRadius: "4px",
                          backgroundColor: "#fef2f2",
                          border: "1px solid #fecaca",
                          color: "#b91c1c",
                        }}
                      >
                        <AlertTriangleIcon size={13} />
                        BLOCKED:{" "}
                        {(
                          workOrder.blockedState.category || "Exception"
                        ).toUpperCase()}
                      </span>
                    )}

                    {/* Due Date Indicator */}
                    <span
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "6px",
                        fontSize: "11px",
                        fontWeight: 600,
                        padding: "3px 10px",
                        borderRadius: "4px",
                        backgroundColor: "#f8fafc",
                        border: "1px solid #e2e8f0",
                        color: "#334155",
                      }}
                    >
                      <CalendarIcon size={13} />
                      Due: {formatDueDate(workOrder.dueAt, orgTimezone)}
                    </span>

                    {/* Checklist Version Lock */}
                    <span
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "6px",
                        fontSize: "11px",
                        fontWeight: 600,
                        padding: "3px 10px",
                        borderRadius: "4px",
                        backgroundColor: "#f8fafc",
                        border: "1px solid #e2e8f0",
                        color: "#475569",
                      }}
                    >
                      <ClipboardListIcon size={13} />
                      Checklist v{workOrder.checklistVersion}
                    </span>
                  </div>

                  {/* Operational Block Alert Card */}
                  {workOrder.blockedState?.isBlocked && (
                    <div
                      style={{
                        padding: "14px 16px",
                        backgroundColor: "#fff1f2",
                        border: "1px solid #fecdd3",
                        borderRadius: "6px",
                        color: "#9f1239",
                        fontSize: "13px",
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "6px",
                          fontWeight: 700,
                          marginBottom: "4px",
                        }}
                      >
                        <AlertTriangleIcon size={15} />
                        <span>
                          Operational Block Exception
                          {workOrder.blockedState.category
                            ? ` (${workOrder.blockedState.category})`
                            : ""}
                        </span>
                      </div>
                      <div style={{ lineHeight: 1.45, color: "#881337" }}>
                        {workOrder.blockedState.notes ||
                          "No detailed block notes provided by technician."}
                      </div>
                      <div
                        style={{
                          fontSize: "11px",
                          color: "#9f1239",
                          marginTop: "6px",
                          opacity: 0.85,
                        }}
                      >
                        Reported on{" "}
                        {formatDateTime(workOrder.blockedState.blockedAt)}
                      </div>
                    </div>
                  )}

                  {/* Customer & Location */}
                  <div
                    style={{
                      border: "1px solid var(--color-border-subtle, #e2e8f0)",
                      borderRadius: "6px",
                      padding: "16px",
                      backgroundColor: "#ffffff",
                    }}
                  >
                    <SectionLabel label="Facility & Site Location" />
                    <div
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: "12px",
                        marginTop: "8px",
                      }}
                    >
                      {/* Customer */}
                      <div>
                        <FieldLabel label="Customer Account" />
                        <div
                          style={{
                            fontSize: "14px",
                            fontWeight: 600,
                            color: "#0f172a",
                          }}
                        >
                          {customer ? customer.name : "—"}
                        </div>
                        {customer?.primaryContactName && (
                          <div
                            style={{
                              fontSize: "12px",
                              color: "#475569",
                              marginTop: "2px",
                              display: "flex",
                              alignItems: "center",
                              gap: "6px",
                            }}
                          >
                            <UserIcon size={12} />
                            <span>Contact: {customer.primaryContactName}</span>
                          </div>
                        )}
                        {customer?.primaryContactEmail && (
                          <div
                            style={{
                              fontSize: "12px",
                              color: "#64748b",
                              marginTop: "2px",
                              display: "flex",
                              alignItems: "center",
                              gap: "6px",
                            }}
                          >
                            <MailIcon size={12} />
                            <span>{customer.primaryContactEmail}</span>
                            {customer.primaryContactPhone && (
                              <>
                                <span>·</span>
                                <PhoneIcon size={12} />
                                <span>{customer.primaryContactPhone}</span>
                              </>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Site */}
                      <div
                        style={{
                          borderTop: "1px solid #f1f5f9",
                          paddingTop: "10px",
                        }}
                      >
                        <FieldLabel label="Facility Site" />
                        <div
                          style={{
                            fontSize: "13px",
                            fontWeight: 600,
                            color: "#0f172a",
                          }}
                        >
                          {site ? site.name : "—"}
                        </div>
                        {site?.address && (
                          <div
                            style={{
                              fontSize: "12px",
                              color: "#475569",
                              marginTop: "2px",
                              display: "flex",
                              alignItems: "flex-start",
                              gap: "6px",
                            }}
                          >
                            <MapPinIcon
                              size={13}
                              style={{ marginTop: "2px" }}
                            />
                            <span>{site.address}</span>
                          </div>
                        )}
                        {site?.accessCode && (
                          <div
                            style={{
                              fontSize: "12px",
                              color: "#1d4ed8",
                              fontWeight: 500,
                              marginTop: "4px",
                              display: "flex",
                              alignItems: "center",
                              gap: "6px",
                            }}
                          >
                            <KeyIcon size={12} />
                            <span>Access Code: {site.accessCode}</span>
                          </div>
                        )}
                        {site?.operationalNotes && (
                          <div
                            style={{
                              fontSize: "12px",
                              color: "#64748b",
                              marginTop: "4px",
                              fontStyle: "italic",
                              lineHeight: 1.4,
                            }}
                          >
                            Note: {site.operationalNotes}
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Asset & Equipment */}
                  <div
                    style={{
                      border: "1px solid var(--color-border-subtle, #e2e8f0)",
                      borderRadius: "6px",
                      padding: "16px",
                      backgroundColor: "#ffffff",
                    }}
                  >
                    <SectionLabel label="Equipment / Asset" />
                    {asset ? (
                      <div
                        style={{
                          display: "flex",
                          flexDirection: "column",
                          gap: "8px",
                          marginTop: "8px",
                        }}
                      >
                        <div
                          style={{
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "baseline",
                          }}
                        >
                          <div
                            style={{
                              fontSize: "14px",
                              fontWeight: 600,
                              color: "#0f172a",
                            }}
                          >
                            {asset.name}
                          </div>
                          {asset.referenceTag && (
                            <span
                              style={{
                                fontSize: "11px",
                                fontFamily: "monospace",
                                fontWeight: 600,
                                color: "#475569",
                                backgroundColor: "#f1f5f9",
                                padding: "2px 6px",
                                borderRadius: "4px",
                              }}
                            >
                              TAG: {asset.referenceTag}
                            </span>
                          )}
                        </div>
                        <div
                          style={{
                            display: "grid",
                            gridTemplateColumns: "1fr 1fr",
                            gap: "8px",
                            fontSize: "12px",
                            marginTop: "4px",
                          }}
                        >
                          {asset.manufacturer && (
                            <div>
                              <FieldLabel label="Manufacturer" />
                              <div style={{ color: "#334155" }}>
                                {asset.manufacturer}
                              </div>
                            </div>
                          )}
                          {asset.modelNumber && (
                            <div>
                              <FieldLabel label="Model Number" />
                              <div style={{ color: "#334155" }}>
                                {asset.modelNumber}
                              </div>
                            </div>
                          )}
                          {asset.serialNumber && (
                            <div>
                              <FieldLabel label="Serial Number" />
                              <div
                                style={{
                                  color: "#334155",
                                  fontFamily: "monospace",
                                }}
                              >
                                {asset.serialNumber}
                              </div>
                            </div>
                          )}
                          {asset.installedDate && (
                            <div>
                              <FieldLabel label="Installed Date" />
                              <div style={{ color: "#334155" }}>
                                {asset.installedDate}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div
                        style={{
                          marginTop: "8px",
                          fontSize: "12px",
                          color: "#64748b",
                          fontStyle: "italic",
                        }}
                      >
                        No specific facility equipment linked to this work
                        order.
                      </div>
                    )}
                  </div>

                  {/* Assigned Field Technician */}
                  <div
                    style={{
                      border: "1px solid var(--color-border-subtle, #e2e8f0)",
                      borderRadius: "6px",
                      padding: "16px",
                      backgroundColor: "#ffffff",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                      }}
                    >
                      <SectionLabel label="Assigned Technician" />
                      {(canAssignOnDraft || canReassignActive) &&
                        !isAssigningMode && (
                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: "8px",
                            }}
                          >
                            <button
                              type="button"
                              onClick={() => setIsAssigningMode(true)}
                              style={{
                                fontSize: "12px",
                                fontWeight: 600,
                                color: "#1d4ed8",
                                background: "none",
                                border: "none",
                                cursor: "pointer",
                                padding: "2px 6px",
                              }}
                            >
                              {assignedTech ? "Reassign" : "Assign"}
                            </button>
                            {canReassignActive &&
                              assignedTech &&
                              onUnassignTechnician && (
                                <button
                                  type="button"
                                  onClick={() => setIsUnassignModalOpen(true)}
                                  style={{
                                    fontSize: "12px",
                                    fontWeight: 600,
                                    color: "#dc2626",
                                    background: "none",
                                    border: "none",
                                    cursor: "pointer",
                                    padding: "2px 6px",
                                  }}
                                >
                                  Unassign
                                </button>
                              )}
                          </div>
                        )}
                    </div>

                    {!isAssigningMode ? (
                      assignedTech ? (
                        <div
                          style={{
                            marginTop: "8px",
                            display: "flex",
                            flexDirection: "column",
                            gap: "4px",
                          }}
                        >
                          <div
                            style={{
                              fontSize: "14px",
                              fontWeight: 600,
                              color: "#0f172a",
                            }}
                          >
                            {assignedTech.name}
                          </div>
                          {assignedTech.trade && (
                            <div
                              style={{
                                fontSize: "12px",
                                color: "#475569",
                              }}
                            >
                              Specialization: {assignedTech.trade}
                            </div>
                          )}
                          {assignedTech.phone && (
                            <div
                              style={{
                                fontSize: "12px",
                                color: "#64748b",
                                display: "flex",
                                alignItems: "center",
                                gap: "6px",
                              }}
                            >
                              <PhoneIcon size={12} />
                              <span>{assignedTech.phone}</span>
                            </div>
                          )}
                        </div>
                      ) : (
                        <div
                          style={{
                            marginTop: "8px",
                            fontSize: "12px",
                            color: "#b45309",
                            backgroundColor: "#fffbeb",
                            padding: "8px 12px",
                            borderRadius: "4px",
                            border: "1px solid #fef3c7",
                          }}
                        >
                          {workOrder.status === "Cancelled"
                            ? "Unassigned. Technician assignment was revoked upon cancellation."
                            : "Unassigned. Work order is in draft backlog awaiting technician dispatch."}
                        </div>
                      )
                    ) : (
                      /* Inline Technician Selector */
                      <div
                        style={{
                          marginTop: "10px",
                          display: "flex",
                          flexDirection: "column",
                          gap: "10px",
                        }}
                      >
                        <select
                          value={selectedTechId}
                          onChange={(e) => setSelectedTechId(e.target.value)}
                          style={{
                            padding: "8px 12px",
                            fontSize: "13px",
                            borderRadius: "6px",
                            border: "1px solid #cbd5e1",
                            backgroundColor: "#ffffff",
                            color: "#0f172a",
                          }}
                        >
                          <option value="">Select a technician...</option>
                          {availableTechnicians.map((t) => (
                            <option key={t.id} value={t.id}>
                              {t.name} {t.trade ? `(${t.trade})` : ""}
                            </option>
                          ))}
                        </select>
                        <div
                          style={{
                            display: "flex",
                            gap: "8px",
                            justifyContent: "flex-end",
                          }}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setIsAssigningMode(false);
                              setSelectedTechId(
                                workOrder.assignedTechnicianId || "",
                              );
                            }}
                            disabled={actionLoading}
                            style={{
                              padding: "6px 12px",
                              fontSize: "12px",
                              borderRadius: "4px",
                              border: "1px solid #cbd5e1",
                              backgroundColor: "#ffffff",
                              color: "#475569",
                              cursor: "pointer",
                            }}
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={handleConfirmAssignment}
                            disabled={actionLoading || !selectedTechId}
                            style={{
                              padding: "6px 14px",
                              fontSize: "12px",
                              fontWeight: 600,
                              borderRadius: "4px",
                              border: "none",
                              backgroundColor: "#1d4ed8",
                              color: "#ffffff",
                              cursor:
                                actionLoading || !selectedTechId
                                  ? "not-allowed"
                                  : "pointer",
                              opacity:
                                actionLoading || !selectedTechId ? 0.6 : 1,
                            }}
                          >
                            {actionLoading ? "Saving..." : "Confirm"}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Work Instructions */}
                  <div
                    style={{
                      border: "1px solid var(--color-border-subtle, #e2e8f0)",
                      borderRadius: "6px",
                      padding: "16px",
                      backgroundColor: "#ffffff",
                    }}
                  >
                    <SectionLabel label="Work Instructions" />
                    <div
                      style={{
                        marginTop: "8px",
                        fontSize: "13px",
                        lineHeight: 1.5,
                        color: "#334155",
                        whiteSpace: "pre-line",
                      }}
                    >
                      {workOrder.instructions ||
                        "Standard field inspection procedure."}
                    </div>
                  </div>

                  {/* Schedule & Operational Timestamps */}
                  <div
                    style={{
                      border: "1px solid var(--color-border-subtle, #e2e8f0)",
                      borderRadius: "6px",
                      padding: "16px",
                      backgroundColor: "#ffffff",
                    }}
                  >
                    <SectionLabel label="Schedule & Operational Timestamps" />
                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "1fr 1fr",
                        gap: "12px",
                        marginTop: "10px",
                      }}
                    >
                      <div>
                        <FieldLabel label="Scheduled Start" />
                        <div style={timestampValStyle}>
                          {formatDateTime(workOrder.scheduledStartAt)}
                        </div>
                      </div>
                      <div>
                        <FieldLabel label="Scheduled End" />
                        <div style={timestampValStyle}>
                          {formatDateTime(workOrder.scheduledEndAt)}
                        </div>
                      </div>
                      <div>
                        <FieldLabel label="Due Date" />
                        <div style={timestampValStyle}>
                          {formatDueDate(workOrder.dueAt, orgTimezone)}
                        </div>
                      </div>
                      <div>
                        <FieldLabel label="Completed At" />
                        <div style={timestampValStyle}>
                          {formatDateTime(workOrder.completedAt)}
                        </div>
                      </div>
                      <div>
                        <FieldLabel label="Closed At" />
                        <div style={timestampValStyle}>
                          {formatDateTime(workOrder.closedAt)}
                        </div>
                      </div>
                      <div>
                        <FieldLabel label="Created Timestamp" />
                        <div style={timestampValStyle}>
                          {formatDateTime(workOrder.createdAt)}
                        </div>
                      </div>
                      {workOrder.cancelledAt && (
                        <div style={{ gridColumn: "span 2" }}>
                          <FieldLabel label="Cancelled At" />
                          <div
                            style={{
                              ...timestampValStyle,
                              color: "#b91c1c",
                            }}
                          >
                            {formatDateTime(workOrder.cancelledAt)}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </>
              )}

              {/* ──────────────────────────────────────────────────────────── */}
              {/* TAB 2: CHECKLIST AUDIT TAB (Step 3D)                         */}
              {/* ──────────────────────────────────────────────────────────── */}
              {activeTab === "checklist" && (
                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: "16px",
                  }}
                >
                  {/* Template header / Version Lock check */}
                  {checklistTemplate ? (
                    checklistTemplate.version !== workOrder.checklistVersion ? (
                      /* Historical Definition Unavailable Notice */
                      <div
                        style={{
                          padding: "16px",
                          backgroundColor: "#f8fafc",
                          border: "1px solid #e2e8f0",
                          borderRadius: "6px",
                          color: "#334155",
                        }}
                      >
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "8px",
                            fontWeight: 700,
                            fontSize: "13px",
                            marginBottom: "6px",
                            color: "#0f172a",
                          }}
                        >
                          <InfoIcon size={16} />
                          <span>
                            Historical Checklist Definition Unavailable
                          </span>
                        </div>
                        <p
                          style={{
                            fontSize: "12px",
                            margin: "0 0 8px 0",
                            lineHeight: 1.5,
                            color: "#475569",
                          }}
                        >
                          This work order was locked to checklist definition
                          version v{workOrder.checklistVersion} at dispatch. The
                          template registry currently provides master version v
                          {checklistTemplate.version}.
                        </p>
                        <p
                          style={{
                            fontSize: "12px",
                            margin: 0,
                            lineHeight: 1.5,
                            color: "#64748b",
                          }}
                        >
                          Historical definition retrieval is not supported by
                          the current API contract. Master template v
                          {checklistTemplate.version} is not substituted to
                          preserve historical audit fidelity.
                        </p>
                      </div>
                    ) : (
                      /* Matching Template Breakdown */
                      <>
                        <div
                          style={{
                            border:
                              "1px solid var(--color-border-subtle, #e2e8f0)",
                            borderRadius: "6px",
                            padding: "16px",
                            backgroundColor: "#ffffff",
                          }}
                        >
                          <div
                            style={{
                              display: "flex",
                              justifyContent: "space-between",
                              alignItems: "baseline",
                              marginBottom: "6px",
                            }}
                          >
                            <h2
                              style={{
                                fontSize: "15px",
                                fontWeight: 700,
                                color: "#0f172a",
                                margin: 0,
                              }}
                            >
                              {checklistTemplate.title}
                            </h2>
                            <span
                              style={{
                                fontSize: "11px",
                                fontWeight: 600,
                                padding: "2px 8px",
                                borderRadius: "4px",
                                backgroundColor: "#eff6ff",
                                color: "#1d4ed8",
                                border: "1px solid #bfdbfe",
                              }}
                            >
                              Locked v{checklistTemplate.version}
                            </span>
                          </div>

                          {/* Completion count & progress */}
                          {(() => {
                            const items = checklistTemplate.items;
                            const total = items.length;
                            const answered = items.filter((item) => {
                              const r = checklistResponses[item.id];
                              if (!r) return false;
                              if (r.type === "yesNo")
                                return (
                                  r.value !== null && r.value !== undefined
                                );
                              if (r.type === "numeric")
                                return (
                                  r.value !== null &&
                                  r.value !== undefined &&
                                  Number.isFinite(r.value)
                                );
                              if (r.type === "text")
                                return (
                                  typeof r.value === "string" &&
                                  r.value.trim().length > 0
                                );
                              return false;
                            }).length;
                            const pct =
                              total > 0
                                ? Math.round((answered / total) * 100)
                                : 0;

                            return (
                              <div style={{ marginTop: "10px" }}>
                                <div
                                  style={{
                                    display: "flex",
                                    justifyContent: "space-between",
                                    fontSize: "12px",
                                    color: "#475569",
                                    marginBottom: "6px",
                                    fontWeight: 500,
                                  }}
                                >
                                  <span>Audit Execution Progress</span>
                                  <span
                                    style={{
                                      fontWeight: 600,
                                      color: "#0f172a",
                                    }}
                                  >
                                    {answered} of {total} items answered ({pct}
                                    %)
                                  </span>
                                </div>
                                <div
                                  style={{
                                    height: "6px",
                                    width: "100%",
                                    backgroundColor: "#e2e8f0",
                                    borderRadius: "3px",
                                    overflow: "hidden",
                                  }}
                                >
                                  <div
                                    style={{
                                      width: `${pct}%`,
                                      height: "100%",
                                      backgroundColor: "#1d4ed8",
                                      transition: "width 200ms ease",
                                    }}
                                  />
                                </div>
                              </div>
                            );
                          })()}
                        </div>

                        {/* Checklist Items List */}
                        <div
                          style={{
                            display: "flex",
                            flexDirection: "column",
                            gap: "12px",
                          }}
                        >
                          {checklistTemplate.items.map((item, idx) => {
                            const resp = checklistResponses[item.id];
                            return (
                              <div
                                key={item.id}
                                style={{
                                  border: "1px solid #e2e8f0",
                                  borderRadius: "6px",
                                  padding: "14px 16px",
                                  backgroundColor: "#ffffff",
                                }}
                              >
                                <div
                                  style={{
                                    display: "flex",
                                    justifyContent: "space-between",
                                    alignItems: "flex-start",
                                    gap: "12px",
                                    marginBottom: "4px",
                                  }}
                                >
                                  <div
                                    style={{
                                      fontSize: "13px",
                                      fontWeight: 600,
                                      color: "#0f172a",
                                      lineHeight: 1.4,
                                    }}
                                  >
                                    <span
                                      style={{
                                        color: "#64748b",
                                        marginRight: "6px",
                                      }}
                                    >
                                      {idx + 1}.
                                    </span>
                                    {item.label}
                                  </div>
                                  <span
                                    style={{
                                      fontSize: "10px",
                                      fontWeight: 600,
                                      textTransform: "uppercase",
                                      letterSpacing: "0.04em",
                                      padding: "2px 6px",
                                      borderRadius: "4px",
                                      backgroundColor: item.required
                                        ? "#fef2f2"
                                        : "#f1f5f9",
                                      color: item.required
                                        ? "#b91c1c"
                                        : "#64748b",
                                    }}
                                  >
                                    {item.required ? "Required" : "Optional"}
                                  </span>
                                </div>

                                {item.instructions && (
                                  <div
                                    style={{
                                      fontSize: "12px",
                                      color: "#64748b",
                                      marginBottom: "10px",
                                      lineHeight: 1.4,
                                    }}
                                  >
                                    {item.instructions}
                                  </div>
                                )}

                                {/* Value Renderers */}
                                <div style={{ marginTop: "8px" }}>
                                  {/* Yes / No */}
                                  {item.type === "yesNo" &&
                                    (() => {
                                      const hasAnswer =
                                        resp &&
                                        resp.type === "yesNo" &&
                                        resp.value !== null &&
                                        resp.value !== undefined;
                                      const isYes =
                                        hasAnswer && resp.value === true;
                                      const isNo =
                                        hasAnswer && resp.value === false;

                                      return (
                                        <div
                                          style={{
                                            display: "flex",
                                            alignItems: "center",
                                            gap: "8px",
                                          }}
                                        >
                                          <span
                                            style={{
                                              padding: "4px 14px",
                                              borderRadius: "4px",
                                              fontSize: "12px",
                                              fontWeight: 600,
                                              backgroundColor: isYes
                                                ? "#1d4ed8"
                                                : "#f1f5f9",
                                              color: isYes
                                                ? "#ffffff"
                                                : "#64748b",
                                              border: isYes
                                                ? "1px solid #1d4ed8"
                                                : "1px solid #cbd5e1",
                                            }}
                                          >
                                            Yes
                                          </span>
                                          <span
                                            style={{
                                              padding: "4px 14px",
                                              borderRadius: "4px",
                                              fontSize: "12px",
                                              fontWeight: 600,
                                              backgroundColor: isNo
                                                ? "#334155"
                                                : "#f1f5f9",
                                              color: isNo
                                                ? "#ffffff"
                                                : "#64748b",
                                              border: isNo
                                                ? "1px solid #334155"
                                                : "1px solid #cbd5e1",
                                            }}
                                          >
                                            No
                                          </span>
                                          {!hasAnswer && (
                                            <span
                                              style={{
                                                fontSize: "11px",
                                                color: item.required
                                                  ? "#dc2626"
                                                  : "#94a3b8",
                                                fontStyle: "italic",
                                                marginLeft: "4px",
                                              }}
                                            >
                                              Unanswered
                                            </span>
                                          )}
                                        </div>
                                      );
                                    })()}

                                  {/* Numeric */}
                                  {item.type === "numeric" &&
                                    (() => {
                                      const hasAnswer =
                                        resp &&
                                        resp.type === "numeric" &&
                                        resp.value !== null &&
                                        resp.value !== undefined &&
                                        Number.isFinite(resp.value);
                                      const val = hasAnswer ? resp.value : null;
                                      const isOutOfRange =
                                        hasAnswer &&
                                        val !== null &&
                                        ((item.min !== undefined &&
                                          val < item.min) ||
                                          (item.max !== undefined &&
                                            val > item.max));

                                      return (
                                        <div>
                                          {hasAnswer && val !== null ? (
                                            <div
                                              style={{
                                                display: "flex",
                                                alignItems: "center",
                                                gap: "10px",
                                                flexWrap: "wrap",
                                              }}
                                            >
                                              <span
                                                style={{
                                                  fontSize: "14px",
                                                  fontWeight: 700,
                                                  fontVariantNumeric:
                                                    "tabular-nums",
                                                  color: isOutOfRange
                                                    ? "#b91c1c"
                                                    : "#0f172a",
                                                }}
                                              >
                                                {val} {item.unit || ""}
                                              </span>
                                              {isOutOfRange ? (
                                                <span
                                                  style={{
                                                    display: "inline-flex",
                                                    alignItems: "center",
                                                    gap: "4px",
                                                    fontSize: "11px",
                                                    fontWeight: 600,
                                                    color: "#b91c1c",
                                                    backgroundColor: "#fef2f2",
                                                    padding: "2px 8px",
                                                    borderRadius: "4px",
                                                    border: "1px solid #fecaca",
                                                  }}
                                                >
                                                  <AlertTriangleIcon
                                                    size={12}
                                                  />
                                                  Out of range (Limit:{" "}
                                                  {item.min !== undefined
                                                    ? item.min
                                                    : "—"}{" "}
                                                  to{" "}
                                                  {item.max !== undefined
                                                    ? item.max
                                                    : "—"}{" "}
                                                  {item.unit || ""})
                                                </span>
                                              ) : (
                                                (item.min !== undefined ||
                                                  item.max !== undefined) && (
                                                  <span
                                                    style={{
                                                      fontSize: "11px",
                                                      color: "#166534",
                                                      backgroundColor:
                                                        "#f0fdf4",
                                                      padding: "2px 8px",
                                                      borderRadius: "4px",
                                                      border:
                                                        "1px solid #bbf7d0",
                                                    }}
                                                  >
                                                    Within range (
                                                    {item.min !== undefined
                                                      ? item.min
                                                      : "—"}{" "}
                                                    to{" "}
                                                    {item.max !== undefined
                                                      ? item.max
                                                      : "—"}{" "}
                                                    {item.unit || ""})
                                                  </span>
                                                )
                                              )}
                                            </div>
                                          ) : (
                                            <span
                                              style={{
                                                fontSize: "12px",
                                                color: item.required
                                                  ? "#dc2626"
                                                  : "#94a3b8",
                                                fontStyle: "italic",
                                              }}
                                            >
                                              Unanswered{" "}
                                              {item.unit
                                                ? `(${item.unit})`
                                                : ""}
                                            </span>
                                          )}
                                        </div>
                                      );
                                    })()}

                                  {/* Text */}
                                  {item.type === "text" &&
                                    (() => {
                                      const hasAnswer =
                                        resp &&
                                        resp.type === "text" &&
                                        typeof resp.value === "string" &&
                                        resp.value.trim().length > 0;

                                      return (
                                        <div>
                                          {hasAnswer ? (
                                            <div
                                              style={{
                                                fontSize: "13px",
                                                color: "#1e293b",
                                                backgroundColor: "#f8fafc",
                                                border: "1px solid #e2e8f0",
                                                borderRadius: "4px",
                                                padding: "8px 12px",
                                                lineHeight: 1.5,
                                              }}
                                            >
                                              {resp.value}
                                            </div>
                                          ) : (
                                            <span
                                              style={{
                                                fontSize: "12px",
                                                color: item.required
                                                  ? "#dc2626"
                                                  : "#94a3b8",
                                                fontStyle: "italic",
                                              }}
                                            >
                                              Unanswered
                                            </span>
                                          )}
                                        </div>
                                      );
                                    })()}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </>
                    )
                  ) : (
                    /* Missing template notice */
                    <div
                      style={{
                        padding: "16px",
                        backgroundColor: "#f8fafc",
                        border: "1px solid #e2e8f0",
                        borderRadius: "6px",
                        color: "#475569",
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "8px",
                          fontWeight: 700,
                          fontSize: "13px",
                          marginBottom: "4px",
                          color: "#0f172a",
                        }}
                      >
                        <InfoIcon size={16} />
                        <span>Checklist Definition Unavailable</span>
                      </div>
                      <p
                        style={{
                          fontSize: "12px",
                          margin: 0,
                          lineHeight: 1.5,
                          color: "#475569",
                        }}
                      >
                        {checklistTemplateError ||
                          (workOrder.checklistTemplateId
                            ? `Historical checklist template definition (v${workOrder.checklistVersion}) could not be retrieved from the template registry. Field responses cannot be safely audited without the locked schema definition.`
                            : "No checklist template is assigned to this work order.")}
                      </p>
                    </div>
                  )}

                  <div style={readOnlyNoticeStyle}>
                    Checklist responses are locked historical audit records
                    captured during field execution.
                  </div>
                </div>
              )}

              {/* ──────────────────────────────────────────────────────────── */}
              {/* TAB 3: EVIDENCE GALLERY & SIGN-OFF TAB (Step 3E)             */}
              {/* ──────────────────────────────────────────────────────────── */}
              {activeTab === "evidence" && (
                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: "24px",
                  }}
                >
                  {/* Photo Evidence Section */}
                  <div>
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        marginBottom: "12px",
                      }}
                    >
                      <SectionLabel label="Photographic Evidence" />
                      {/* Filter Pills */}
                      <div
                        style={{
                          display: "flex",
                          gap: "6px",
                        }}
                      >
                        <button
                          type="button"
                          onClick={() => setEvidenceFilter("all")}
                          style={{
                            fontSize: "11px",
                            fontWeight: 600,
                            padding: "3px 8px",
                            borderRadius: "4px",
                            border:
                              evidenceFilter === "all"
                                ? "1px solid #1d4ed8"
                                : "1px solid #cbd5e1",
                            backgroundColor:
                              evidenceFilter === "all" ? "#eff6ff" : "#ffffff",
                            color:
                              evidenceFilter === "all" ? "#1d4ed8" : "#475569",
                            cursor: "pointer",
                          }}
                        >
                          All ({photoEvidence.length})
                        </button>
                        <button
                          type="button"
                          onClick={() => setEvidenceFilter("Before")}
                          style={{
                            fontSize: "11px",
                            fontWeight: 600,
                            padding: "3px 8px",
                            borderRadius: "4px",
                            border:
                              evidenceFilter === "Before"
                                ? "1px solid #1d4ed8"
                                : "1px solid #cbd5e1",
                            backgroundColor:
                              evidenceFilter === "Before"
                                ? "#eff6ff"
                                : "#ffffff",
                            color:
                              evidenceFilter === "Before"
                                ? "#1d4ed8"
                                : "#475569",
                            cursor: "pointer",
                          }}
                        >
                          Before (
                          {
                            photoEvidence.filter((p) => p.context === "Before")
                              .length
                          }
                          )
                        </button>
                        <button
                          type="button"
                          onClick={() => setEvidenceFilter("After")}
                          style={{
                            fontSize: "11px",
                            fontWeight: 600,
                            padding: "3px 8px",
                            borderRadius: "4px",
                            border:
                              evidenceFilter === "After"
                                ? "1px solid #1d4ed8"
                                : "1px solid #cbd5e1",
                            backgroundColor:
                              evidenceFilter === "After"
                                ? "#eff6ff"
                                : "#ffffff",
                            color:
                              evidenceFilter === "After"
                                ? "#1d4ed8"
                                : "#475569",
                            cursor: "pointer",
                          }}
                        >
                          After (
                          {
                            photoEvidence.filter((p) => p.context === "After")
                              .length
                          }
                          )
                        </button>
                      </div>
                    </div>

                    {filteredEvidence.length === 0 ? (
                      <div
                        style={{
                          border: "1px dashed #cbd5e1",
                          borderRadius: "6px",
                          padding: "28px",
                          textAlign: "center",
                          backgroundColor: "#f8fafc",
                          color: "#64748b",
                        }}
                      >
                        <ImageIcon
                          size={28}
                          style={{ color: "#94a3b8", margin: "0 auto 8px" }}
                        />
                        <div style={{ fontSize: "13px", fontWeight: 500 }}>
                          No photo evidence recorded
                        </div>
                        <div style={{ fontSize: "11px", color: "#94a3b8" }}>
                          Technician on-site photos will appear here after
                          capture.
                        </div>
                      </div>
                    ) : (
                      /* Photo Grid */
                      <div
                        style={{
                          display: "grid",
                          gridTemplateColumns:
                            "repeat(auto-fill, minmax(140px, 1fr))",
                          gap: "12px",
                        }}
                      >
                        {filteredEvidence.map((photo, idx) => {
                          const isDocument =
                            photo.type === "document" ||
                            photo.mimeType === "application/pdf" ||
                            photo.fileUri.toLowerCase().endsWith(".pdf");

                          return (
                            <div
                              key={photo.id || idx}
                              role="button"
                              tabIndex={0}
                              onClick={() => setLightboxIndex(idx)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter" || e.key === " ") {
                                  e.preventDefault();
                                  setLightboxIndex(idx);
                                }
                              }}
                              style={{
                                border: "1px solid #cbd5e1",
                                borderRadius: "6px",
                                overflow: "hidden",
                                backgroundColor: "#ffffff",
                                cursor: "pointer",
                                display: "flex",
                                flexDirection: "column",
                                transition: "box-shadow 120ms ease",
                              }}
                            >
                              <div
                                style={{
                                  position: "relative",
                                  width: "100%",
                                  height: "110px",
                                  backgroundColor: isDocument
                                    ? "#fef2f2"
                                    : "#f1f5f9",
                                  display: "flex",
                                  alignItems: "center",
                                  justifyContent: "center",
                                }}
                              >
                                {isDocument ? (
                                  <div
                                    style={{
                                      display: "flex",
                                      flexDirection: "column",
                                      alignItems: "center",
                                      gap: "4px",
                                      color: "#b91c1c",
                                    }}
                                  >
                                    <FileTextIcon size={32} />
                                    <span
                                      style={{
                                        fontSize: "11px",
                                        fontWeight: 700,
                                        letterSpacing: "0.04em",
                                      }}
                                    >
                                      PDF DOCUMENT
                                    </span>
                                  </div>
                                ) : (
                                  <img
                                    src={photo.fileUri}
                                    alt={
                                      photo.caption || `${photo.context} photo`
                                    }
                                    style={{
                                      width: "100%",
                                      height: "100%",
                                      objectFit: "cover",
                                    }}
                                    onError={(e) => {
                                      // Fallback for mock URIs
                                      (
                                        e.currentTarget as HTMLElement
                                      ).style.display = "none";
                                    }}
                                  />
                                )}
                                <span
                                  style={{
                                    position: "absolute",
                                    top: "6px",
                                    left: "6px",
                                    fontSize: "10px",
                                    fontWeight: 700,
                                    textTransform: "uppercase",
                                    letterSpacing: "0.04em",
                                    padding: "2px 6px",
                                    borderRadius: "3px",
                                    backgroundColor:
                                      photo.context === "Before"
                                        ? "#1e3a8a"
                                        : "#065f46",
                                    color: "#ffffff",
                                  }}
                                >
                                  {photo.context}
                                </span>
                                {isDocument && (
                                  <>
                                    <span
                                      style={{
                                        position: "absolute",
                                        top: "6px",
                                        right: "6px",
                                        fontSize: "9px",
                                        fontWeight: 700,
                                        padding: "2px 5px",
                                        borderRadius: "3px",
                                        backgroundColor: "#b91c1c",
                                        color: "#ffffff",
                                      }}
                                    >
                                      PDF
                                    </span>
                                    <a
                                      href={resolveFileUrl(photo.fileUri)}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      download={
                                        photo.fileName || "document.pdf"
                                      }
                                      onClick={(e) => e.stopPropagation()}
                                      title="Open / Download Document"
                                      style={{
                                        position: "absolute",
                                        bottom: "6px",
                                        right: "6px",
                                        fontSize: "10px",
                                        fontWeight: 600,
                                        padding: "2px 6px",
                                        borderRadius: "4px",
                                        backgroundColor: "#1d4ed8",
                                        color: "#ffffff",
                                        textDecoration: "none",
                                        display: "flex",
                                        alignItems: "center",
                                        gap: "3px",
                                        boxShadow:
                                          "0 1px 2px rgba(0, 0, 0, 0.15)",
                                      }}
                                    >
                                      <span>Open</span>
                                      <span>↗</span>
                                    </a>
                                  </>
                                )}
                              </div>
                              <div
                                style={{
                                  padding: "8px 10px",
                                  display: "flex",
                                  flexDirection: "column",
                                  gap: "2px",
                                }}
                              >
                                <span
                                  style={{ fontSize: "11px", color: "#64748b" }}
                                >
                                  {formatDateTime(photo.capturedAt)}
                                </span>
                                <span
                                  style={{
                                    fontSize: "12px",
                                    color: "#0f172a",
                                    fontWeight: 500,
                                    overflow: "hidden",
                                    textOverflow: "ellipsis",
                                    whiteSpace: "nowrap",
                                  }}
                                  title={
                                    photo.fileName ||
                                    photo.caption ||
                                    "Document"
                                  }
                                >
                                  {photo.fileName ||
                                    photo.caption ||
                                    (isDocument
                                      ? "Inspection Report.pdf"
                                      : "No caption")}
                                </span>
                                {photo.fileSizeBytes && (
                                  <span
                                    style={{
                                      fontSize: "10px",
                                      color: "#94a3b8",
                                    }}
                                  >
                                    {(photo.fileSizeBytes / 1024).toFixed(0)} KB
                                  </span>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Customer Sign-Off Section */}
                  <div>
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        marginBottom: "12px",
                      }}
                    >
                      <SectionLabel label="Customer Acknowledgement & Sign-Off" />
                      {signatureRecord && (
                        <span
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "4px",
                            fontSize: "11px",
                            fontWeight: 600,
                            color: "#166534",
                            backgroundColor: "#f0fdf4",
                            padding: "2px 8px",
                            borderRadius: "4px",
                            border: "1px solid #bbf7d0",
                          }}
                        >
                          <ShieldCheckIcon size={12} />
                          Verified Sign-Off
                        </span>
                      )}
                    </div>

                    {workOrder.status === "Customer confirmed" ||
                    workOrder.status === "Closed" ? (
                      signatureRecord ? (
                        <div
                          style={{
                            border: "1px solid #cbd5e1",
                            borderRadius: "6px",
                            padding: "16px",
                            backgroundColor: "#ffffff",
                          }}
                        >
                          {/* Signer Details */}
                          <div
                            style={{
                              display: "grid",
                              gridTemplateColumns: "1fr 1fr",
                              gap: "12px",
                              marginBottom: "16px",
                            }}
                          >
                            <div>
                              <FieldLabel label="Printed Signer Name" />
                              <div
                                style={{
                                  fontSize: "14px",
                                  fontWeight: 600,
                                  color: "#0f172a",
                                }}
                              >
                                {signatureRecord.signerName}
                              </div>
                            </div>
                            <div>
                              <FieldLabel label="Role / Title" />
                              <div
                                style={{
                                  fontSize: "14px",
                                  fontWeight: 500,
                                  color: "#334155",
                                }}
                              >
                                {signatureRecord.signerRoleOrTitle}
                              </div>
                            </div>
                            <div style={{ gridColumn: "span 2" }}>
                              <FieldLabel label="Capture Timestamp" />
                              <div
                                style={{
                                  fontSize: "12px",
                                  color: "#475569",
                                  fontVariantNumeric: "tabular-nums",
                                }}
                              >
                                {formatDateTime(signatureRecord.capturedAt)}
                              </div>
                            </div>
                          </div>

                          {/* Vector Signature Canvas */}
                          <div
                            style={{
                              backgroundColor: "#fafbfc",
                              border: "1px solid #e2e8f0",
                              borderRadius: "4px",
                              padding: "16px",
                              position: "relative",
                            }}
                          >
                            {(() => {
                              const paths = parseSignaturePaths(
                                signatureRecord.signatureVectorSvg,
                              );
                              if (paths.length === 0) {
                                return (
                                  <div
                                    style={{
                                      textAlign: "center",
                                      padding: "24px",
                                      color: "#94a3b8",
                                      fontSize: "12px",
                                      fontStyle: "italic",
                                    }}
                                  >
                                    No vector path data found in signature
                                    record.
                                  </div>
                                );
                              }
                              return (
                                <svg
                                  viewBox="0 0 400 160"
                                  style={{
                                    width: "100%",
                                    height: "130px",
                                    display: "block",
                                  }}
                                  aria-label={`Digital signature of ${signatureRecord.signerName}`}
                                >
                                  {paths.map((d, i) => (
                                    <path
                                      key={i}
                                      d={d}
                                      stroke="#0f172a"
                                      strokeWidth="2.5"
                                      strokeLinecap="round"
                                      strokeLinejoin="round"
                                      fill="none"
                                    />
                                  ))}
                                </svg>
                              );
                            })()}
                            <div
                              style={{
                                borderTop: "1px solid #cbd5e1",
                                marginTop: "8px",
                                paddingTop: "4px",
                                display: "flex",
                                justifyContent: "space-between",
                                fontSize: "11px",
                                color: "#64748b",
                              }}
                            >
                              <span>Customer Signature Line</span>
                              <span>Digitally captured on field device</span>
                            </div>
                          </div>
                        </div>
                      ) : (
                        /* INTEGRITY WARNING: MISSING SIGNATURE ON CONFIRMED WORK ORDER */
                        <div
                          style={{
                            border: "1px solid #f87171",
                            borderRadius: "6px",
                            padding: "16px",
                            backgroundColor: "#fef2f2",
                            color: "#991b1b",
                          }}
                        >
                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: "8px",
                              fontWeight: 700,
                              fontSize: "13px",
                              marginBottom: "6px",
                            }}
                          >
                            <AlertTriangleIcon size={16} />
                            <span>Customer Sign-Off Integrity Warning</span>
                          </div>
                          <p
                            style={{
                              fontSize: "12px",
                              margin: 0,
                              lineHeight: 1.5,
                            }}
                          >
                            This work order is in status{" "}
                            <strong>{workOrder.status}</strong>, but no customer
                            signature record is attached. Office verification is
                            required before administrative closure.
                          </p>
                        </div>
                      )
                    ) : (
                      /* Informational notice for earlier lifecycle stages */
                      <div
                        style={{
                          border: "1px dashed #cbd5e1",
                          borderRadius: "6px",
                          padding: "16px",
                          backgroundColor: "#f8fafc",
                          color: "#64748b",
                          fontSize: "12px",
                          lineHeight: 1.5,
                        }}
                      >
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: "6px",
                            fontWeight: 600,
                            color: "#334155",
                            marginBottom: "4px",
                          }}
                        >
                          <ClockIcon size={14} />
                          <span>Awaiting Customer Sign-Off</span>
                        </div>
                        Customer signature and sign-off name/title are captured
                        directly on the technician's mobile device upon
                        completion of on-site work.
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* ──────────────────────────────────────────────────────────── */}
              {/* TAB 4: ACTIVITY & AUDIT HISTORY TAB (Step 3F)                */}
              {/* ──────────────────────────────────────────────────────────── */}
              {activeTab === "activity" && (
                <div>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      marginBottom: "16px",
                    }}
                  >
                    <SectionLabel label="Operational Audit Trail" />
                    <span style={{ fontSize: "12px", color: "#64748b" }}>
                      {auditEvents.length} events recorded
                    </span>
                  </div>

                  {auditEvents.length === 0 ? (
                    <div
                      style={{
                        border: "1px dashed #cbd5e1",
                        borderRadius: "6px",
                        padding: "36px 20px",
                        textAlign: "center",
                        backgroundColor: "#f8fafc",
                        color: "#64748b",
                      }}
                    >
                      <ClockIcon
                        size={28}
                        style={{ color: "#94a3b8", margin: "0 auto 8px" }}
                      />
                      <div style={{ fontSize: "13px", fontWeight: 500 }}>
                        No audit events recorded
                      </div>
                      <div style={{ fontSize: "11px", color: "#94a3b8" }}>
                        All actions and lifecycle transitions will be immutably
                        logged here.
                      </div>
                    </div>
                  ) : (
                    /* Chronological Stream (Newest First) */
                    <div
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        position: "relative",
                      }}
                    >
                      {[...auditEvents]
                        .sort(
                          (a, b) =>
                            new Date(b.timestamp).getTime() -
                            new Date(a.timestamp).getTime(),
                        )
                        .map((event, idx, arr) => {
                          const isLast = idx === arr.length - 1;
                          return (
                            <div
                              key={event.id || idx}
                              style={{
                                display: "flex",
                                gap: "14px",
                                position: "relative",
                              }}
                            >
                              {/* Vertical connecting line */}
                              {!isLast && (
                                <div
                                  style={{
                                    position: "absolute",
                                    left: "14px",
                                    top: "28px",
                                    bottom: "-4px",
                                    width: "2px",
                                    backgroundColor: "#e2e8f0",
                                  }}
                                />
                              )}
                              {/* Icon marker */}
                              <div
                                style={{
                                  width: "30px",
                                  height: "30px",
                                  borderRadius: "50%",
                                  backgroundColor: getAuditIconBg(event.action),
                                  border: `1px solid ${getAuditIconBorder(
                                    event.action,
                                  )}`,
                                  color: getAuditIconColor(event.action),
                                  display: "flex",
                                  alignItems: "center",
                                  justifyContent: "center",
                                  zIndex: 1,
                                  flexShrink: 0,
                                }}
                              >
                                {getAuditActionIcon(event.action)}
                              </div>
                              {/* Event content */}
                              <div
                                style={{
                                  paddingBottom: "20px",
                                  flex: 1,
                                  minWidth: 0,
                                }}
                              >
                                <div
                                  style={{
                                    display: "flex",
                                    justifyContent: "space-between",
                                    alignItems: "baseline",
                                    gap: "8px",
                                    flexWrap: "wrap",
                                  }}
                                >
                                  <span
                                    style={{
                                      fontSize: "13px",
                                      fontWeight: 600,
                                      color: "#0f172a",
                                    }}
                                  >
                                    {event.summary}
                                  </span>
                                  <span
                                    style={{
                                      fontSize: "11px",
                                      color: "#64748b",
                                      fontVariantNumeric: "tabular-nums",
                                    }}
                                  >
                                    {formatDateTime(event.timestamp)}
                                  </span>
                                </div>
                                <div
                                  style={{
                                    display: "flex",
                                    alignItems: "center",
                                    gap: "6px",
                                    marginTop: "3px",
                                  }}
                                >
                                  <span
                                    style={{
                                      fontSize: "12px",
                                      color: "#334155",
                                    }}
                                  >
                                    {event.actor.name}
                                  </span>
                                  <span
                                    style={{
                                      fontSize: "10px",
                                      fontWeight: 600,
                                      textTransform: "uppercase",
                                      letterSpacing: "0.04em",
                                      padding: "1px 5px",
                                      borderRadius: "3px",
                                      backgroundColor: "#f1f5f9",
                                      color: "#475569",
                                    }}
                                  >
                                    {event.actor.role}
                                  </span>
                                </div>
                                {/* Formatted metadata */}
                                {event.metadata &&
                                  Object.keys(event.metadata).length > 0 && (
                                    <div
                                      style={{
                                        marginTop: "6px",
                                        padding: "8px 10px",
                                        borderRadius: "4px",
                                        backgroundColor: "#f8fafc",
                                        border: "1px solid #e2e8f0",
                                        fontSize: "12px",
                                        display: "flex",
                                        flexDirection: "column",
                                        gap: "4px",
                                      }}
                                    >
                                      {Boolean(event.metadata.previousStatus) &&
                                        Boolean(event.metadata.newStatus) && (
                                          <div>
                                            <span
                                              style={{
                                                color: "#64748b",
                                                fontWeight: 500,
                                              }}
                                            >
                                              Status Change:{" "}
                                            </span>
                                            <span
                                              style={{
                                                fontWeight: 600,
                                                color: "#0f172a",
                                              }}
                                            >
                                              {String(
                                                event.metadata.previousStatus,
                                              )}{" "}
                                              →{" "}
                                              {String(event.metadata.newStatus)}
                                            </span>
                                          </div>
                                        )}
                                      {Boolean(
                                        event.metadata.cancellationReason,
                                      ) && (
                                        <div>
                                          <span
                                            style={{
                                              color: "#b91c1c",
                                              fontWeight: 500,
                                            }}
                                          >
                                            Reason:{" "}
                                          </span>
                                          <span style={{ color: "#0f172a" }}>
                                            {String(
                                              event.metadata.cancellationReason,
                                            )}
                                          </span>
                                        </div>
                                      )}
                                      {Boolean(event.metadata.category) && (
                                        <div>
                                          <span
                                            style={{
                                              color: "#64748b",
                                              fontWeight: 500,
                                            }}
                                          >
                                            Category:{" "}
                                          </span>
                                          <span style={{ color: "#0f172a" }}>
                                            {String(event.metadata.category)}
                                          </span>
                                        </div>
                                      )}
                                      {Boolean(event.metadata.notes) && (
                                        <div>
                                          <span
                                            style={{
                                              color: "#64748b",
                                              fontWeight: 500,
                                            }}
                                          >
                                            Notes:{" "}
                                          </span>
                                          <span style={{ color: "#0f172a" }}>
                                            {String(event.metadata.notes)}
                                          </span>
                                        </div>
                                      )}
                                    </div>
                                  )}
                              </div>
                            </div>
                          );
                        })}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* ── Action Feedback / Error Banner ─────────────────────────────── */}
        {actionError && (
          <div
            style={{
              padding: "10px 24px",
              backgroundColor: "#fef2f2",
              borderTop: "1px solid #fecaca",
              color: "#b91c1c",
              fontSize: "12px",
              fontWeight: 500,
              display: "flex",
              alignItems: "center",
              gap: "6px",
            }}
          >
            <AlertTriangleIcon size={14} />
            <span>{actionError}</span>
          </div>
        )}

        {/* ── Fixed Footer Action Bar ────────────────────────────────────── */}
        <footer
          style={{
            padding: "16px 24px",
            borderTop: "1px solid var(--color-border-subtle, #e2e8f0)",
            backgroundColor: "var(--color-bg-surface, #ffffff)",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "12px",
            flexShrink: 0,
            flexWrap: "wrap",
          }}
        >
          {/* Left: Cancellation Option for eligible states & office roles */}
          <div>
            {canCancel && (
              <button
                type="button"
                onClick={() => {
                  setCancelError(null);
                  setCancelReason("");
                  setIsCancelModalOpen(true);
                }}
                style={{
                  padding: "8px 14px",
                  borderRadius: "6px",
                  border: "1px solid #fecaca",
                  backgroundColor: "#fef2f2",
                  color: "#b91c1c",
                  fontSize: "12px",
                  fontWeight: 600,
                  cursor: "pointer",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  minHeight: "38px",
                }}
              >
                <BanIcon size={14} />
                <span>Cancel Work Order</span>
              </button>
            )}
          </div>

          {/* Right: Primary Lifecycle Action */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "8px",
              marginLeft: "auto",
            }}
          >
            {/* Draft: Assign Technician */}
            {workOrder.status === "Draft" &&
              (canAssignOnDraft ? (
                <button
                  type="button"
                  onClick={() => setIsAssigningMode(true)}
                  style={{
                    padding: "10px 18px",
                    borderRadius: "6px",
                    border: "none",
                    backgroundColor: "#1d4ed8",
                    color: "#ffffff",
                    fontSize: "13px",
                    fontWeight: 600,
                    cursor: "pointer",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "6px",
                    minHeight: "44px",
                  }}
                >
                  <UserIcon size={14} />
                  <span>Assign Technician</span>
                </button>
              ) : (
                <span style={readOnlyNoticeStyle}>
                  Draft backlog · Awaiting office assignment
                </span>
              ))}

            {/* Active States: Reassign / Unassign option */}
            {(workOrder.status === "Assigned" ||
              workOrder.status === "Accepted" ||
              workOrder.status === "En route" ||
              workOrder.status === "On site") &&
              (canReassignActive ? (
                <div
                  style={{ display: "flex", alignItems: "center", gap: "8px" }}
                >
                  <button
                    type="button"
                    onClick={() => setIsAssigningMode(true)}
                    style={{
                      padding: "10px 16px",
                      borderRadius: "6px",
                      border: "1px solid #cbd5e1",
                      backgroundColor: "#ffffff",
                      color: "#0f172a",
                      fontSize: "13px",
                      fontWeight: 600,
                      cursor: "pointer",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "6px",
                      minHeight: "44px",
                    }}
                  >
                    <RotateIcon size={14} />
                    <span>Reassign Technician</span>
                  </button>
                  {assignedTech && onUnassignTechnician && (
                    <button
                      type="button"
                      onClick={() => setIsUnassignModalOpen(true)}
                      style={{
                        padding: "10px 16px",
                        borderRadius: "6px",
                        border: "1px solid #fecaca",
                        backgroundColor: "#fef2f2",
                        color: "#dc2626",
                        fontSize: "13px",
                        fontWeight: 600,
                        cursor: "pointer",
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "6px",
                        minHeight: "44px",
                      }}
                    >
                      <UserMinusIcon size={14} />
                      <span>Unassign</span>
                    </button>
                  )}
                </div>
              ) : (
                <span style={readOnlyNoticeStyle}>
                  Field execution in progress
                </span>
              ))}

            {/* Work Completed: Review Only */}
            {workOrder.status === "Work completed" && (
              <span style={readOnlyNoticeStyle}>
                Work completed · Awaiting customer signature
              </span>
            )}

            {/* Customer Confirmed: Manager/Owner close; Dispatcher read-only */}
            {workOrder.status === "Customer confirmed" &&
              (canClose ? (
                /* Primary Close Action in Technical Cobalt #1D4ED8 (NOT green) */
                <button
                  type="button"
                  onClick={handleConfirmClose}
                  disabled={actionLoading}
                  style={{
                    padding: "10px 20px",
                    borderRadius: "6px",
                    border: "none",
                    backgroundColor: "#1d4ed8",
                    color: "#ffffff",
                    fontSize: "13px",
                    fontWeight: 600,
                    cursor: actionLoading ? "not-allowed" : "pointer",
                    opacity: actionLoading ? 0.7 : 1,
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "8px",
                    minHeight: "44px",
                    boxShadow: "0 1px 2px rgba(0, 0, 0, 0.05)",
                  }}
                >
                  <CheckIcon size={16} />
                  <span>
                    {actionLoading ? "Closing..." : "Close Work Order"}
                  </span>
                </button>
              ) : (
                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    gap: "4px",
                    alignItems: "flex-end",
                  }}
                >
                  <button
                    type="button"
                    disabled
                    style={{
                      padding: "10px 18px",
                      borderRadius: "6px",
                      backgroundColor: "#f1f5f9",
                      border: "1px solid #cbd5e1",
                      color: "#94a3b8",
                      fontSize: "13px",
                      fontWeight: 600,
                      cursor: "not-allowed",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "6px",
                      minHeight: "44px",
                    }}
                  >
                    <LockIcon size={14} />
                    <span>Close Work Order</span>
                  </button>
                  <span style={{ fontSize: "11px", color: "#64748b" }}>
                    Requires Operations Manager or Owner authorization to close
                  </span>
                </div>
              ))}

            {/* Closed: Terminal state */}
            {workOrder.status === "Closed" && (
              <div
                style={{
                  padding: "8px 12px",
                  borderRadius: "6px",
                  backgroundColor: "#f1f5f9",
                  border: "1px solid #cbd5e1",
                  color: "#475569",
                  fontSize: "12px",
                  fontWeight: 500,
                  display: "flex",
                  alignItems: "center",
                  gap: "6px",
                }}
              >
                <CheckCircleIcon size={14} />
                <span>
                  Closed on{" "}
                  {formatDateTime(workOrder.closedAt || workOrder.updatedAt)} ·
                  Archived
                </span>
              </div>
            )}

            {/* Cancelled: Terminal state */}
            {workOrder.status === "Cancelled" && (
              <div
                style={{
                  padding: "8px 12px",
                  borderRadius: "6px",
                  backgroundColor: "#fef2f2",
                  border: "1px solid #fecaca",
                  color: "#991b1b",
                  fontSize: "12px",
                  fontWeight: 500,
                  display: "flex",
                  alignItems: "center",
                  gap: "6px",
                }}
              >
                <BanIcon size={14} />
                <span>Work Order cancelled · Read-only</span>
              </div>
            )}
          </div>
        </footer>
      </aside>

      {/* ── Step 3C: Cancellation Modal Dialog ─────────────────────────────── */}
      {isCancelModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="cancel-wo-modal-title"
          aria-describedby="cancel-wo-modal-desc"
          style={{
            position: "fixed",
            inset: 0,
            backgroundColor: "rgba(15, 23, 42, 0.6)",
            zIndex: 100,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "16px",
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget && !cancelLoading) {
              setIsCancelModalOpen(false);
            }
          }}
        >
          <div
            style={{
              backgroundColor: "#ffffff",
              borderRadius: "8px",
              maxWidth: "480px",
              width: "100%",
              boxShadow:
                "0 20px 25px -5px rgba(0, 0, 0, 0.2), 0 8px 10px -6px rgba(0, 0, 0, 0.1)",
              border: "1px solid #cbd5e1",
              overflow: "hidden",
              display: "flex",
              flexDirection: "column",
            }}
          >
            <div
              style={{
                padding: "20px 24px",
                borderBottom: "1px solid #e2e8f0",
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                  color: "#b91c1c",
                  marginBottom: "6px",
                }}
              >
                <AlertTriangleIcon size={18} />
                <h2
                  id="cancel-wo-modal-title"
                  style={{
                    fontSize: "16px",
                    fontWeight: 700,
                    margin: 0,
                    color: "#0f172a",
                  }}
                >
                  Cancel Work Order {workOrder.reference}
                </h2>
              </div>
              <p
                id="cancel-wo-modal-desc"
                style={{
                  fontSize: "13px",
                  color: "#64748b",
                  margin: 0,
                  lineHeight: 1.5,
                }}
              >
                Cancelling this work order is a permanent operational action. It
                immediately revokes technician assignment, flags the order as
                Cancelled, and records the cancellation in the audit history.
              </p>
            </div>

            <div
              style={{
                padding: "20px 24px",
                display: "flex",
                flexDirection: "column",
                gap: "12px",
              }}
            >
              <label
                htmlFor="cancel-reason-input"
                style={{
                  fontSize: "12px",
                  fontWeight: 600,
                  color: "#334155",
                }}
              >
                Cancellation Reason <span style={{ color: "#dc2626" }}>*</span>
              </label>
              <textarea
                ref={cancelTextareaRef}
                id="cancel-reason-input"
                value={cancelReason}
                onChange={(e) => {
                  setCancelReason(e.target.value);
                  if (cancelError) setCancelError(null);
                }}
                placeholder="State the operational reason for cancellation (e.g. customer request, site inaccessible, duplicate order)..."
                rows={3}
                style={{
                  width: "100%",
                  padding: "10px 12px",
                  fontSize: "13px",
                  lineHeight: 1.5,
                  borderRadius: "6px",
                  border: cancelError
                    ? "1px solid #dc2626"
                    : "1px solid #cbd5e1",
                  outline: "none",
                  fontFamily: "inherit",
                  resize: "vertical",
                }}
              />
              {cancelError && (
                <div
                  style={{
                    fontSize: "12px",
                    color: "#dc2626",
                    display: "flex",
                    alignItems: "center",
                    gap: "4px",
                  }}
                >
                  <AlertTriangleIcon size={14} />
                  <span>{cancelError}</span>
                </div>
              )}
            </div>

            <div
              style={{
                padding: "16px 24px",
                backgroundColor: "#f8fafc",
                borderTop: "1px solid #e2e8f0",
                display: "flex",
                justifyContent: "flex-end",
                gap: "8px",
              }}
            >
              <button
                type="button"
                onClick={() => {
                  setIsCancelModalOpen(false);
                  setCancelReason("");
                  setCancelError(null);
                }}
                disabled={cancelLoading}
                style={{
                  padding: "8px 16px",
                  borderRadius: "6px",
                  border: "1px solid #cbd5e1",
                  backgroundColor: "#ffffff",
                  color: "#334155",
                  fontSize: "13px",
                  fontWeight: 500,
                  cursor: cancelLoading ? "not-allowed" : "pointer",
                  minHeight: "40px",
                }}
              >
                Keep Work Order
              </button>
              <button
                type="button"
                onClick={handleConfirmCancel}
                disabled={cancelLoading}
                style={{
                  padding: "8px 18px",
                  borderRadius: "6px",
                  border: "none",
                  backgroundColor: "#dc2626",
                  color: "#ffffff",
                  fontSize: "13px",
                  fontWeight: 600,
                  cursor: cancelLoading ? "not-allowed" : "pointer",
                  opacity: cancelLoading ? 0.7 : 1,
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "6px",
                  minHeight: "40px",
                }}
              >
                {cancelLoading ? (
                  <>
                    <RotateIcon
                      size={14}
                      style={{ animation: "spin 1s linear infinite" }}
                    />
                    <span>Cancelling...</span>
                  </>
                ) : (
                  <>
                    <BanIcon size={14} />
                    <span>Confirm Cancellation</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Unassign Technician Confirmation Modal Dialog ─────────────────── */}
      {isUnassignModalOpen && workOrder && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="unassign-modal-title"
          aria-describedby="unassign-modal-desc"
          style={{
            position: "fixed",
            inset: 0,
            backgroundColor: "rgba(15, 23, 42, 0.6)",
            zIndex: 100,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "16px",
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget && !unassignLoading) {
              setIsUnassignModalOpen(false);
            }
          }}
        >
          <div
            style={{
              backgroundColor: "#ffffff",
              borderRadius: "8px",
              maxWidth: "480px",
              width: "100%",
              boxShadow:
                "0 20px 25px -5px rgba(0, 0, 0, 0.2), 0 8px 10px -6px rgba(0, 0, 0, 0.1)",
              border: "1px solid #cbd5e1",
              overflow: "hidden",
              display: "flex",
              flexDirection: "column",
            }}
          >
            <div
              style={{
                padding: "20px 24px",
                borderBottom: "1px solid #e2e8f0",
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "8px",
                  color: "#dc2626",
                  marginBottom: "6px",
                }}
              >
                <AlertTriangleIcon size={18} />
                <h2
                  id="unassign-modal-title"
                  style={{
                    fontSize: "16px",
                    fontWeight: 700,
                    margin: 0,
                    color: "#0f172a",
                  }}
                >
                  Unassign Technician
                </h2>
              </div>
              <p
                id="unassign-modal-desc"
                style={{
                  fontSize: "13px",
                  color: "#64748b",
                  margin: 0,
                  lineHeight: 1.5,
                }}
              >
                Are you sure you want to unassign{" "}
                <strong>
                  {assignedTech?.name || "the current technician"}
                </strong>{" "}
                from{" "}
                <strong style={{ fontFamily: "monospace" }}>
                  {workOrder.reference}
                </strong>
                ?
              </p>
            </div>

            <div
              style={{
                padding: "16px 24px",
                backgroundColor: "#f8fafc",
                display: "flex",
                flexDirection: "column",
                gap: "8px",
              }}
            >
              <div style={{ fontSize: "12px", color: "#64748b" }}>
                Work Order:
              </div>
              <div
                style={{ fontSize: "13px", fontWeight: 600, color: "#0f172a" }}
              >
                {workOrder.title}
              </div>
              <div
                style={{
                  fontSize: "12px",
                  color: "#b45309",
                  backgroundColor: "#fef3c7",
                  border: "1px solid #fde68a",
                  borderRadius: "6px",
                  padding: "8px 12px",
                  marginTop: "4px",
                }}
              >
                ⚠️ The work order status will revert to <strong>Draft</strong>{" "}
                and return to the unassigned office backlog.
              </div>
            </div>

            {unassignError && (
              <div
                style={{
                  margin: "12px 24px 0",
                  padding: "10px 14px",
                  backgroundColor: "#fef2f2",
                  border: "1px solid #fecaca",
                  borderRadius: "6px",
                  color: "#b91c1c",
                  fontSize: "12px",
                }}
              >
                {unassignError}
              </div>
            )}

            <div
              style={{
                padding: "16px 24px",
                backgroundColor: "#ffffff",
                borderTop: "1px solid #e2e8f0",
                display: "flex",
                justifyContent: "flex-end",
                gap: "10px",
              }}
            >
              <button
                type="button"
                disabled={unassignLoading}
                onClick={() => setIsUnassignModalOpen(false)}
                style={{
                  padding: "8px 16px",
                  borderRadius: "6px",
                  border: "1px solid #cbd5e1",
                  backgroundColor: "#ffffff",
                  color: "#334155",
                  fontSize: "13px",
                  fontWeight: 600,
                  cursor: unassignLoading ? "not-allowed" : "pointer",
                  minHeight: "40px",
                }}
              >
                Keep Assigned
              </button>
              <button
                type="button"
                disabled={unassignLoading}
                onClick={async () => {
                  if (!onUnassignTechnician) return;
                  try {
                    setUnassignLoading(true);
                    setUnassignError(null);
                    await onUnassignTechnician(workOrder);
                    setIsUnassignModalOpen(false);
                  } catch (err: unknown) {
                    setUnassignError(
                      err instanceof Error
                        ? err.message
                        : "Failed to unassign technician",
                    );
                  } finally {
                    setUnassignLoading(false);
                  }
                }}
                style={{
                  padding: "8px 16px",
                  borderRadius: "6px",
                  border: "none",
                  backgroundColor: "#dc2626",
                  color: "#ffffff",
                  fontSize: "13px",
                  fontWeight: 600,
                  cursor: unassignLoading ? "not-allowed" : "pointer",
                  display: "flex",
                  alignItems: "center",
                  gap: "6px",
                  minHeight: "40px",
                }}
              >
                {unassignLoading ? "Unassigning..." : "Confirm Unassignment"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Step 3E: Lightbox Modal Dialog ─────────────────────────────────── */}
      {lightboxIndex !== null && filteredEvidence[lightboxIndex] && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Photo evidence lightbox"
          style={{
            position: "fixed",
            inset: 0,
            backgroundColor: "rgba(15, 23, 42, 0.9)",
            zIndex: 120,
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            padding: "20px",
          }}
          onClick={(e) => {
            if (e.target === e.currentTarget) setLightboxIndex(null);
          }}
        >
          {/* Top Bar */}
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              color: "#ffffff",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
              <span
                style={{
                  fontSize: "12px",
                  fontWeight: 700,
                  textTransform: "uppercase",
                  padding: "3px 8px",
                  borderRadius: "4px",
                  backgroundColor:
                    filteredEvidence[lightboxIndex].context === "Before"
                      ? "#1e3a8a"
                      : "#065f46",
                }}
              >
                {filteredEvidence[lightboxIndex].context}
              </span>
              <span style={{ fontSize: "13px", color: "#cbd5e1" }}>
                Photo {lightboxIndex + 1} of {filteredEvidence.length}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setLightboxIndex(null)}
              aria-label="Close photo preview"
              style={{
                background: "none",
                border: "none",
                color: "#ffffff",
                cursor: "pointer",
                padding: "8px",
              }}
            >
              <CloseIcon size={22} />
            </button>
          </div>

          {/* Central Image View */}
          <div
            style={{
              flex: 1,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              position: "relative",
              overflow: "hidden",
              margin: "20px 0",
            }}
          >
            {/* Prev button */}
            {filteredEvidence.length > 1 && (
              <button
                type="button"
                onClick={() =>
                  setLightboxIndex((prev) =>
                    prev !== null && prev > 0
                      ? prev - 1
                      : filteredEvidence.length - 1,
                  )
                }
                aria-label="Previous photo"
                style={{
                  position: "absolute",
                  left: "12px",
                  backgroundColor: "rgba(15, 23, 42, 0.7)",
                  border: "1px solid rgba(255, 255, 255, 0.2)",
                  borderRadius: "50%",
                  color: "#ffffff",
                  width: "40px",
                  height: "40px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  cursor: "pointer",
                  zIndex: 2,
                }}
              >
                <ChevronLeftIcon size={20} />
              </button>
            )}

            {(() => {
              const item = filteredEvidence[lightboxIndex];
              const isDoc =
                item.type === "document" ||
                item.mimeType === "application/pdf" ||
                item.fileUri.toLowerCase().endsWith(".pdf");

              if (isDoc) {
                return (
                  <div
                    style={{
                      maxWidth: "480px",
                      width: "100%",
                      backgroundColor: "#ffffff",
                      borderRadius: "8px",
                      padding: "32px 24px",
                      textAlign: "center",
                      boxShadow: "0 20px 25px -5px rgba(0, 0, 0, 0.2)",
                    }}
                  >
                    <div
                      style={{
                        width: "64px",
                        height: "64px",
                        borderRadius: "32px",
                        backgroundColor: "#fee2e2",
                        color: "#b91c1c",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        margin: "0 auto 16px",
                      }}
                    >
                      <FileTextIcon size={32} />
                    </div>
                    <h3
                      style={{
                        fontSize: "16px",
                        fontWeight: 700,
                        color: "#0f172a",
                        marginBottom: "6px",
                      }}
                    >
                      {item.fileName || item.caption || "Document Evidence"}
                    </h3>
                    <p
                      style={{
                        fontSize: "13px",
                        color: "#64748b",
                        marginBottom: "20px",
                      }}
                    >
                      {item.fileSizeBytes
                        ? `${(item.fileSizeBytes / 1024).toFixed(1)} KB • `
                        : ""}
                      Attached on {formatDateTime(item.capturedAt)}
                    </p>
                    <a
                      href={resolveFileUrl(item.fileUri)}
                      target="_blank"
                      rel="noopener noreferrer"
                      download={item.fileName || "inspection-document.pdf"}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: "6px",
                        padding: "10px 20px",
                        backgroundColor: "#1d4ed8",
                        color: "#ffffff",
                        borderRadius: "6px",
                        fontSize: "13px",
                        fontWeight: 600,
                        textDecoration: "none",
                      }}
                    >
                      <span>Download / View Document</span>
                      <span>↗</span>
                    </a>
                  </div>
                );
              }

              return (
                <img
                  src={item.fileUri}
                  alt={item.caption || "Evidence photo"}
                  style={{
                    maxWidth: "100%",
                    maxHeight: "100%",
                    objectFit: "contain",
                    borderRadius: "4px",
                  }}
                />
              );
            })()}

            {/* Next button */}
            {filteredEvidence.length > 1 && (
              <button
                type="button"
                onClick={() =>
                  setLightboxIndex((prev) =>
                    prev !== null && prev < filteredEvidence.length - 1
                      ? prev + 1
                      : 0,
                  )
                }
                aria-label="Next photo"
                style={{
                  position: "absolute",
                  right: "12px",
                  backgroundColor: "rgba(15, 23, 42, 0.7)",
                  border: "1px solid rgba(255, 255, 255, 0.2)",
                  borderRadius: "50%",
                  color: "#ffffff",
                  width: "40px",
                  height: "40px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  cursor: "pointer",
                  zIndex: 2,
                }}
              >
                <ChevronRightIcon size={20} />
              </button>
            )}
          </div>

          {/* Bottom Bar: Caption & Timestamp */}
          <div
            style={{
              color: "#ffffff",
              textAlign: "center",
              display: "flex",
              flexDirection: "column",
              gap: "4px",
            }}
          >
            <div style={{ fontSize: "14px", fontWeight: 600 }}>
              {filteredEvidence[lightboxIndex].caption || "No caption recorded"}
            </div>
            <div style={{ fontSize: "12px", color: "#94a3b8" }}>
              Captured on{" "}
              {formatDateTime(filteredEvidence[lightboxIndex].capturedAt)}
            </div>
          </div>
        </div>
      )}

      {/* ── Scoped Drawer Styles (Responsive Sizing & Reduced Motion) ──── */}
      <style>{`
        .wo-drawer-backdrop {
          position: fixed;
          inset: 0;
          background-color: rgba(15, 23, 42, 0.4);
          z-index: 50;
          animation: wo-backdrop-fade-in 150ms ease forwards;
        }

        .wo-drawer-shell {
          position: fixed;
          top: 0;
          right: 0;
          bottom: 0;
          z-index: 60;
          display: flex;
          flex-direction: column;
          background-color: var(--color-bg-surface, #ffffff);
          box-shadow: -8px 0 32px rgba(15, 23, 42, 0.16), -1px 0 0 rgba(15, 23, 42, 0.08);
          animation: wo-drawer-slide-in 220ms cubic-bezier(0.16, 1, 0.3, 1) forwards;
          outline: none;
          width: 560px;
          max-width: 100vw;
        }

        .wo-drawer-close-btn:hover {
          background-color: var(--color-bg-surface-raised, #f1f3f5) !important;
          border-color: var(--color-border-strong, #cbd5e1) !important;
          color: var(--color-text-primary, #0f172a) !important;
        }

        /* Responsive Breakpoints:
           >=1440px: 560px
           1280px-1439px: 520px
           1024px-1279px: 480px
           768px-1023px: min(90vw, 460px)
           <768px: 100vw (full-screen)
        */
        @media (max-width: 1439px) and (min-width: 1280px) {
          .wo-drawer-shell {
            width: 520px;
          }
        }

        @media (max-width: 1279px) and (min-width: 1024px) {
          .wo-drawer-shell {
            width: 480px;
          }
        }

        @media (max-width: 1023px) and (min-width: 768px) {
          .wo-drawer-shell {
            width: min(90vw, 460px);
          }
        }

        @media (max-width: 767px) {
          .wo-drawer-shell {
            width: 100vw;
          }
        }

        @keyframes wo-backdrop-fade-in {
          from { opacity: 0; }
          to   { opacity: 1; }
        }

        @keyframes wo-drawer-slide-in {
          from { transform: translateX(100%); }
          to   { transform: translateX(0); }
        }

        /* Reduced-motion preference */
        @media (prefers-reduced-motion: reduce) {
          .wo-drawer-backdrop,
          .wo-drawer-shell {
            animation: none !important;
            transition: none !important;
          }
        }

        /* Focus rings adhere to design system token */
        .wo-drawer-shell :focus-visible {
          outline: 2px solid var(--color-border-focus, #2563eb);
          outline-offset: 2px;
          border-radius: 4px;
        }
      `}</style>
    </>
  );
}

// ---------------------------------------------------------------------------
// Helpers & Micro-Components
// ---------------------------------------------------------------------------

function SectionLabel({ label }: { label: string }) {
  return (
    <div
      style={{
        fontSize: "11px",
        fontWeight: 600,
        letterSpacing: "0.05em",
        textTransform: "uppercase",
        color: "#475569",
        marginBottom: "6px",
      }}
    >
      {label}
    </div>
  );
}

function FieldLabel({ label }: { label: string }) {
  return (
    <div
      style={{
        fontSize: "11px",
        color: "#64748b",
        fontWeight: 500,
        marginBottom: "2px",
        textTransform: "uppercase",
        letterSpacing: "0.025em",
      }}
    >
      {label}
    </div>
  );
}

const timestampValStyle: React.CSSProperties = {
  fontSize: "12px",
  color: "#0f172a",
  fontWeight: 600,
  fontVariantNumeric: "tabular-nums",
};

const readOnlyNoticeStyle: React.CSSProperties = {
  fontSize: "12px",
  color: "#64748b",
  fontStyle: "italic",
};

function getTabStyle(isActive: boolean): React.CSSProperties {
  return {
    padding: "12px 14px",
    fontSize: "13px",
    fontWeight: isActive ? 600 : 500,
    color: isActive ? "#1d4ed8" : "#475569",
    backgroundColor: "transparent",
    border: "none",
    borderBottom: isActive ? "2px solid #1d4ed8" : "2px solid transparent",
    cursor: "pointer",
    minHeight: "44px",
    display: "inline-flex",
    alignItems: "center",
    transition: "all 120ms ease",
  };
}

// ---------------------------------------------------------------------------
// Audit Action Formatting Helpers
// ---------------------------------------------------------------------------

function getAuditActionIcon(action: string) {
  switch (action) {
    case "work_order_created":
      return <FileTextIcon size={14} />;
    case "work_order_assigned":
      return <UserIcon size={14} />;
    case "user_signed_in":
      return <UserIcon size={14} />;
    case "status_changed":
      return <RotateIcon size={14} />;
    case "blocked_flag_set":
      return <AlertTriangleIcon size={14} />;
    case "blocked_flag_cleared":
      return <CheckCircleIcon size={14} />;
    case "checklist_submitted":
      return <ClipboardListIcon size={14} />;
    case "evidence_added":
      return <ImageIcon size={14} />;
    case "signature_captured":
      return <PenToolIcon size={14} />;
    case "work_order_closed":
      return <CheckCircleIcon size={14} />;
    case "work_order_cancelled":
      return <BanIcon size={14} />;
    default:
      return <ClockIcon size={14} />;
  }
}

function getAuditIconBg(action: string) {
  if (action === "work_order_cancelled" || action === "blocked_flag_set")
    return "#fef2f2";
  if (action === "work_order_closed" || action === "blocked_flag_cleared")
    return "#f0fdf4";
  if (action === "signature_captured") return "#f5f3ff";
  if (action === "user_signed_in") return "#eff6ff";
  return "#f1f5f9";
}

function getAuditIconBorder(action: string) {
  if (action === "work_order_cancelled" || action === "blocked_flag_set")
    return "#fecaca";
  if (action === "work_order_closed" || action === "blocked_flag_cleared")
    return "#bbf7d0";
  if (action === "signature_captured") return "#ddd6fe";
  if (action === "user_signed_in") return "#bfdbfe";
  return "#cbd5e1";
}

function getAuditIconColor(action: string) {
  if (action === "work_order_cancelled" || action === "blocked_flag_set")
    return "#dc2626";
  if (action === "work_order_closed" || action === "blocked_flag_cleared")
    return "#166534";
  if (action === "signature_captured") return "#7c3aed";
  if (action === "user_signed_in") return "#1d4ed8";
  return "#475569";
}

// ---------------------------------------------------------------------------
// Inline Status & Priority Badges (Adhering strictly to Design System v2.0)
// ---------------------------------------------------------------------------

function StatusBadge({ status }: { status: string }) {
  const defaultStyle = { bg: "#f1f3f5", border: "#cbd5e1", text: "#334155" };
  const style = STATUS_BADGE_STYLES[status] ?? defaultStyle;
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        fontSize: "11px",
        fontWeight: 600,
        letterSpacing: "0.04em",
        padding: "2px 8px",
        borderRadius: "4px",
        backgroundColor: style.bg,
        border: `1px solid ${style.border}`,
        color: style.text,
      }}
    >
      {status}
    </span>
  );
}

function PriorityBadge({ priority }: { priority: string }) {
  const upper = priority.charAt(0).toUpperCase() + priority.slice(1);
  const color =
    priority === "urgent"
      ? "#b91c1c"
      : priority === "high"
        ? "#92400e"
        : priority === "medium"
          ? "#1d4ed8"
          : "#475569";
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        fontSize: "11px",
        fontWeight: 600,
        letterSpacing: "0.04em",
        padding: "2px 8px",
        borderRadius: "4px",
        backgroundColor: "var(--color-bg-surface-raised, #f1f3f5)",
        border: "1px solid var(--color-border-subtle, #e2e8f0)",
        color,
      }}
    >
      {upper}
    </span>
  );
}

const STATUS_BADGE_STYLES: Record<
  string,
  { bg: string; border: string; text: string }
> = {
  Draft: { bg: "#f1f3f5", border: "#cbd5e1", text: "#334155" },
  Assigned: { bg: "#f1f3f5", border: "#cbd5e1", text: "#334155" },
  Accepted: { bg: "#f0f9ff", border: "#bae6fd", text: "#0369a1" },
  "En route": { bg: "#f0f9ff", border: "#bae6fd", text: "#075985" },
  "On site": { bg: "#eff6ff", border: "#bfdbfe", text: "#1d4ed8" },
  "Work completed": { bg: "#f5f3ff", border: "#ddd6fe", text: "#5b21b6" },
  "Customer confirmed": { bg: "#ecfdf5", border: "#a7f3d0", text: "#047857" },
  Closed: { bg: "#f1f3f5", border: "#cbd5e1", text: "#475569" },
  Cancelled: { bg: "#f1f3f5", border: "#cbd5e1", text: "#475569" },
};
