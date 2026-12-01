"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import { createPortal } from "react-dom";
import type {
  Customer,
  Site,
  Asset,
  Technician,
  ChecklistTemplate,
  WorkOrder,
  WorkOrderPriority,
  CreateWorkOrderDto,
} from "@fieldops/shared";
import { getEndOfDayIso } from "@fieldops/shared";
import { useToast } from "./ToastProvider";

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

export interface CreateWorkOrderModalProps {
  isOpen: boolean;
  onClose: () => void;
  triggerRef: React.RefObject<HTMLElement | null>;
  customers: Customer[];
  sites: Site[];
  assets: Asset[];
  technicians: Technician[];
  checklistTemplates: ChecklistTemplate[];
  activeOrgId: string;
  activeRole?: string;
  orgTimezone?: string;
  onSubmitCreate: (
    dto: CreateWorkOrderDto,
    isDispatch: boolean,
  ) => Promise<WorkOrder>;
  onCreateCustomer?: (input: {
    name: string;
    contactEmail?: string;
    contactPhone?: string;
  }) => Promise<string>;
  onCreateSite?: (input: {
    customerId: string;
    name: string;
    addressLine1: string;
    city: string;
    stateOrProvince: string;
    postalCode: string;
  }) => Promise<string>;
  onCreateAsset?: (input: {
    siteId: string;
    name: string;
    assetTag?: string;
    modelNumber?: string;
    serialNumber?: string;
  }) => Promise<string>;
}

// ---------------------------------------------------------------------------
// Icons (Standard Lucide SVG)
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

function CloseIcon(props: IconProps) {
  return (
    <IconWrapper {...props}>
      <line x1="18" y1="6" x2="6" y2="18" />
      <line x1="6" y1="6" x2="18" y2="18" />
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

function AlertTriangleIcon(props: IconProps) {
  return (
    <IconWrapper {...props}>
      <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
      <line x1="12" y1="9" x2="12" y2="13" />
      <line x1="12" y1="17" x2="12.01" y2="17" />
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

function ArrowLeftIcon(props: IconProps) {
  return (
    <IconWrapper {...props}>
      <line x1="19" y1="12" x2="5" y2="12" />
      <polyline points="12 19 5 12 12 5" />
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

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function CreateWorkOrderModal({
  isOpen,
  onClose,
  triggerRef,
  customers = [],
  sites = [],
  assets = [],
  technicians = [],
  checklistTemplates = [],
  activeOrgId,
  activeRole = "dispatcher",
  orgTimezone = "Africa/Lagos",
  onSubmitCreate,
  onCreateCustomer,
  onCreateSite,
  onCreateAsset,
}: CreateWorkOrderModalProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const firstInputRef = useRef<HTMLInputElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  // Workflow steps: 'form' (details) -> 'dispatch_confirmation' (technician & lock confirmation)
  const [step, setStep] = useState<"form" | "dispatch_confirmation">("form");

  // Form Fields
  const [title, setTitle] = useState("");
  const [instructions, setInstructions] = useState("");
  const [priority, setPriority] = useState<WorkOrderPriority>("medium");
  const [customerId, setCustomerId] = useState("");
  const [siteId, setSiteId] = useState("");
  const [assetId, setAssetId] = useState("");
  const [dueAt, setDueAt] = useState("");
  const [checklistTemplateId, setChecklistTemplateId] = useState("");
  const [selectedTechId, setSelectedTechId] = useState("");

  // Validation & Submission States
  const toast = useToast();
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Inline Quick-Create States for Customer / Site / Asset
  const [creatingEntity, setCreatingEntity] = useState<
    "customer" | "site" | "asset" | null
  >(null);
  const [isCreatingEntity, setIsCreatingEntity] = useState(false);
  const [newCustomerName, setNewCustomerName] = useState("");
  const [newCustomerEmail, setNewCustomerEmail] = useState("");
  const [newCustomerPhone, setNewCustomerPhone] = useState("");
  const [newSiteName, setNewSiteName] = useState("");
  const [newSiteAddress, setNewSiteAddress] = useState("");
  const [newSiteCity, setNewSiteCity] = useState("");
  const [newSiteState, setNewSiteState] = useState("");
  const [newSitePostal, setNewSitePostal] = useState("");
  const [newAssetName, setNewAssetName] = useState("");
  const [newAssetTag, setNewAssetTag] = useState("");
  const [newAssetModel, setNewAssetModel] = useState("");
  const [newAssetSerial, setNewAssetSerial] = useState("");

  // Active technicians only
  const availableTechnicians = technicians.filter((t) => t.isActive !== false);

  // Cascading facility resolution
  const availableSites = sites.filter((s) => s.customerId === customerId);
  const availableAssets = assets.filter((a) => a.siteId === siteId);

  // Selected entities for summary
  const selectedCustomer = customers.find((c) => c.id === customerId);
  const selectedSite = sites.find((s) => s.id === siteId);
  const selectedAsset = assets.find((a) => a.id === assetId);
  const selectedTemplate = checklistTemplates.find(
    (t) => t.id === checklistTemplateId,
  );
  const selectedTechnician = technicians.find((t) => t.id === selectedTechId);

  // Initialize or reset form when modal opens
  useEffect(() => {
    if (isOpen) {
      setStep("form");
      setTitle("");
      setInstructions("");
      setPriority("medium");
      setCustomerId("");
      setSiteId("");
      setAssetId("");
      setDueAt("");
      setChecklistTemplateId("");
      setSelectedTechId("");
      setFieldErrors({});
        setIsSubmitting(false);
    }
  }, [isOpen]);

  // Handle Customer Change (clears dependent site & asset selections)
  const handleCustomerChange = (newCustId: string) => {
    setCustomerId(newCustId);
    setSiteId("");
    setAssetId("");
    setFieldErrors((prev) => ({ ...prev, customer: "", site: "", asset: "" }));
  };

  // Handle Site Change (clears dependent asset selection)
  const handleSiteChange = (newSiteId: string) => {
    setSiteId(newSiteId);
    setAssetId("");
    setFieldErrors((prev) => ({ ...prev, site: "", asset: "" }));
  };

  const handleQuickCreateCustomer = async () => {
    if (!onCreateCustomer) return;
    const name = newCustomerName.trim();
    if (!name) {
      toast.error("Enter a customer name.");
      return;
    }
    setIsCreatingEntity(true);
    try {
      const createdId = await onCreateCustomer({
        name,
        contactEmail: newCustomerEmail.trim() || undefined,
        contactPhone: newCustomerPhone.trim() || undefined,
      });
      setCustomerId(createdId);
      setSiteId("");
      setAssetId("");
      setNewCustomerName("");
      setNewCustomerEmail("");
      setNewCustomerPhone("");
      setCreatingEntity(null);
      setFieldErrors((prev) => ({ ...prev, customer: "" }));
      toast.success(`Customer ${name} added`);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Unable to create customer.",
      );
    } finally {
      setIsCreatingEntity(false);
    }
  };

  const handleQuickCreateSite = async () => {
    if (!onCreateSite || !customerId) return;
    const name = newSiteName.trim();
    const addressLine1 = newSiteAddress.trim();
    const city = newSiteCity.trim();
    const stateOrProvince = newSiteState.trim();
    const postalCode = newSitePostal.trim();
    if (!name || !addressLine1 || !city || !stateOrProvince || !postalCode) {
      toast.error("Fill in site name, address, city, state, and postal code.");
      return;
    }
    setIsCreatingEntity(true);
    try {
      const createdId = await onCreateSite({
        customerId,
        name,
        addressLine1,
        city,
        stateOrProvince,
        postalCode,
      });
      setSiteId(createdId);
      setAssetId("");
      setNewSiteName("");
      setNewSiteAddress("");
      setNewSiteCity("");
      setNewSiteState("");
      setNewSitePostal("");
      setCreatingEntity(null);
      setFieldErrors((prev) => ({ ...prev, site: "" }));
      toast.success(`Site ${name} added`);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Unable to create site.",
      );
    } finally {
      setIsCreatingEntity(false);
    }
  };

  const handleQuickCreateAsset = async () => {
    if (!onCreateAsset || !siteId) return;
    const name = newAssetName.trim();
    if (!name) {
      toast.error("Enter an asset name.");
      return;
    }
    setIsCreatingEntity(true);
    try {
      const createdId = await onCreateAsset({
        siteId,
        name,
        assetTag: newAssetTag.trim() || undefined,
        modelNumber: newAssetModel.trim() || undefined,
        serialNumber: newAssetSerial.trim() || undefined,
      });
      setAssetId(createdId);
      setNewAssetName("");
      setNewAssetTag("");
      setNewAssetModel("");
      setNewAssetSerial("");
      setCreatingEntity(null);
      setFieldErrors((prev) => ({ ...prev, asset: "" }));
      toast.success(`Asset ${name} added`);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Unable to create asset.",
      );
    } finally {
      setIsCreatingEntity(false);
    }
  };

  // ── Background isolation (inert & aria-hidden) ──────────────────────────
  useEffect(() => {
    if (!isOpen) return;

    const content = document.querySelector<HTMLElement>(
      "[data-wo-dashboard-content]",
    );
    if (content) {
      content.setAttribute("inert", "");
      content.setAttribute("aria-hidden", "true");
    }

    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    // Focus first input
    const timer = setTimeout(() => {
      firstInputRef.current?.focus();
    }, 50);

    return () => {
      clearTimeout(timer);
      if (content) {
        content.removeAttribute("inert");
        content.removeAttribute("aria-hidden");
      }
      document.body.style.overflow = originalOverflow;
    };
  }, [isOpen]);

  // ── Focus Restoration & Escape Listener ─────────────────────────────────
  const handleDismiss = useCallback(() => {
    onClose();
    if (triggerRef?.current) {
      triggerRef.current.focus();
    }
  }, [onClose, triggerRef]);

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        handleDismiss();
        return;
      }

      // Focus trap cycling inside modal
      if (e.key === "Tab" && dialogRef.current) {
        const focusable = dialogRef.current.querySelectorAll<HTMLElement>(
          'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
        );
        const focusableArr = Array.from(focusable).filter(
          (el) => !el.hasAttribute("disabled") && el.offsetParent !== null,
        );

        if (focusableArr.length === 0) return;

        const first = focusableArr[0]!;
        const last = focusableArr[focusableArr.length - 1]!;

        if (e.shiftKey) {
          if (
            document.activeElement === first ||
            !dialogRef.current.contains(document.activeElement)
          ) {
            e.preventDefault();
            last.focus();
          }
        } else {
          if (
            document.activeElement === last ||
            !dialogRef.current.contains(document.activeElement)
          ) {
            e.preventDefault();
            first.focus();
          }
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown, true);
    return () => window.removeEventListener("keydown", handleKeyDown, true);
  }, [isOpen, handleDismiss]);

  // ── Form Validation ──────────────────────────────────────────────────────
  const validateForm = (): boolean => {
    const errors: Record<string, string> = {};

    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      errors.title = "Enter a descriptive title for this work order.";
    } else if (trimmedTitle.length < 5) {
      errors.title = "Enter at least 5 characters for the title.";
    }

    const trimmedInstructions = instructions.trim();
    if (!trimmedInstructions) {
      errors.instructions = "Enter operating instructions for field execution.";
    }

    if (!customerId) {
      errors.customer = "Select a customer organization.";
    }

    if (!siteId) {
      errors.site = "Select a facility site.";
    } else {
      // Validate customer-site relationship
      const siteObj = sites.find((s) => s.id === siteId);
      if (siteObj && siteObj.customerId !== customerId) {
        errors.site =
          "Selected site does not belong to the selected customer organization.";
      }
    }

    // Asset selection is optional for general site maintenance or sites without machinery
    if (assetId) {
      const assetObj = assets.find((a) => a.id === assetId);
      if (assetObj && assetObj.siteId !== siteId) {
        errors.asset =
          "Selected asset does not belong to the selected facility site.";
      }
    }

    setFieldErrors(errors);
    const firstError = Object.values(errors)[0];
    if (firstError) toast.error(firstError);
    return Object.keys(errors).length === 0;
  };

  // ── Save as Draft Handler ────────────────────────────────────────────────
  const handleSaveDraft = async () => {
    if (!validateForm()) return;

    const dto: CreateWorkOrderDto = {
      title: title.trim(),
      instructions: instructions.trim(),
      priority,
      customerId,
      siteId,
      assetId: assetId || null,
      assignedTechnicianId: null, // Draft is unassigned
      checklistTemplateId: checklistTemplateId || null,
      dueAt: dueAt ? getEndOfDayIso(dueAt, orgTimezone) : null, // End of calendar day in tenant organization timezone
    };

    setIsSubmitting(true);
    try {
      await onSubmitCreate(dto, false);
      handleDismiss();
    } catch (err: any) {
      const message = err.message || "Failed to create draft work order. Your entered details have been preserved.";
      toast.error(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  // ── Advance to Dispatch Step ─────────────────────────────────────────────
  const handleProceedToDispatch = () => {
    if (!validateForm()) return;

    // Pre-select first available technician if not already selected
    if (!selectedTechId && availableTechnicians.length > 0) {
      setSelectedTechId(availableTechnicians[0]!.id);
    }

    setStep("dispatch_confirmation");
  };

  // ── Confirm & Dispatch Handler ───────────────────────────────────────────
  const handleConfirmDispatch = async () => {

    if (!selectedTechId) {
      const message = "Select a technician to dispatch this work order.";
      setFieldErrors({ technician: message });
      toast.error(message);
      return;
    }

    const techObj = technicians.find((t) => t.id === selectedTechId);
    if (!techObj || techObj.isActive === false) {
      const message = "The selected technician is unavailable. Choose an active technician.";
      setFieldErrors({ technician: message });
      toast.error(message);
      return;
    }

    const dto: CreateWorkOrderDto = {
      title: title.trim(),
      instructions: instructions.trim(),
      priority,
      customerId,
      siteId,
      assetId: assetId || null,
      assignedTechnicianId: selectedTechId, // Assigns immediately
      checklistTemplateId: checklistTemplateId || null,
      dueAt: dueAt ? getEndOfDayIso(dueAt, orgTimezone) : null, // End of calendar day in tenant organization timezone
    };

    setIsSubmitting(true);
    try {
      await onSubmitCreate(dto, true);
      handleDismiss();
    } catch (err: any) {
      const message = err.message || "Dispatch request failed. The work order was not created. Your entered values have been preserved.";
      toast.error(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  const isTechnicianRole = activeRole === "technician";

  const modalContent = (
    <div
      style={{
        position: "fixed",
        inset: 0,
        backgroundColor: "rgba(15, 23, 42, 0.45)",
        backdropFilter: "blur(2px)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 100,
        padding: "16px",
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSubmitting) {
          handleDismiss();
        }
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-wo-title"
        style={{
          backgroundColor: "#ffffff",
          borderRadius: "8px",
          width: "100%",
          maxWidth: "580px",
          maxHeight: "92vh",
          display: "flex",
          flexDirection: "column",
          boxShadow:
            "0 20px 25px -5px rgba(0, 0, 0, 0.15), 0 8px 10px -6px rgba(0, 0, 0, 0.1)",
          border: "1px solid #cbd5e1",
          overflow: "hidden",
        }}
      >
        {/* ── Dialog Header ────────────────────────────────────────────── */}
        <div
          style={{
            padding: "18px 24px",
            borderBottom: "1px solid #e2e8f0",
            display: "flex",
            alignItems: "flex-start",
            justifyContent: "space-between",
            backgroundColor: "#f8fafc",
          }}
        >
          <div>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "8px",
                marginBottom: "4px",
              }}
            >
              {step === "dispatch_confirmation" && (
                <button
                  type="button"
                  onClick={() => setStep("form")}
                  disabled={isSubmitting}
                  aria-label="Back to work order details"
                  style={{
                    background: "none",
                    border: "none",
                    cursor: "pointer",
                    padding: "2px",
                    color: "#1d4ed8",
                    display: "flex",
                    alignItems: "center",
                  }}
                >
                  <ArrowLeftIcon size={16} />
                </button>
              )}
              <h2
                id="create-wo-title"
                style={{
                  fontSize: "17px",
                  fontWeight: 700,
                  color: "#0f172a",
                  margin: 0,
                  fontFamily:
                    'var(--font-heading, "Plus Jakarta Sans", sans-serif)',
                }}
              >
                {step === "form"
                  ? "Create Work Order"
                  : "Dispatch Confirmation"}
              </h2>
            </div>
            <p
              style={{
                fontSize: "12px",
                color: "#64748b",
                margin: 0,
                lineHeight: 1.4,
              }}
            >
              {step === "form"
                ? "Enter operational requirements. Save as an unassigned Draft or dispatch immediately."
                : "Confirm technician allocation and lock the checklist template version at dispatch."}
            </p>
          </div>

          <button
            ref={closeButtonRef}
            type="button"
            onClick={handleDismiss}
            disabled={isSubmitting}
            aria-label="Close dialog"
            style={{
              background: "none",
              border: "none",
              cursor: isSubmitting ? "not-allowed" : "pointer",
              color: "#64748b",
              padding: "6px",
              borderRadius: "4px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <CloseIcon size={18} />
          </button>
        </div>

        {/* ── Dialog Body (Scrollable) ─────────────────────────────────── */}
        <div
          style={{
            padding: "20px 24px",
            overflowY: "auto",
            display: "flex",
            flexDirection: "column",
            gap: "18px",
          }}
        >
          {/* Role block notice if opened by an unauthorized user */}
          {isTechnicianRole && (
            <div
              style={{
                padding: "12px 14px",
                backgroundColor: "#fffbeb",
                border: "1px solid #fef3c7",
                borderRadius: "6px",
                color: "#b45309",
                fontSize: "13px",
                display: "flex",
                alignItems: "center",
                gap: "8px",
              }}
            >
              <AlertTriangleIcon size={16} />
              <span>
                Technicians do not have permission to create or dispatch work
                orders.
              </span>
            </div>
          )}

          {/* ═══════════════════════════════════════════════════════════════ */}
          {/* STEP 1: WORK ORDER DETAILS FORM                                */}
          {/* ═══════════════════════════════════════════════════════════════ */}
          {step === "form" && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleProceedToDispatch();
              }}
              style={{ display: "flex", flexDirection: "column", gap: "16px" }}
            >
              {/* Title */}
              <div>
                <label
                  htmlFor="wo-form-title"
                  style={{
                    display: "block",
                    fontSize: "12px",
                    fontWeight: 600,
                    color: "#0f172a",
                    marginBottom: "4px",
                  }}
                >
                  Work Order Title <span style={{ color: "#b91c1c" }}>*</span>
                </label>
                <input
                  ref={firstInputRef}
                  id="wo-form-title"
                  type="text"
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    if (fieldErrors.title) {
                      setFieldErrors((prev) => ({ ...prev, title: "" }));
                    }
                  }}
                  disabled={isSubmitting || isTechnicianRole}
                  placeholder="e.g. Refrigeration Chiller Quarterly Inspection"
                  style={{
                    width: "100%",
                    padding: "8px 12px",
                    borderRadius: "6px",
                    border: `1px solid ${fieldErrors.title ? "#b91c1c" : "#cbd5e1"}`,
                    fontSize: "13px",
                    outline: "none",
                    boxSizing: "border-box",
                    backgroundColor: isTechnicianRole ? "#f8fafc" : "#ffffff",
                  }}
                />
                {fieldErrors.title && (
                  <div
                    style={{
                      fontSize: "11px",
                      color: "#b91c1c",
                      marginTop: "3px",
                    }}
                  >
                    {fieldErrors.title}
                  </div>
                )}
              </div>

              {/* Instructions */}
              <div>
                <label
                  htmlFor="wo-form-instructions"
                  style={{
                    display: "block",
                    fontSize: "12px",
                    fontWeight: 600,
                    color: "#0f172a",
                    marginBottom: "4px",
                  }}
                >
                  Operating Instructions{" "}
                  <span style={{ color: "#b91c1c" }}>*</span>
                </label>
                <textarea
                  id="wo-form-instructions"
                  value={instructions}
                  onChange={(e) => {
                    setInstructions(e.target.value);
                    if (fieldErrors.instructions) {
                      setFieldErrors((prev) => ({ ...prev, instructions: "" }));
                    }
                  }}
                  disabled={isSubmitting || isTechnicianRole}
                  rows={3}
                  placeholder="Provide precise scope of work, safety requirements, and equipment access notes..."
                  style={{
                    width: "100%",
                    padding: "8px 12px",
                    borderRadius: "6px",
                    border: `1px solid ${fieldErrors.instructions ? "#b91c1c" : "#cbd5e1"}`,
                    fontSize: "13px",
                    outline: "none",
                    resize: "vertical",
                    boxSizing: "border-box",
                    backgroundColor: isTechnicianRole ? "#f8fafc" : "#ffffff",
                    lineHeight: 1.4,
                  }}
                />
                {fieldErrors.instructions && (
                  <div
                    style={{
                      fontSize: "11px",
                      color: "#b91c1c",
                      marginTop: "3px",
                    }}
                  >
                    {fieldErrors.instructions}
                  </div>
                )}
              </div>

              {/* Facility Hierarchy: Customer -> Site -> Asset */}
              <div
                style={{
                  padding: "14px",
                  backgroundColor: "#f8fafc",
                  border: "1px solid #e2e8f0",
                  borderRadius: "6px",
                  display: "flex",
                  flexDirection: "column",
                  gap: "12px",
                }}
              >
                <div
                  style={{
                    fontSize: "11px",
                    fontWeight: 700,
                    textTransform: "uppercase",
                    letterSpacing: "0.05em",
                    color: "#475569",
                  }}
                >
                  Facility & Asset Selection
                </div>

                {/* Customer */}
                <div>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "baseline",
                      marginBottom: "4px",
                    }}
                  >
                    <label
                      htmlFor="wo-form-customer"
                      style={{
                        fontSize: "12px",
                        fontWeight: 600,
                        color: "#0f172a",
                      }}
                    >
                      Customer Organization{" "}
                      <span style={{ color: "#b91c1c" }}>*</span>
                    </label>
                    {onCreateCustomer && !isTechnicianRole && (
                      <button
                        type="button"
                        onClick={() =>
                          setCreatingEntity(
                            creatingEntity === "customer" ? null : "customer",
                          )
                        }
                        style={{
                          fontSize: "11px",
                          fontWeight: 600,
                          color: "#1d4ed8",
                          background: "none",
                          border: "none",
                          padding: 0,
                          cursor: "pointer",
                        }}
                      >
                        {creatingEntity === "customer"
                          ? "Cancel"
                          : "+ New customer"}
                      </button>
                    )}
                  </div>
                  <select
                    id="wo-form-customer"
                    value={customerId}
                    onChange={(e) => handleCustomerChange(e.target.value)}
                    disabled={isSubmitting || isTechnicianRole}
                    style={{
                      width: "100%",
                      padding: "8px 12px",
                      borderRadius: "6px",
                      border: `1px solid ${fieldErrors.customer ? "#b91c1c" : "#cbd5e1"}`,
                      fontSize: "13px",
                      backgroundColor: "#ffffff",
                    }}
                  >
                    <option value="">Select customer organization...</option>
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.accountReference})
                      </option>
                    ))}
                  </select>
                  {creatingEntity === "customer" && (
                    <div
                      style={{
                        marginTop: "8px",
                        padding: "10px",
                        borderRadius: "6px",
                        border: "1px solid #e2e8f0",
                        backgroundColor: "#f8fafc",
                        display: "grid",
                        gap: "8px",
                      }}
                    >
                      <input
                        type="text"
                        placeholder="Customer name *"
                        value={newCustomerName}
                        onChange={(e) => setNewCustomerName(e.target.value)}
                        style={{
                          width: "100%",
                          padding: "7px 10px",
                          borderRadius: "6px",
                          border: "1px solid #cbd5e1",
                          fontSize: "12.5px",
                          backgroundColor: "#ffffff",
                        }}
                      />
                      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "8px" }}>
                        <input
                          type="email"
                          placeholder="Contact email"
                          value={newCustomerEmail}
                          onChange={(e) => setNewCustomerEmail(e.target.value)}
                          style={{
                            width: "100%",
                            padding: "7px 10px",
                            borderRadius: "6px",
                            border: "1px solid #cbd5e1",
                            fontSize: "12.5px",
                            backgroundColor: "#ffffff",
                          }}
                        />
                        <input
                          type="tel"
                          placeholder="Contact phone"
                          value={newCustomerPhone}
                          onChange={(e) => setNewCustomerPhone(e.target.value)}
                          style={{
                            width: "100%",
                            padding: "7px 10px",
                            borderRadius: "6px",
                            border: "1px solid #cbd5e1",
                            fontSize: "12.5px",
                            backgroundColor: "#ffffff",
                          }}
                        />
                      </div>
                      <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px" }}>
                        <button
                          type="button"
                          onClick={handleQuickCreateCustomer}
                          disabled={isCreatingEntity}
                          style={{
                            padding: "6px 12px",
                            borderRadius: "6px",
                            border: "none",
                            backgroundColor: "#1d4ed8",
                            color: "#ffffff",
                            fontSize: "12px",
                            fontWeight: 600,
                            cursor: isCreatingEntity ? "not-allowed" : "pointer",
                          }}
                        >
                          {isCreatingEntity ? "Saving..." : "Add customer"}
                        </button>
                      </div>
                    </div>
                  )}
                  {fieldErrors.customer && (
                    <div
                      style={{
                        fontSize: "11px",
                        color: "#b91c1c",
                        marginTop: "3px",
                      }}
                    >
                      {fieldErrors.customer}
                    </div>
                  )}
                </div>

                {/* Facility Site */}
                <div>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "baseline",
                      marginBottom: "4px",
                    }}
                  >
                    <label
                      htmlFor="wo-form-site"
                      style={{
                        fontSize: "12px",
                        fontWeight: 600,
                        color: "#0f172a",
                      }}
                    >
                      Facility Site <span style={{ color: "#b91c1c" }}>*</span>
                    </label>
                    {onCreateSite && !isTechnicianRole && customerId && (
                      <button
                        type="button"
                        onClick={() =>
                          setCreatingEntity(
                            creatingEntity === "site" ? null : "site",
                          )
                        }
                        style={{
                          fontSize: "11px",
                          fontWeight: 600,
                          color: "#1d4ed8",
                          background: "none",
                          border: "none",
                          padding: 0,
                          cursor: "pointer",
                        }}
                      >
                        {creatingEntity === "site" ? "Cancel" : "+ New site"}
                      </button>
                    )}
                  </div>
                  <select
                    id="wo-form-site"
                    value={siteId}
                    onChange={(e) => handleSiteChange(e.target.value)}
                    disabled={
                      isSubmitting ||
                      isTechnicianRole ||
                      !customerId ||
                      availableSites.length === 0
                    }
                    style={{
                      width: "100%",
                      padding: "8px 12px",
                      borderRadius: "6px",
                      border: `1px solid ${fieldErrors.site ? "#b91c1c" : "#cbd5e1"}`,
                      fontSize: "13px",
                      backgroundColor:
                        !customerId || availableSites.length === 0
                          ? "#f1f5f9"
                          : "#ffffff",
                    }}
                  >
                    {!customerId ? (
                      <option value="">
                        Select a customer organization first
                      </option>
                    ) : availableSites.length === 0 ? (
                      <option value="">
                        No facility sites registered for this customer
                      </option>
                    ) : (
                      <>
                        <option value="">Select facility site...</option>
                        {availableSites.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name} ({s.address})
                          </option>
                        ))}
                      </>
                    )}
                  </select>
                  {creatingEntity === "site" && customerId && (
                    <div
                      style={{
                        marginTop: "8px",
                        padding: "10px",
                        borderRadius: "6px",
                        border: "1px solid #e2e8f0",
                        backgroundColor: "#f8fafc",
                        display: "grid",
                        gap: "8px",
                      }}
                    >
                      <input
                        type="text"
                        placeholder="Site name * (e.g. North Depot)"
                        value={newSiteName}
                        onChange={(e) => setNewSiteName(e.target.value)}
                        style={{
                          width: "100%",
                          padding: "7px 10px",
                          borderRadius: "6px",
                          border: "1px solid #cbd5e1",
                          fontSize: "12.5px",
                          backgroundColor: "#ffffff",
                        }}
                      />
                      <input
                        type="text"
                        placeholder="Address line 1 *"
                        value={newSiteAddress}
                        onChange={(e) => setNewSiteAddress(e.target.value)}
                        style={{
                          width: "100%",
                          padding: "7px 10px",
                          borderRadius: "6px",
                          border: "1px solid #cbd5e1",
                          fontSize: "12.5px",
                          backgroundColor: "#ffffff",
                        }}
                      />
                      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "8px" }}>
                        <input
                          type="text"
                          placeholder="City *"
                          value={newSiteCity}
                          onChange={(e) => setNewSiteCity(e.target.value)}
                          style={{
                            width: "100%",
                            padding: "7px 10px",
                            borderRadius: "6px",
                            border: "1px solid #cbd5e1",
                            fontSize: "12.5px",
                            backgroundColor: "#ffffff",
                          }}
                        />
                        <input
                          type="text"
                          placeholder="State *"
                          value={newSiteState}
                          onChange={(e) => setNewSiteState(e.target.value)}
                          style={{
                            width: "100%",
                            padding: "7px 10px",
                            borderRadius: "6px",
                            border: "1px solid #cbd5e1",
                            fontSize: "12.5px",
                            backgroundColor: "#ffffff",
                          }}
                        />
                        <input
                          type="text"
                          placeholder="Postal code *"
                          value={newSitePostal}
                          onChange={(e) => setNewSitePostal(e.target.value)}
                          style={{
                            width: "100%",
                            padding: "7px 10px",
                            borderRadius: "6px",
                            border: "1px solid #cbd5e1",
                            fontSize: "12.5px",
                            backgroundColor: "#ffffff",
                          }}
                        />
                      </div>
                      <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px" }}>
                        <button
                          type="button"
                          onClick={handleQuickCreateSite}
                          disabled={isCreatingEntity}
                          style={{
                            padding: "6px 12px",
                            borderRadius: "6px",
                            border: "none",
                            backgroundColor: "#1d4ed8",
                            color: "#ffffff",
                            fontSize: "12px",
                            fontWeight: 600,
                            cursor: isCreatingEntity ? "not-allowed" : "pointer",
                          }}
                        >
                          {isCreatingEntity ? "Saving..." : "Add site"}
                        </button>
                      </div>
                    </div>
                  )}
                  {fieldErrors.site && (
                    <div
                      style={{
                        fontSize: "11px",
                        color: "#b91c1c",
                        marginTop: "3px",
                      }}
                    >
                      {fieldErrors.site}
                    </div>
                  )}
                </div>

                {/* Equipment Asset */}
                <div>
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "baseline",
                      marginBottom: "4px",
                    }}
                  >
                    <label
                      htmlFor="wo-form-asset"
                      style={{
                        fontSize: "12px",
                        fontWeight: 600,
                        color: "#0f172a",
                      }}
                    >
                      Target Equipment / Asset
                    </label>
                    <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                      {onCreateAsset && !isTechnicianRole && siteId && (
                        <button
                          type="button"
                          onClick={() =>
                            setCreatingEntity(
                              creatingEntity === "asset" ? null : "asset",
                            )
                          }
                          style={{
                            fontSize: "11px",
                            fontWeight: 600,
                            color: "#1d4ed8",
                            background: "none",
                            border: "none",
                            padding: 0,
                            cursor: "pointer",
                          }}
                        >
                          {creatingEntity === "asset"
                            ? "Cancel"
                            : "+ New asset"}
                        </button>
                      )}
                      <span style={{ fontSize: "11px", color: "#64748b" }}>
                        Optional
                      </span>
                    </div>
                  </div>
                  <select
                    id="wo-form-asset"
                    value={assetId}
                    onChange={(e) => {
                      setAssetId(e.target.value);
                      if (fieldErrors.asset) {
                        setFieldErrors((prev) => ({ ...prev, asset: "" }));
                      }
                    }}
                    disabled={isSubmitting || isTechnicianRole || !siteId}
                    style={{
                      width: "100%",
                      padding: "8px 12px",
                      borderRadius: "6px",
                      border: `1px solid ${fieldErrors.asset ? "#b91c1c" : "#cbd5e1"}`,
                      fontSize: "13px",
                      backgroundColor: !siteId ? "#f1f5f9" : "#ffffff",
                    }}
                  >
                    {!siteId ? (
                      <option value="">Select a facility site first</option>
                    ) : availableAssets.length === 0 ? (
                      <option value="">
                        None — General site service (No equipment registered at
                        this site)
                      </option>
                    ) : (
                      <>
                        <option value="">
                          None — General site service (No specific asset)
                        </option>
                        {availableAssets.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.name} [{a.referenceTag}] — {a.manufacturer}{" "}
                            {a.modelNumber}
                          </option>
                        ))}
                      </>
                    )}
                  </select>
                  {creatingEntity === "asset" && siteId && (
                    <div
                      style={{
                        marginTop: "8px",
                        padding: "10px",
                        borderRadius: "6px",
                        border: "1px solid #e2e8f0",
                        backgroundColor: "#f8fafc",
                        display: "grid",
                        gap: "8px",
                      }}
                    >
                      <input
                        type="text"
                        placeholder="Asset name * (e.g. Chiller Unit 04)"
                        value={newAssetName}
                        onChange={(e) => setNewAssetName(e.target.value)}
                        style={{
                          width: "100%",
                          padding: "7px 10px",
                          borderRadius: "6px",
                          border: "1px solid #cbd5e1",
                          fontSize: "12.5px",
                          backgroundColor: "#ffffff",
                        }}
                      />
                      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: "8px" }}>
                        <input
                          type="text"
                          placeholder="Asset tag"
                          value={newAssetTag}
                          onChange={(e) => setNewAssetTag(e.target.value)}
                          style={{
                            width: "100%",
                            padding: "7px 10px",
                            borderRadius: "6px",
                            border: "1px solid #cbd5e1",
                            fontSize: "12.5px",
                            backgroundColor: "#ffffff",
                          }}
                        />
                        <input
                          type="text"
                          placeholder="Model"
                          value={newAssetModel}
                          onChange={(e) => setNewAssetModel(e.target.value)}
                          style={{
                            width: "100%",
                            padding: "7px 10px",
                            borderRadius: "6px",
                            border: "1px solid #cbd5e1",
                            fontSize: "12.5px",
                            backgroundColor: "#ffffff",
                          }}
                        />
                        <input
                          type="text"
                          placeholder="Serial #"
                          value={newAssetSerial}
                          onChange={(e) => setNewAssetSerial(e.target.value)}
                          style={{
                            width: "100%",
                            padding: "7px 10px",
                            borderRadius: "6px",
                            border: "1px solid #cbd5e1",
                            fontSize: "12.5px",
                            backgroundColor: "#ffffff",
                          }}
                        />
                      </div>
                      <div style={{ display: "flex", justifyContent: "flex-end", gap: "8px" }}>
                        <button
                          type="button"
                          onClick={handleQuickCreateAsset}
                          disabled={isCreatingEntity}
                          style={{
                            padding: "6px 12px",
                            borderRadius: "6px",
                            border: "none",
                            backgroundColor: "#1d4ed8",
                            color: "#ffffff",
                            fontSize: "12px",
                            fontWeight: 600,
                            cursor: isCreatingEntity ? "not-allowed" : "pointer",
                          }}
                        >
                          {isCreatingEntity ? "Saving..." : "Add asset"}
                        </button>
                      </div>
                    </div>
                  )}
                  <div
                    style={{
                      fontSize: "11px",
                      color: "#64748b",
                      marginTop: "4px",
                    }}
                  >
                    Leave unselected if work is scoped to general facility
                    maintenance.
                  </div>
                  {fieldErrors.asset && (
                    <div
                      style={{
                        fontSize: "11px",
                        color: "#b91c1c",
                        marginTop: "3px",
                      }}
                    >
                      {fieldErrors.asset}
                    </div>
                  )}
                </div>
              </div>

              {/* Priority & Due Date */}
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr 1fr",
                  gap: "14px",
                }}
              >
                <div>
                  <label
                    htmlFor="wo-form-priority"
                    style={{
                      display: "block",
                      fontSize: "12px",
                      fontWeight: 600,
                      color: "#0f172a",
                      marginBottom: "4px",
                    }}
                  >
                    Operational Priority{" "}
                    <span style={{ color: "#b91c1c" }}>*</span>
                  </label>
                  <select
                    id="wo-form-priority"
                    value={priority}
                    onChange={(e) =>
                      setPriority(e.target.value as WorkOrderPriority)
                    }
                    disabled={isSubmitting || isTechnicianRole}
                    style={{
                      width: "100%",
                      padding: "8px 12px",
                      borderRadius: "6px",
                      border: "1px solid #cbd5e1",
                      fontSize: "13px",
                      backgroundColor: "#ffffff",
                    }}
                  >
                    <option value="low">
                      Low — Routine non-urgent service
                    </option>
                    <option value="medium">
                      Medium — Standard scheduled maintenance
                    </option>
                    <option value="high">
                      High — Priority response required
                    </option>
                    <option value="urgent">
                      Urgent — Immediate emergency dispatch
                    </option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="wo-form-due-date"
                    style={{
                      display: "block",
                      fontSize: "12px",
                      fontWeight: 600,
                      color: "#0f172a",
                      marginBottom: "4px",
                    }}
                  >
                    Target Due Date (Optional)
                    <span
                      style={{
                        fontSize: "11px",
                        fontWeight: 400,
                        color: "#64748b",
                        marginLeft: "6px",
                      }}
                    >
                      (End of day, {orgTimezone})
                    </span>
                  </label>
                  <input
                    id="wo-form-due-date"
                    type="date"
                    value={dueAt}
                    onChange={(e) => setDueAt(e.target.value)}
                    disabled={isSubmitting || isTechnicianRole}
                    style={{
                      width: "100%",
                      padding: "8px 12px",
                      borderRadius: "6px",
                      border: "1px solid #cbd5e1",
                      fontSize: "13px",
                      boxSizing: "border-box",
                      backgroundColor: isTechnicianRole ? "#f8fafc" : "#ffffff",
                    }}
                  />
                </div>
              </div>

              {/* Checklist Template Selection */}
              <div>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "baseline",
                    marginBottom: "4px",
                  }}
                >
                  <label
                    htmlFor="wo-form-checklist"
                    style={{
                      fontSize: "12px",
                      fontWeight: 600,
                      color: "#0f172a",
                    }}
                  >
                    Inspection Checklist Template
                  </label>
                  <span style={{ fontSize: "11px", color: "#64748b" }}>
                    Optional • Locked at dispatch
                  </span>
                </div>
                <select
                  id="wo-form-checklist"
                  value={checklistTemplateId}
                  onChange={(e) => setChecklistTemplateId(e.target.value)}
                  disabled={isSubmitting || isTechnicianRole}
                  style={{
                    width: "100%",
                    padding: "8px 12px",
                    borderRadius: "6px",
                    border: "1px solid #cbd5e1",
                    fontSize: "13px",
                    backgroundColor: "#ffffff",
                  }}
                >
                  <option value="">No checklist assigned</option>
                  {checklistTemplates.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.title} (v{t.version} • {t.items.length} items)
                    </option>
                  ))}
                </select>
                <div
                  style={{
                    fontSize: "11px",
                    color: "#64748b",
                    marginTop: "4px",
                    lineHeight: 1.4,
                  }}
                >
                  Optional. When a template is selected, its version locks
                  permanently upon dispatch.
                </div>
              </div>
            </form>
          )}

          {/* ═══════════════════════════════════════════════════════════════ */}
          {/* STEP 2: DISPATCH CONFIRMATION & TECHNICIAN ALLOCATION          */}
          {/* ═══════════════════════════════════════════════════════════════ */}
          {step === "dispatch_confirmation" && (
            <div
              style={{ display: "flex", flexDirection: "column", gap: "16px" }}
            >
              {/* Summary Card */}
              <div
                style={{
                  border: "1px solid #e2e8f0",
                  borderRadius: "6px",
                  padding: "16px",
                  backgroundColor: "#f8fafc",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "flex-start",
                    gap: "12px",
                    marginBottom: "10px",
                  }}
                >
                  <div>
                    <span
                      style={{
                        fontSize: "10px",
                        fontWeight: 700,
                        textTransform: "uppercase",
                        padding: "2px 6px",
                        borderRadius: "4px",
                        backgroundColor: "#eff6ff",
                        color: "#1d4ed8",
                        border: "1px solid #bfdbfe",
                        marginRight: "6px",
                      }}
                    >
                      {priority.toUpperCase()} PRIORITY
                    </span>
                    <h3
                      style={{
                        fontSize: "15px",
                        fontWeight: 700,
                        color: "#0f172a",
                        margin: "6px 0 0 0",
                      }}
                    >
                      {title}
                    </h3>
                  </div>
                </div>

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "1fr 1fr",
                    gap: "10px",
                    fontSize: "12px",
                    marginTop: "12px",
                    borderTop: "1px solid #e2e8f0",
                    paddingTop: "10px",
                  }}
                >
                  <div>
                    <div style={{ color: "#64748b", fontSize: "11px" }}>
                      Customer & Site
                    </div>
                    <div style={{ fontWeight: 600, color: "#0f172a" }}>
                      {selectedCustomer?.name}
                    </div>
                    <div style={{ color: "#475569" }}>{selectedSite?.name}</div>
                  </div>

                  <div>
                    <div style={{ color: "#64748b", fontSize: "11px" }}>
                      Target Equipment
                    </div>
                    <div style={{ fontWeight: 600, color: "#0f172a" }}>
                      {selectedAsset
                        ? selectedAsset.name
                        : "General Facility Maintenance"}
                    </div>
                    <div
                      style={{
                        fontFamily:
                          'var(--font-mono, "IBM Plex Sans", monospace)',
                        color: "#475569",
                        fontSize: "11px",
                      }}
                    >
                      {selectedAsset
                        ? selectedAsset.referenceTag
                        : "No specific asset linked"}
                    </div>
                  </div>
                </div>

                {/* Checklist Lock Preview */}
                <div
                  style={{
                    marginTop: "12px",
                    borderTop: "1px solid #e2e8f0",
                    paddingTop: "10px",
                    fontSize: "12px",
                  }}
                >
                  <div style={{ color: "#64748b", fontSize: "11px" }}>
                    Checklist Definition
                  </div>
                  {selectedTemplate ? (
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        marginTop: "2px",
                      }}
                    >
                      <span style={{ fontWeight: 600, color: "#0f172a" }}>
                        {selectedTemplate.title}
                      </span>
                      <span
                        style={{
                          fontSize: "11px",
                          fontWeight: 700,
                          backgroundColor: "#ecfdf5",
                          color: "#047857",
                          border: "1px solid #a7f3d0",
                          padding: "2px 8px",
                          borderRadius: "4px",
                        }}
                      >
                        Locks at Version {selectedTemplate.version}
                      </span>
                    </div>
                  ) : (
                    <div style={{ color: "#64748b", fontStyle: "italic" }}>
                      No checklist template assigned
                    </div>
                  )}
                </div>
              </div>

              {/* Technician Allocation Selector */}
              <div>
                <label
                  style={{
                    display: "block",
                    fontSize: "12px",
                    fontWeight: 700,
                    color: "#0f172a",
                    marginBottom: "6px",
                  }}
                >
                  Allocate Field Technician{" "}
                  <span style={{ color: "#b91c1c" }}>*</span>
                </label>

                {availableTechnicians.length === 0 ? (
                  <div
                    style={{
                      padding: "16px",
                      backgroundColor: "#fffbeb",
                      border: "1px solid #fef3c7",
                      borderRadius: "6px",
                      color: "#b45309",
                      fontSize: "13px",
                    }}
                  >
                    No active technicians are registered in this organization.
                    You can return to the previous step and save this work order
                    as an unassigned Draft.
                  </div>
                ) : (
                  <div
                    style={{
                      display: "flex",
                      flexDirection: "column",
                      gap: "8px",
                      maxHeight: "200px",
                      overflowY: "auto",
                    }}
                  >
                    {availableTechnicians.map((tech) => {
                      const isSelected = selectedTechId === tech.id;
                      return (
                        <div
                          key={tech.id}
                          onClick={() => {
                            setSelectedTechId(tech.id);
                            if (fieldErrors.technician) {
                              setFieldErrors((prev) => ({
                                ...prev,
                                technician: "",
                              }));
                            }
                          }}
                          style={{
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            padding: "10px 14px",
                            borderRadius: "6px",
                            border: `1px solid ${isSelected ? "#1d4ed8" : "#cbd5e1"}`,
                            backgroundColor: isSelected ? "#eff6ff" : "#ffffff",
                            cursor: "pointer",
                            transition: "all 120ms ease",
                          }}
                        >
                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: "10px",
                            }}
                          >
                            <input
                              type="radio"
                              name="selectedTechnician"
                              checked={isSelected}
                              onChange={() => setSelectedTechId(tech.id)}
                              style={{ margin: 0, cursor: "pointer" }}
                            />
                            <div>
                              <div
                                style={{
                                  fontSize: "13px",
                                  fontWeight: 600,
                                  color: "#0f172a",
                                }}
                              >
                                {tech.name}
                              </div>
                              <div
                                style={{ fontSize: "11px", color: "#64748b" }}
                              >
                                {tech.trade || "General Maintenance"}
                              </div>
                            </div>
                          </div>

                          {tech.phone && (
                            <div
                              style={{
                                display: "flex",
                                alignItems: "center",
                                gap: "4px",
                                fontSize: "11px",
                                color: "#64748b",
                              }}
                            >
                              <PhoneIcon size={12} />
                              <span>{tech.phone}</span>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {fieldErrors.technician && (
                  <div
                    style={{
                      fontSize: "11px",
                      color: "#b91c1c",
                      marginTop: "4px",
                    }}
                  >
                    {fieldErrors.technician}
                  </div>
                )}
              </div>

              {/* Version Lock & Audit Notice */}
              <div
                style={{
                  padding: "12px 14px",
                  backgroundColor: "#f8fafc",
                  border: "1px solid #e2e8f0",
                  borderRadius: "6px",
                  fontSize: "12px",
                  color: "#475569",
                  display: "flex",
                  gap: "10px",
                  alignItems: "flex-start",
                }}
              >
                <ShieldCheckIcon
                  size={16}
                  style={{ color: "#1d4ed8", marginTop: "2px" }}
                />
                <div style={{ lineHeight: 1.4 }}>
                  <strong>Dispatch Policy:</strong> Dispatching advances status
                  to <strong>Assigned</strong>, assigns the selected technician,
                  {selectedTemplate
                    ? " locks the checklist template at its current revision,"
                    : ""}{" "}
                  and records a dispatch event in the audit trail.
                </div>
              </div>
            </div>
          )}
        </div>

        {/* ── Dialog Actions Footer ────────────────────────────────────── */}
        <div
          style={{
            padding: "16px 24px",
            borderTop: "1px solid #e2e8f0",
            backgroundColor: "#f8fafc",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "12px",
          }}
        >
          {step === "form" ? (
            <>
              <button
                type="button"
                onClick={handleDismiss}
                disabled={isSubmitting}
                style={{
                  padding: "9px 16px",
                  borderRadius: "6px",
                  border: "1px solid #cbd5e1",
                  backgroundColor: "#ffffff",
                  color: "#475569",
                  fontSize: "13px",
                  fontWeight: 600,
                  cursor: isSubmitting ? "not-allowed" : "pointer",
                  minHeight: "44px",
                }}
              >
                Cancel
              </button>

              <div style={{ display: "flex", gap: "10px" }}>
                <button
                  type="button"
                  onClick={handleSaveDraft}
                  disabled={isSubmitting || isTechnicianRole}
                  style={{
                    padding: "9px 16px",
                    borderRadius: "6px",
                    border: "1px solid #94a3b8",
                    backgroundColor: "#ffffff",
                    color: "#1e293b",
                    fontSize: "13px",
                    fontWeight: 600,
                    cursor:
                      isSubmitting || isTechnicianRole
                        ? "not-allowed"
                        : "pointer",
                    minHeight: "44px",
                  }}
                >
                  {isSubmitting ? "Saving..." : "Save as Draft"}
                </button>

                <button
                  type="button"
                  onClick={handleProceedToDispatch}
                  disabled={isSubmitting || isTechnicianRole}
                  style={{
                    padding: "9px 20px",
                    borderRadius: "6px",
                    border: "1px solid #1d4ed8",
                    backgroundColor: "#1d4ed8",
                    color: "#ffffff",
                    fontSize: "13px",
                    fontWeight: 600,
                    cursor:
                      isSubmitting || isTechnicianRole
                        ? "not-allowed"
                        : "pointer",
                    minHeight: "44px",
                  }}
                >
                  Proceed to Dispatch →
                </button>
              </div>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => setStep("form")}
                disabled={isSubmitting}
                style={{
                  padding: "9px 16px",
                  borderRadius: "6px",
                  border: "1px solid #cbd5e1",
                  backgroundColor: "#ffffff",
                  color: "#475569",
                  fontSize: "13px",
                  fontWeight: 600,
                  cursor: isSubmitting ? "not-allowed" : "pointer",
                  minHeight: "44px",
                }}
              >
                ← Back to Edit
              </button>

              <button
                type="button"
                onClick={handleConfirmDispatch}
                disabled={
                  isSubmitting ||
                  !selectedTechId ||
                  availableTechnicians.length === 0
                }
                style={{
                  padding: "9px 22px",
                  borderRadius: "6px",
                  border: "1px solid #1d4ed8",
                  backgroundColor: "#1d4ed8",
                  color: "#ffffff",
                  fontSize: "13px",
                  fontWeight: 600,
                  cursor:
                    isSubmitting ||
                    !selectedTechId ||
                    availableTechnicians.length === 0
                      ? "not-allowed"
                      : "pointer",
                  opacity:
                    isSubmitting ||
                    !selectedTechId ||
                    availableTechnicians.length === 0
                      ? 0.6
                      : 1,
                  minHeight: "44px",
                }}
              >
                {isSubmitting ? "Dispatching..." : "Confirm & Dispatch"}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );

  return typeof document !== "undefined"
    ? createPortal(modalContent, document.body)
    : modalContent;
}
