"use client";

import React, {
  useEffect,
  useState,
  useTransition,
  useCallback,
  useMemo,
  useRef,
} from "react";
import { createPortal } from "react-dom";
import {
  type WorkOrder,
  type Technician,
  type Customer,
  type Site,
  type Asset,
  type AuditEvent,
  type WorkOrderPriority,
  type PhotoEvidence,
  type CustomerSignatureRecord,
  type ChecklistTemplate,
  type ChecklistResponse,
  type CreateWorkOrderDto,
} from "@fieldops/shared";
import { useOrganization } from "../context/OrganizationContext";
import { useSession } from "../context/SessionContext";
import { WorkOrderInspector } from "../components/WorkOrderInspector";
import { CreateWorkOrderModal } from "../components/CreateWorkOrderModal";
import { WorkOrdersMapView } from "../components/WorkOrdersMapView";
import { useSearchParams } from "next/navigation";
import { AppDropdown } from "../components/AppDropdown";
import { useToast } from "../components/ToastProvider";

export type TriageCategory =
  | "all"
  | "unassigned"
  | "active"
  | "blocked"
  | "awaiting_confirmation"
  | "ready_for_closure";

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

const formatDueDate = (
  isoString: string | null | undefined,
  timeZone: string = "Africa/Lagos",
): string => {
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
};

const menuItemStyle: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: "8px",
  width: "100%",
  padding: "8px 14px",
  fontSize: "13px",
  fontWeight: 500,
  color: "#0f172a",
  textAlign: "left",
  background: "none",
  border: "none",
  cursor: "pointer",
  transition: "background-color 100ms ease",
};

const TRIAGE_TABS: {
  id: TriageCategory;
  label: string;
  description: string;
}[] = [
  {
    id: "all",
    label: "All Orders",
    description: "Active workspace work orders (excluding cancelled)",
  },
  {
    id: "unassigned",
    label: "Unassigned",
    description: "Draft backlog awaiting technician allocation",
  },
  {
    id: "active",
    label: "Active in Field",
    description: "Accepted, en route, and on site (excluding blocked)",
  },
  {
    id: "blocked",
    label: "Blocked",
    description: "Active delays and operational exceptions",
  },
  {
    id: "awaiting_confirmation",
    label: "Awaiting Confirmation",
    description: "Work completed, awaiting customer sign-off",
  },
  {
    id: "ready_for_closure",
    label: "Ready for Closure",
    description: "Customer confirmed, awaiting manager sign-off",
  },
];

function DispatchDashboardContent() {
  const searchParams = useSearchParams();
  const { activeOrgId, searchQuery, setSearchQuery } = useOrganization();
  const {
    session,
    sessionStatus,
    errorMessage: sessionError,
    activeMembership,
    activeRole,
    client,
    backendClient,
    refreshSession,
  } = useSession();
  const toast = useToast();

  const orgTimezone = activeMembership?.timezone || "Africa/Lagos";

  const [connected, setConnected] = useState<boolean | null>(null);
  const [workOrders, setWorkOrders] = useState<WorkOrder[]>([]);
  const [technicians, setTechnicians] = useState<Technician[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [sites, setSites] = useState<Site[]>([]);
  const [assets, setAssets] = useState<Asset[]>([]);
  const [checklistTemplates, setChecklistTemplates] = useState<
    ChecklistTemplate[]
  >([]);
  const [selectedWo, setSelectedWo] = useState<WorkOrder | null>(null);
  const [auditEvents, setAuditEvents] = useState<AuditEvent[]>([]);
  const [evidenceList, setEvidenceList] = useState<PhotoEvidence[]>([]);
  const [signatureRecord, setSignatureRecord] =
    useState<CustomerSignatureRecord | null>(null);
  const [checklistResponses, setChecklistResponses] = useState<
    Record<string, ChecklistResponse>
  >({});
  const [checklistTemplate, setChecklistTemplate] =
    useState<ChecklistTemplate | null>(null);
  const [isPending, startTransition] = useTransition();

  // Section 1: Filter States
  const [activeTriage, setActiveTriage] = useState<TriageCategory>("all");

  // Sync triage category with ?triage=... search param and browser back/forward
  useEffect(() => {
    const triageParam = searchParams?.get("triage");
    if (
      triageParam &&
      [
        "all",
        "unassigned",
        "active",
        "blocked",
        "awaiting_confirmation",
        "ready_for_closure",
      ].includes(triageParam)
    ) {
      setActiveTriage(triageParam as TriageCategory);
    }
  }, [searchParams]);

  const handleTriageSelect = (category: TriageCategory) => {
    setActiveTriage(category);
    const params = new URLSearchParams(window.location.search);
    if (category === "all") {
      params.delete("triage");
    } else {
      params.set("triage", category);
    }
    const qs = params.toString();
    window.history.pushState(
      null,
      "",
      qs ? `${window.location.pathname}?${qs}` : window.location.pathname,
    );
  };
  const [priorityFilter, setPriorityFilter] = useState<
    "all" | WorkOrderPriority
  >("all");
  const [technicianFilter, setTechnicianFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [isOverdueOnly, setIsOverdueOnly] = useState<boolean>(false);

  // Section 2: Sorting, Selection, and Contextual Action States
  const [sortField, setSortField] = useState<SortField>("dueAt");
  const [sortDirection, setSortDirection] = useState<SortDirection>("asc");
  const [selectedRowIds, setSelectedRowIds] = useState<Set<string>>(new Set());
  const selectAllRef = useRef<HTMLInputElement>(null);
  // Section 3A: ref to the element that most recently opened the inspector
  // (used for focus restoration on close)
  const inspectorTriggerRef = useRef<HTMLElement | null>(null);
  // Section 4: ref to the + Work Order trigger button for focus restoration
  const createButtonRef = useRef<HTMLButtonElement>(null);
  const [activeMenuWoId, setActiveMenuWoId] = useState<string | null>(null);
  const [activeMenuAnchor, setActiveMenuAnchor] = useState<{
    top: number;
    right: number;
  } | null>(null);
  const [assignModalWo, setAssignModalWo] = useState<WorkOrder | null>(null);
  const [selectedTechForAssign, setSelectedTechForAssign] =
    useState<string>("");
  const [isAssigning, setIsAssigning] = useState<boolean>(false);
  const [unassignModalWo, setUnassignModalWo] = useState<WorkOrder | null>(
    null,
  );
  const [isUnassigning, setIsUnassigning] = useState<boolean>(false);
  const [blockDetailsWo, setBlockDetailsWo] = useState<WorkOrder | null>(null);

  // View mode: 'list' (default) or 'map'
  const [viewMode, setViewMode] = useState<"list" | "map">("list");

  // Section 4 Create Work Order modal state
  const [showCreateModal, setShowCreateModal] = useState(false);

  // Team & Members modal state
  const [showTeamModal, setShowTeamModal] = useState(false);
  const [teamMembers, setTeamMembers] = useState<
    Array<{
      id: string;
      userId: string;
      role: string;
      status: string;
      user: { firstName: string; lastName: string; email: string };
    }>
  >([]);
  const [loadingTeam, setLoadingTeam] = useState(false);
  const [memberEmail, setMemberEmail] = useState("");
  const [memberRole, setMemberRole] = useState<
    "TECHNICIAN" | "DISPATCHER" | "MANAGER" | "OWNER"
  >("TECHNICIAN");
  const [addingMember, setAddingMember] = useState(false);
  const [teamError, setTeamError] = useState<string | null>(null);

  // Organization Activity Feed state
  const [showActivityDrawer, setShowActivityDrawer] = useState(false);
  const [orgActivityEvents, setOrgActivityEvents] = useState<AuditEvent[]>([]);
  const [activityFilter, setActivityFilter] = useState<
    "all" | "sign_in" | "work_order"
  >("all");

  const refreshData = useCallback(async () => {
    if (sessionStatus !== "ready") return;
    try {
      await client.checkHealth();
      setConnected(true);

      const [
        woList,
        techList,
        custList,
        siteList,
        assetList,
        tplList,
        orgEvents,
      ] = await Promise.all([
        client.listWorkOrders({ organizationId: activeOrgId }),
        client.listTechnicians(activeOrgId),
        client.listCustomers(activeOrgId),
        client.listSites({ organizationId: activeOrgId }),
        client.listAssets({ organizationId: activeOrgId }),
        client.listChecklistTemplates(activeOrgId).catch(() => []),
        client.getOrganizationActivity(activeOrgId).catch(() => []),
      ]);

      setWorkOrders(woList);
      setTechnicians(techList);
      setCustomers(custList);
      setSites(siteList);
      setAssets(assetList);
      setChecklistTemplates(tplList);
      setOrgActivityEvents(orgEvents);
    } catch {
      setConnected(false);
    }
  }, [client, activeOrgId, sessionStatus]);

  // When active organization changes, reset all filters, selection, and reload state
  useEffect(() => {
    setActiveTriage("all");
    setSearchQuery("");
    setPriorityFilter("all");
    setTechnicianFilter("all");
    setStatusFilter("all");
    setIsOverdueOnly(false);
    setSelectedWo(null);
    setSelectedRowIds(new Set());
    setActiveMenuWoId(null);
    setAssignModalWo(null);
    setUnassignModalWo(null);
    setBlockDetailsWo(null);
    setAuditEvents([]);
    setEvidenceList([]);
    setSignatureRecord(null);
    setChecklistResponses({});
    setChecklistTemplate(null);
    setWorkOrders([]);
    setTechnicians([]);
    setCustomers([]);
    setSites([]);
    setAssets([]);
    setChecklistTemplates([]);
  }, [activeOrgId]);

  // When active triage tab changes, reset selection and dismiss active menus
  useEffect(() => {
    setSelectedRowIds(new Set());
    setActiveMenuWoId(null);
  }, [activeTriage]);

  useEffect(() => {
    if (sessionStatus === "error") {
      toast.error(
        sessionError || "Unable to load your session. Check your connection and retry.",
        { label: "Retry", onClick: refreshSession },
      );
    }
  }, [sessionStatus, sessionError, toast, refreshSession]);


  // Global escape and pointer-down listener for dismissing menus and dialogs
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        // The drawer's own keydown handler (capture phase) handles Escape when
        // the drawer is open. We still dismiss menus and modals here as before.
        setActiveMenuWoId(null);
        setAssignModalWo(null);
        setUnassignModalWo(null);
        setBlockDetailsWo(null);
        setShowActivityDrawer(false);
        setShowTeamModal(false);
      }
    };
    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target?.closest("[data-wo-menu-trigger]") ||
        target?.closest("[data-wo-action-menu]")
      ) {
        return;
      }
      if (activeMenuWoId) {
        setActiveMenuWoId(null);
        setActiveMenuAnchor(null);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("pointerdown", handlePointerDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("pointerdown", handlePointerDown);
    };
  }, [activeMenuWoId]);

  useEffect(() => {
    if (sessionStatus !== "ready") return;
    let active = true;
    const run = async () => {
      if (active) await refreshData();
    };
    run();
    const interval = setInterval(run, 5000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [refreshData, sessionStatus]);

  const selectWorkOrder = async (wo: WorkOrder) => {
    setSelectedWo(wo);
    try {
      const [audits, evList, sig, chkResponses, chkTemplate] =
        await Promise.all([
          client.getAuditEvents(wo.id).catch(() => []),
          client.getEvidence(wo.id).catch(() => []),
          client.getSignature(wo.id).catch(() => null),
          client.getChecklistResponses(wo.id).catch(() => ({})),
          wo.checklistTemplateId
            ? client
                .getChecklistTemplate(wo.checklistTemplateId)
                .catch(() => null)
            : Promise.resolve(null),
        ]);
      setAuditEvents(audits);
      setEvidenceList(evList);
      setSignatureRecord(sig);
      setChecklistResponses(chkResponses || {});
      setChecklistTemplate(chkTemplate || null);
    } catch {
      setAuditEvents([]);
      setEvidenceList([]);
      setSignatureRecord(null);
      setChecklistResponses({});
      setChecklistTemplate(null);
    }
  };

  const handleCreateWorkOrder = async (
    dto: CreateWorkOrderDto,
    isDispatch: boolean,
  ): Promise<WorkOrder> => {
    const created = await client.createWorkOrder(dto);
    const tech = dto.assignedTechnicianId
      ? technicians.find((t) => t.id === dto.assignedTechnicianId)
      : null;

    toast.success(isDispatch
        ? `Work order ${created.reference} created and dispatched to ${tech?.name || "technician"}.`
        : `Draft work order ${created.reference} created in unassigned queue.`);

    await refreshData();
    setSelectedWo(created);
    return created;
  };

  // ---------------------------------------------------------------------------
  // Filtering & Classification Logic (In strict accordance with corrections)
  // ---------------------------------------------------------------------------

  // Overdue: actual dueAt, consistent current-time comparison, excludes terminal & customer confirmed
  const isJobOverdue = useCallback((wo: WorkOrder): boolean => {
    if (!wo.dueAt) return false;
    if (
      wo.status === "Closed" ||
      wo.status === "Cancelled" ||
      wo.status === "Customer confirmed"
    ) {
      return false;
    }
    return new Date(wo.dueAt).getTime() < Date.now();
  }, []);

  // Blocked: any non-terminal work order with blockedState.isBlocked === true
  const isJobBlocked = useCallback((wo: WorkOrder): boolean => {
    if (wo.status === "Closed" || wo.status === "Cancelled") return false;
    return Boolean(wo.blockedState?.isBlocked);
  }, []);

  // Unassigned: status === 'Draft' && assignedTechnicianId === null
  const isJobUnassigned = useCallback((wo: WorkOrder): boolean => {
    return wo.status === "Draft" && wo.assignedTechnicianId === null;
  }, []);

  // Active in Field: Accepted, En route, On site (strictly excluding blocked)
  const isJobActiveInField = useCallback(
    (wo: WorkOrder): boolean => {
      if (isJobBlocked(wo)) return false;
      return (
        wo.status === "Accepted" ||
        wo.status === "En route" ||
        wo.status === "On site"
      );
    },
    [isJobBlocked],
  );

  // Awaiting Customer Confirmation: lifecycle status === 'Work completed' (preserves lifecycle view even if blocked)
  const isJobAwaitingConfirmation = useCallback((wo: WorkOrder): boolean => {
    return wo.status === "Work completed";
  }, []);

  // Ready for Closure: lifecycle status === 'Customer confirmed' (preserves lifecycle view even if blocked)
  const isJobReadyForClosure = useCallback((wo: WorkOrder): boolean => {
    return wo.status === "Customer confirmed";
  }, []);

  // Live Triage Counts (reflecting orthogonal blocked state and non-cancelled All Orders default)
  const counts = useMemo(() => {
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
  }, [
    workOrders,
    isJobBlocked,
    isJobUnassigned,
    isJobActiveInField,
    isJobAwaitingConfirmation,
    isJobReadyForClosure,
    isJobOverdue,
  ]);

  // Combined Filter Evaluation
  const filteredWorkOrders = useMemo(() => {
    return workOrders.filter((wo) => {
      // 1. Triage category
      if (activeTriage === "unassigned" && !isJobUnassigned(wo)) return false;
      if (activeTriage === "active" && !isJobActiveInField(wo)) return false;
      if (activeTriage === "blocked" && !isJobBlocked(wo)) return false;
      if (
        activeTriage === "awaiting_confirmation" &&
        !isJobAwaitingConfirmation(wo)
      ) {
        return false;
      }
      if (activeTriage === "ready_for_closure" && !isJobReadyForClosure(wo)) {
        return false;
      }

      // Default All Orders triage excludes Cancelled work orders,
      // unless user explicitly selects "Cancelled" in status filter
      if (
        activeTriage === "all" &&
        statusFilter === "all" &&
        wo.status === "Cancelled"
      ) {
        return false;
      }

      // 2. Overdue quick filter
      if (isOverdueOnly && !isJobOverdue(wo)) return false;

      // 3. Priority filter
      if (priorityFilter !== "all" && wo.priority !== priorityFilter)
        return false;

      // 4. Technician filter
      if (technicianFilter !== "all") {
        if (technicianFilter === "unassigned") {
          if (wo.assignedTechnicianId !== null) return false;
        } else if (wo.assignedTechnicianId !== technicianFilter) {
          return false;
        }
      }

      // 5. Status filter
      if (statusFilter !== "all" && wo.status !== statusFilter) return false;

      // 6. Search query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const customer = customers.find((c) => c.id === wo.customerId);
        const site = sites.find((s) => s.id === wo.siteId);
        const asset = assets.find((a) => a.id === wo.assetId);
        const tech = technicians.find((t) => t.id === wo.assignedTechnicianId);

        const matchesRef = wo.reference?.toLowerCase().includes(q);
        const matchesTitle = wo.title?.toLowerCase().includes(q);
        const matchesCustomer = customer?.name?.toLowerCase().includes(q);
        const matchesSite = site?.name?.toLowerCase().includes(q);
        const matchesAsset =
          asset?.name?.toLowerCase().includes(q) ||
          asset?.referenceTag?.toLowerCase().includes(q);
        const matchesTech = tech?.name?.toLowerCase().includes(q);

        if (
          !matchesRef &&
          !matchesTitle &&
          !matchesCustomer &&
          !matchesSite &&
          !matchesAsset &&
          !matchesTech
        ) {
          return false;
        }
      }

      return true;
    });
  }, [
    workOrders,
    activeTriage,
    isOverdueOnly,
    priorityFilter,
    technicianFilter,
    statusFilter,
    searchQuery,
    customers,
    sites,
    assets,
    technicians,
    isJobUnassigned,
    isJobActiveInField,
    isJobBlocked,
    isJobAwaitingConfirmation,
    isJobReadyForClosure,
    isJobOverdue,
  ]);

  // Section 2: Sorting Logic
  const sortedAndFilteredWorkOrders = useMemo(() => {
    const list = [...filteredWorkOrders];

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
          else if (!techA) comparison = 1;
          else if (!techB) comparison = -1;
          else comparison = techA.localeCompare(techB);
          break;
        }

        case "dueAt": {
          const timeA = a.dueAt ? new Date(a.dueAt).getTime() : null;
          const timeB = b.dueAt ? new Date(b.dueAt).getTime() : null;
          if (timeA === null && timeB === null) comparison = 0;
          else if (timeA === null) comparison = 1;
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
  }, [filteredWorkOrders, sortField, sortDirection, technicians]);

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortField(field);
      setSortDirection(field === "priority" ? "desc" : "asc");
    }
  };

  const renderSortHeader = (field: SortField, label: string) => {
    const isSorted = sortField === field;
    return (
      <button
        type="button"
        onClick={() => handleSort(field)}
        aria-label={`Sort by ${label}`}
        style={{
          display: "inline-flex",
          alignItems: "center",
          gap: "4px",
          background: "none",
          border: "none",
          padding: 0,
          font: "inherit",
          color: isSorted ? "var(--color-primary, #1d4ed8)" : "inherit",
          fontWeight: isSorted ? 700 : 600,
          cursor: "pointer",
        }}
      >
        <span>{label}</span>
        <span
          style={{
            fontSize: "10px",
            color: isSorted ? "var(--color-primary, #1d4ed8)" : "#94a3b8",
          }}
        >
          {isSorted ? (sortDirection === "asc" ? "▲" : "▼") : "↕"}
        </span>
      </button>
    );
  };

  // Section 2: Row Selection Helpers
  const isAllSelected =
    filteredWorkOrders.length > 0 &&
    filteredWorkOrders.every((wo) => selectedRowIds.has(wo.id));
  const isSomeSelected = filteredWorkOrders.some((wo) =>
    selectedRowIds.has(wo.id),
  );

  useEffect(() => {
    if (selectAllRef.current) {
      selectAllRef.current.indeterminate = isSomeSelected && !isAllSelected;
    }
  }, [isSomeSelected, isAllSelected]);

  const handleToggleSelectAll = () => {
    if (isAllSelected) {
      setSelectedRowIds((prev) => {
        const next = new Set(prev);
        for (const wo of filteredWorkOrders) {
          next.delete(wo.id);
        }
        return next;
      });
    } else {
      setSelectedRowIds((prev) => {
        const next = new Set(prev);
        for (const wo of filteredWorkOrders) {
          next.add(wo.id);
        }
        return next;
      });
    }
  };

  const handleToggleRow = (id: string) => {
    setSelectedRowIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  // Section 2: Action Handlers
  const handleCloseWorkOrder = async (wo: WorkOrder) => {
    setActiveMenuWoId(null);
    try {
      await client.updateWorkOrderStatus(wo.id, { status: "Closed" });
      toast.success(`Work order ${wo.reference} closed`);
      await refreshData();
      if (selectedWo?.id === wo.id) {
        setSelectedWo((prev) => (prev ? { ...prev, status: "Closed" } : null));
      }
    } catch (err: any) {
      toast.error(`Unable to close work order. ${err.message}`);
    }
  };

  const handleAssignSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!assignModalWo || !selectedTechForAssign) return;

    setIsAssigning(true);
    try {
      await client.assignWorkOrder(assignModalWo.id, {
        technicianId: selectedTechForAssign,
      });
      const assignedTech = technicians.find(
        (t) => t.id === selectedTechForAssign,
      );
      toast.success(`${assignModalWo.reference} assigned to ${assignedTech?.name || "technician"}.`);
      setAssignModalWo(null);
      await refreshData();
      if (selectedWo?.id === assignModalWo.id) {
        setSelectedWo((prev) =>
          prev
            ? {
                ...prev,
                assignedTechnicianId: selectedTechForAssign,
                status: prev.status === "Draft" ? "Assigned" : prev.status,
                updatedAt: new Date().toISOString(),
              }
            : null,
        );
      }
    } catch (err: any) {
      toast.error(`Unable to assign technician. ${err.message}`);
    } finally {
      setIsAssigning(false);
    }
  };

  const handleUnassignTechnician = async (wo: WorkOrder) => {
    setIsUnassigning(true);
    try {
      await client.assignWorkOrder(wo.id, {
        technicianId: null,
      });
      toast.success(`Technician unassigned from ${wo.reference}. Moved back to Draft.`);
      setUnassignModalWo(null);
      await refreshData();
      if (selectedWo?.id === wo.id) {
        setSelectedWo((prev) =>
          prev
            ? {
                ...prev,
                assignedTechnicianId: null,
                status: "Draft",
                updatedAt: new Date().toISOString(),
              }
            : null,
        );
      }
    } catch (err: any) {
      const msg = err?.message || "Try again.";
      toast.error(`Unable to unassign technician. ${msg}`);
      throw err;
    } finally {
      setIsUnassigning(false);
    }
  };

  const isAnyFilterActive =
    activeTriage !== "all" ||
    isOverdueOnly ||
    priorityFilter !== "all" ||
    technicianFilter !== "all" ||
    statusFilter !== "all" ||
    searchQuery.trim().length > 0;

  const handleResetFilters = () => {
    setActiveTriage("all");
    setIsOverdueOnly(false);
    setPriorityFilter("all");
    setTechnicianFilter("all");
    setStatusFilter("all");
    setSearchQuery("");
    const params = new URLSearchParams(window.location.search);
    params.delete("triage");
    const qs = params.toString();
    const currentPath = window.location.pathname;
    window.history.replaceState(
      null,
      "",
      qs ? `${currentPath}?${qs}` : currentPath,
    );
  };

  const getStatusStyles = (status: string) => {
    switch (status) {
      case "Draft":
        return {
          bg: "var(--status-draft-bg)",
          text: "var(--status-draft-text)",
          border: "var(--status-draft-border)",
        };
      case "Assigned":
        return {
          bg: "var(--status-assigned-bg)",
          text: "var(--status-assigned-text)",
          border: "var(--status-assigned-border)",
        };
      case "Accepted":
        return {
          bg: "var(--status-accepted-bg)",
          text: "var(--status-accepted-text)",
          border: "var(--status-accepted-border)",
        };
      case "En route":
        return {
          bg: "var(--status-en-route-bg)",
          text: "var(--status-en-route-text)",
          border: "var(--status-en-route-border)",
        };
      case "On site":
        return {
          bg: "var(--status-on-site-bg)",
          text: "var(--status-on-site-text)",
          border: "var(--status-on-site-border)",
        };
      case "Work completed":
        return {
          bg: "var(--status-completed-bg)",
          text: "var(--status-completed-text)",
          border: "var(--status-completed-border)",
        };
      case "Customer confirmed":
        return {
          bg: "var(--status-confirmed-bg)",
          text: "var(--status-confirmed-text)",
          border: "var(--status-confirmed-border)",
        };
      case "Closed":
        return {
          bg: "var(--status-closed-bg)",
          text: "var(--status-closed-text)",
          border: "var(--status-closed-border)",
        };
      case "Cancelled":
        return {
          bg: "var(--status-cancelled-bg)",
          text: "var(--status-cancelled-text)",
          border: "var(--status-cancelled-border)",
        };
      default:
        return {
          bg: "var(--status-draft-bg)",
          text: "var(--status-draft-text)",
          border: "var(--status-draft-border)",
        };
    }
  };

  return (
    <>
      <div data-wo-dashboard-content className="animate-fade-in">
        {/* Header Area: Workspace Title & Action (Removed redundant API status pill) */}
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: "20px",
          }}
        >
          <div>
            <h1
              style={{
                fontSize: "22px",
                fontWeight: 700,
                color: "var(--color-text-primary, #0f172a)",
                letterSpacing: "-0.015em",
              }}
            >
              Dispatcher Workspace
            </h1>
            <p
              style={{
                fontSize: "13px",
                color: "var(--color-text-secondary, #475569)",
                marginTop: "2px",
              }}
            >
              {session?.user.name ? `${session.user.name} • ` : ""}
              <span
                style={{
                  fontWeight: 600,
                  color:
                    activeRole === "unknown"
                      ? "#b45309"
                      : "var(--color-primary, #1d4ed8)",
                }}
              >
                {activeRole === "dispatcher"
                  ? "Dispatcher"
                  : activeRole === "manager"
                    ? "Operations Manager"
                    : activeRole === "owner"
                      ? "Owner"
                      : activeRole === "technician"
                        ? "Technician"
                        : "Restricted (Unknown Role)"}
              </span>
              {" • "}
              <strong style={{ color: "var(--color-text-primary, #0f172a)" }}>
                {activeMembership?.organizationName ?? activeOrgId ?? "Workspace"}
              </strong>
            </p>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            {(activeRole === "owner" || activeRole === "manager") && (
              <button
                type="button"
                onClick={async () => {
                  setTeamError(null);
                  setShowTeamModal(true);
                  if (backendClient.hasAccessToken()) {
                    setLoadingTeam(true);
                    try {
                      const res = await backendClient.listMembers();
                      setTeamMembers(res.members);
                    } catch (err) {
                      setTeamError(
                        err instanceof Error
                          ? err.message
                          : "Unable to load organization members.",
                      );
                    } finally {
                      setLoadingTeam(false);
                    }
                  }
                }}
                aria-label="Manage Team Members"
                style={{
                  backgroundColor: "#ffffff",
                  color: "#0f172a",
                  border: "1px solid #cbd5e1",
                  padding: "8px 14px",
                  borderRadius: "var(--radius-md, 6px)",
                  fontWeight: 600,
                  fontSize: "13px",
                  display: "flex",
                  alignItems: "center",
                  gap: "6px",
                  cursor: "pointer",
                  boxShadow: "0 1px 2px rgba(15, 23, 42, 0.05)",
                  transition: "background-color 120ms ease",
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.backgroundColor = "#f8fafc";
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.backgroundColor = "#ffffff";
                }}
              >
                <span>Team</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowActivityDrawer(true)}
              data-testid="organization-activity-feed-trigger"
              aria-label="Open Organization Activity Feed"
              style={{
                backgroundColor: "#ffffff",
                color: "#0f172a",
                border: "1px solid #cbd5e1",
                padding: "8px 14px",
                borderRadius: "var(--radius-md, 6px)",
                fontWeight: 600,
                fontSize: "13px",
                display: "flex",
                alignItems: "center",
                gap: "6px",
                cursor: "pointer",
                boxShadow: "0 1px 2px rgba(15, 23, 42, 0.05)",
                transition: "background-color 120ms ease",
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.backgroundColor = "#f8fafc";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.backgroundColor = "#ffffff";
              }}
            >
              <span>Activity Feed</span>
              {orgActivityEvents.length > 0 && (
                <span
                  style={{
                    backgroundColor: "#eff6ff",
                    color: "#1d4ed8",
                    fontSize: "11px",
                    fontWeight: 700,
                    padding: "1px 6px",
                    borderRadius: "9999px",
                    border: "1px solid #bfdbfe",
                  }}
                >
                  {orgActivityEvents.length}
                </span>
              )}
            </button>

            <button
              ref={createButtonRef}
              type="button"
              onClick={() => setShowCreateModal(true)}
              style={{
                backgroundColor: "var(--color-primary, #1d4ed8)",
                color: "#ffffff",
                padding: "8px 16px",
                borderRadius: "var(--radius-md, 6px)",
                fontWeight: 600,
                fontSize: "13px",
                display: "flex",
                alignItems: "center",
                gap: "6px",
                boxShadow: "0 1px 2px rgba(29, 78, 216, 0.2)",
                transition: "background-color 120ms ease, transform 120ms ease",
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.backgroundColor = "#1e40af";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.backgroundColor = "#1d4ed8";
              }}
            >
              <span style={{ fontSize: "15px", lineHeight: 1 }}>+</span>
              <span>New Work Order</span>
            </button>
          </div>
        </div>

        {/* Unknown Role Restriction Notice */}
        {activeRole === "unknown" && sessionStatus === "ready" && (
          <div
            role="status"
            style={{
              backgroundColor: "#fffbeb",
              border: "1px solid #fde68a",
              borderRadius: "var(--radius-md, 6px)",
              padding: "10px 16px",
              marginBottom: "16px",
              fontSize: "13px",
              color: "#92400e",
              display: "flex",
              alignItems: "center",
              gap: "8px",
            }}
          >
            <span>⚠️</span>
            <span>
              <strong>Restricted Access:</strong> Current user has no active
              membership record for this organization. Operational mutations are
              restricted.
            </span>
          </div>
        )}

        {/* 1. Operational Triage Ribbon & View Mode Toggle */}
        <div
          className="animate-slide-up"
          style={{
            animationDelay: "60ms",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "12px",
            marginBottom: "14px",
            flexWrap: "wrap",
          }}
        >
          <div
            role="tablist"
            aria-label="Work order triage categories"
            style={{
              backgroundColor: "var(--color-bg-surface, #ffffff)",
              border: "1px solid var(--color-border-subtle, #e2e8f0)",
              borderRadius: "var(--radius-lg, 8px)",
              padding: "4px",
              display: "flex",
              alignItems: "center",
              gap: "4px",
              overflowX: "auto",
              boxShadow: "0 1px 2px rgba(15, 23, 42, 0.04)",
              flex: 1,
              minWidth: "320px",
            }}
          >
            {TRIAGE_TABS.map((tab) => {
              const isSelected = activeTriage === tab.id;
              const count = counts[tab.id];
              const isBlockedTab = tab.id === "blocked";
              const hasBlockedExceptions = isBlockedTab && count > 0;

              return (
                <button
                  key={tab.id}
                  role="tab"
                  type="button"
                  aria-selected={isSelected}
                  aria-controls="work-orders-table-panel"
                  onClick={() => handleTriageSelect(tab.id)}
                  title={tab.description}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "8px",
                    padding: "8px 12px",
                    borderRadius: "var(--radius-md, 6px)",
                    minHeight: "38px",
                    fontSize: "13px",
                    fontWeight: isSelected ? 600 : 500,
                    color: isSelected
                      ? "var(--color-primary, #1d4ed8)"
                      : "var(--color-text-secondary, #475569)",
                    backgroundColor: isSelected
                      ? "var(--color-primary-subtle, #eff6ff)"
                      : "transparent",
                    border: isSelected
                      ? "1px solid var(--color-action-subtle-border, #bfdbfe)"
                      : "1px solid transparent",
                    cursor: "pointer",
                    whiteSpace: "nowrap",
                    transition: "all 120ms ease",
                    outline: "none",
                  }}
                  onMouseEnter={(e) => {
                    if (!isSelected) {
                      e.currentTarget.style.backgroundColor = "#f8f9fa";
                      e.currentTarget.style.color = "#0f172a";
                    }
                  }}
                  onMouseLeave={(e) => {
                    if (!isSelected) {
                      e.currentTarget.style.backgroundColor = "transparent";
                      e.currentTarget.style.color = "#475569";
                    }
                  }}
                >
                  <span>{tab.label}</span>
                  <span
                    style={{
                      height: "20px",
                      minWidth: "20px",
                      padding: "0 6px",
                      borderRadius: "9999px",
                      fontSize: "11px",
                      fontWeight: 700,
                      fontVariantNumeric: "tabular-nums",
                      display: "inline-flex",
                      alignItems: "center",
                      justifyContent: "center",
                      backgroundColor: hasBlockedExceptions
                        ? "#fffbeb"
                        : isSelected
                          ? "#dbeafe"
                          : "#f1f3f5",
                      color: hasBlockedExceptions
                        ? "#92400e"
                        : isSelected
                          ? "#1d4ed8"
                          : "#64748b",
                      border: hasBlockedExceptions
                        ? "1px solid #fde68a"
                        : "1px solid transparent",
                    }}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Segmented View Mode Toggle: [ 📋 List | 🗺️ Map ] - Guaranteed permanently visible in BOTH views */}
          <div
            role="radiogroup"
            aria-label="Work orders view mode"
            style={{
              display: "inline-flex",
              alignItems: "center",
              backgroundColor: "#f1f5f9",
              borderRadius: "8px",
              padding: "3px",
              border: "1px solid #cbd5e1",
              flexShrink: 0,
              boxShadow: "0 1px 2px rgba(15, 23, 42, 0.04)",
            }}
          >
            <button
              type="button"
              role="radio"
              aria-checked={viewMode === "list"}
              onClick={() => setViewMode("list")}
              data-testid="view-mode-list-toggle"
              style={{
                display: "flex",
                alignItems: "center",
                gap: "5px",
                padding: "6px 12px",
                fontSize: "13px",
                fontWeight: viewMode === "list" ? 600 : 500,
                color: viewMode === "list" ? "#0f172a" : "#64748b",
                backgroundColor:
                  viewMode === "list" ? "#ffffff" : "transparent",
                borderRadius: "6px",
                border: "none",
                cursor: "pointer",
                boxShadow:
                  viewMode === "list"
                    ? "0 1px 2px rgba(15, 23, 42, 0.1)"
                    : "none",
                transition: "all 0.15s ease",
              }}
            >
              <span>List</span>
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={viewMode === "map"}
              onClick={() => setViewMode("map")}
              data-testid="view-mode-map-toggle"
              style={{
                display: "flex",
                alignItems: "center",
                gap: "5px",
                padding: "6px 12px",
                fontSize: "13px",
                fontWeight: viewMode === "map" ? 600 : 500,
                color: viewMode === "map" ? "#0f172a" : "#64748b",
                backgroundColor: viewMode === "map" ? "#ffffff" : "transparent",
                borderRadius: "6px",
                border: "none",
                cursor: "pointer",
                boxShadow:
                  viewMode === "map"
                    ? "0 1px 2px rgba(15, 23, 42, 0.1)"
                    : "none",
                transition: "all 0.15s ease",
              }}
            >
              <span>Map</span>
            </button>
          </div>
        </div>

        {/* 2. Secondary Filter Toolbar */}
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: "12px",
            marginBottom: "16px",
            backgroundColor: "var(--color-bg-surface, #ffffff)",
            border: "1px solid var(--color-border-subtle, #e2e8f0)",
            borderRadius: "var(--radius-lg, 8px)",
            padding: "10px 14px",
            boxShadow: "0 1px 2px rgba(15, 23, 42, 0.04)",
          }}
        >
          {/* Left: Search + Dropdown Filters + Overdue Toggle */}
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              gap: "8px",
              flex: 1,
              minWidth: "280px",
            }}
          >
            {/* Search Input */}
            <div
              style={{
                position: "relative",
                display: "flex",
                alignItems: "center",
                minWidth: "200px",
                maxWidth: "300px",
                width: "100%",
              }}
            >
              <svg
                width="15"
                height="15"
                viewBox="0 0 24 24"
                fill="none"
                stroke="#64748b"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                style={{
                  position: "absolute",
                  left: "10px",
                  pointerEvents: "none",
                }}
                aria-hidden="true"
              >
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search ref, title, customer..."
                aria-label="Filter work orders by text"
                data-testid="work-orders-search-input"
                style={{
                  width: "100%",
                  padding: "7px 28px 7px 32px",
                  borderRadius: "var(--radius-md, 6px)",
                  border: "1px solid var(--color-border-default, #cbd5e1)",
                  backgroundColor: "#f8f9fa",
                  fontSize: "13px",
                  color: "var(--color-text-primary, #0f172a)",
                  outline: "none",
                }}
                onFocus={(e) => {
                  e.currentTarget.style.backgroundColor = "#ffffff";
                  e.currentTarget.style.borderColor =
                    "var(--color-primary, #1d4ed8)";
                }}
                onBlur={(e) => {
                  e.currentTarget.style.backgroundColor = "#f8f9fa";
                  e.currentTarget.style.borderColor = "#cbd5e1";
                }}
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery("")}
                  aria-label="Clear search"
                  style={{
                    position: "absolute",
                    right: "8px",
                    color: "#94a3b8",
                    fontSize: "13px",
                    lineHeight: 1,
                    padding: "2px",
                    cursor: "pointer",
                  }}
                >
                  ✕
                </button>
              )}
            </div>

            {/* Priority Custom Dropdown */}
            <AppDropdown
              value={priorityFilter}
              onChange={(val) =>
                setPriorityFilter(val as "all" | WorkOrderPriority)
              }
              ariaLabel="Filter by priority"
              minWidth={135}
              options={[
                { value: "all", label: "All Priorities" },
                { value: "urgent", label: "Urgent" },
                { value: "high", label: "High" },
                { value: "medium", label: "Medium" },
                { value: "low", label: "Low" },
              ]}
            />

            {/* Technician Custom Dropdown */}
            <AppDropdown
              value={technicianFilter}
              onChange={(val) => setTechnicianFilter(val)}
              ariaLabel="Filter by technician"
              minWidth={160}
              options={[
                { value: "all", label: "All Technicians" },
                { value: "unassigned", label: "Unassigned Only" },
                ...technicians.map((t) => ({
                  value: t.id,
                  label: t.name,
                })),
              ]}
            />

            {/* Status Custom Dropdown */}
            <AppDropdown
              value={statusFilter}
              onChange={(val) => setStatusFilter(val)}
              ariaLabel="Filter by lifecycle status"
              minWidth={150}
              options={[
                { value: "all", label: "All Statuses" },
                { value: "Draft", label: "Draft" },
                { value: "Assigned", label: "Assigned" },
                { value: "Accepted", label: "Accepted" },
                { value: "En route", label: "En route" },
                { value: "On site", label: "On site" },
                { value: "Work completed", label: "Work completed" },
                { value: "Customer confirmed", label: "Customer confirmed" },
                { value: "Closed", label: "Closed" },
                { value: "Cancelled", label: "Cancelled" },
              ]}
            />

            {/* Overdue Quick Filter Toggle */}
            <button
              type="button"
              aria-pressed={isOverdueOnly}
              aria-label="Filter overdue work orders"
              data-testid="overdue-filter-toggle"
              onClick={() => setIsOverdueOnly(!isOverdueOnly)}
              title="Filter work orders with due date in the past"
              style={{
                display: "flex",
                alignItems: "center",
                gap: "6px",
                padding: "6px 10px",
                borderRadius: "var(--radius-md, 6px)",
                fontSize: "12px",
                fontWeight: 600,
                backgroundColor: isOverdueOnly ? "#fef2f2" : "#ffffff",
                color: isOverdueOnly ? "#b91c1c" : "#64748b",
                border: `1px solid ${isOverdueOnly ? "#fecaca" : "#cbd5e1"}`,
                cursor: "pointer",
                transition: "all 120ms ease",
              }}
            >
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="10" />
                <polyline points="12 6 12 12 16 14" />
              </svg>
              <span>Overdue</span>
              {counts.overdue > 0 && (
                <span
                  style={{
                    height: "18px",
                    minWidth: "18px",
                    padding: "0 5px",
                    borderRadius: "9999px",
                    fontSize: "11px",
                    fontWeight: 700,
                    fontVariantNumeric: "tabular-nums",
                    backgroundColor: isOverdueOnly ? "#b91c1c" : "#fef2f2",
                    color: isOverdueOnly ? "#ffffff" : "#b91c1c",
                  }}
                >
                  {counts.overdue}
                </span>
              )}
            </button>
          </div>

          {/* Right: View Toggle (List / Map) & Count Feedback & Reset */}
          <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
            {/* View Mode Toggle */}
            <div
              role="radiogroup"
              aria-label="Work orders view mode"
              style={{
                display: "inline-flex",
                alignItems: "center",
                backgroundColor: "#f1f5f9",
                borderRadius: "6px",
                padding: "2px",
                border: "1px solid #e2e8f0",
              }}
            >
              <button
                type="button"
                role="radio"
                aria-checked={viewMode === "list"}
                onClick={() => setViewMode("list")}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "5px",
                  padding: "4px 10px",
                  fontSize: "12px",
                  fontWeight: viewMode === "list" ? 600 : 500,
                  color: viewMode === "list" ? "#0f172a" : "#64748b",
                  backgroundColor:
                    viewMode === "list" ? "#ffffff" : "transparent",
                  borderRadius: "4px",
                  border: "none",
                  cursor: "pointer",
                  boxShadow:
                    viewMode === "list"
                      ? "0 1px 2px rgba(15, 23, 42, 0.08)"
                      : "none",
                  transition: "background-color 0.15s ease",
                }}
              >
                <span>📋</span>
                <span>List</span>
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={viewMode === "map"}
                onClick={() => setViewMode("map")}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "5px",
                  padding: "4px 10px",
                  fontSize: "12px",
                  fontWeight: viewMode === "map" ? 600 : 500,
                  color: viewMode === "map" ? "#0f172a" : "#64748b",
                  backgroundColor:
                    viewMode === "map" ? "#ffffff" : "transparent",
                  borderRadius: "4px",
                  border: "none",
                  cursor: "pointer",
                  boxShadow:
                    viewMode === "map"
                      ? "0 1px 2px rgba(15, 23, 42, 0.08)"
                      : "none",
                  transition: "background-color 0.15s ease",
                }}
              >
                <span>🗺️</span>
                <span>Map</span>
              </button>
            </div>

            <span
              style={{
                fontSize: "12px",
                color: "var(--color-text-muted, #64748b)",
                fontVariantNumeric: "tabular-nums",
              }}
            >
              Showing{" "}
              <strong style={{ color: "#0f172a" }}>
                {filteredWorkOrders.length}
              </strong>{" "}
              of <strong>{workOrders.length}</strong>
            </span>

            {isAnyFilterActive && (
              <button
                type="button"
                onClick={handleResetFilters}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "4px",
                  fontSize: "12px",
                  fontWeight: 600,
                  color: "var(--color-primary, #1d4ed8)",
                  padding: "4px 8px",
                  borderRadius: "var(--radius-sm, 4px)",
                  backgroundColor: "#eff6ff",
                  cursor: "pointer",
                }}
              >
                <span>Reset filters</span>
              </button>
            )}
          </div>
        </div>

        {/* Main View: Work Orders Table or Map */}
        {viewMode === "map" ? (
          <WorkOrdersMapView
            workOrders={filteredWorkOrders}
            sites={sites}
            technicians={technicians}
            selectedWoId={selectedWo?.id || null}
            onSelectWorkOrder={(wo) => {
              selectWorkOrder(wo);
            }}
          />
        ) : (
          <div
            id="work-orders-table-panel"
            style={{
              display: "grid",
              gridTemplateColumns: "1fr",
              alignItems: "start",
            }}
          >
            {/* Table Container / Empty States */}
            {workOrders.length === 0 ? (
              // Empty State: Workspace has zero work orders
              <div
                className="animate-fade-in"
                style={{
                  animationDelay: "200ms",
                  padding: "48px 24px",
                  textAlign: "center",
                  backgroundColor: "var(--color-bg-surface, #ffffff)",
                  border: "1px solid var(--color-border-subtle, #e2e8f0)",
                  borderRadius: "var(--radius-lg, 8px)",
                  boxShadow: "0 1px 3px rgba(15, 23, 42, 0.04)",
                }}
              >
                <div
                  style={{
                    width: "48px",
                    height: "48px",
                    borderRadius: "50%",
                    backgroundColor: "#f1f5f9",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    margin: "0 auto 16px",
                    color: "#64748b",
                  }}
                >
                  <svg
                    width="24"
                    height="24"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <rect width="8" height="4" x="8" y="2" rx="1" ry="1" />
                    <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
                  </svg>
                </div>
                <h3
                  style={{
                    fontSize: "16px",
                    fontWeight: 600,
                    color: "var(--color-text-primary, #0f172a)",
                    marginBottom: "4px",
                  }}
                >
                  No work orders in this workspace
                </h3>
                <p
                  style={{
                    fontSize: "13px",
                    color: "var(--color-text-secondary, #475569)",
                    maxWidth: "400px",
                    margin: "0 auto 16px",
                    lineHeight: 1.45,
                  }}
                >
                  No work orders currently exist in{" "}
                  {activeMembership?.organizationName ??
                    activeOrgId ??
                    "Workspace"}. Create a new work order to begin dispatching.
                </p>
                <button
                  type="button"
                  onClick={() => setShowCreateModal(true)}
                  style={{
                    backgroundColor: "var(--color-primary, #1d4ed8)",
                    color: "#ffffff",
                    padding: "8px 16px",
                    borderRadius: "var(--radius-md, 6px)",
                    fontWeight: 600,
                    fontSize: "13px",
                    cursor: "pointer",
                  }}
                >
                  + New Work Order
                </button>
              </div>
            ) : filteredWorkOrders.length === 0 ? (
              // Empty State: Active filters returned zero matches
              <div
                style={{
                  padding: "48px 24px",
                  textAlign: "center",
                  backgroundColor: "var(--color-bg-surface, #ffffff)",
                  border: "1px solid var(--color-border-subtle, #e2e8f0)",
                  borderRadius: "var(--radius-lg, 8px)",
                  boxShadow: "0 1px 3px rgba(15, 23, 42, 0.04)",
                }}
              >
                <div
                  style={{
                    width: "48px",
                    height: "48px",
                    borderRadius: "50%",
                    backgroundColor: "#f1f5f9",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    margin: "0 auto 16px",
                    color: "#64748b",
                  }}
                >
                  <svg
                    width="24"
                    height="24"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <circle cx="11" cy="11" r="8" />
                    <line x1="21" y1="21" x2="16.65" y2="16.65" />
                  </svg>
                </div>
                <h3
                  style={{
                    fontSize: "16px",
                    fontWeight: 600,
                    color: "var(--color-text-primary, #0f172a)",
                    marginBottom: "4px",
                  }}
                >
                  No matching work orders
                </h3>
                <p
                  style={{
                    fontSize: "13px",
                    color: "var(--color-text-secondary, #475569)",
                    maxWidth: "400px",
                    margin: "0 auto 16px",
                    lineHeight: 1.45,
                  }}
                >
                  No work orders match the active triage tab and filter
                  parameters. Try clearing filters to view all orders.
                </p>
                <button
                  type="button"
                  onClick={handleResetFilters}
                  style={{
                    backgroundColor: "#f1f5f9",
                    color: "#0f172a",
                    border: "1px solid #cbd5e1",
                    padding: "8px 16px",
                    borderRadius: "var(--radius-md, 6px)",
                    fontWeight: 600,
                    fontSize: "13px",
                    cursor: "pointer",
                  }}
                >
                  Reset all filters
                </button>
              </div>
            ) : (
              // Dispatched Work Orders Operations Grid Container
              <div
                style={{
                  backgroundColor: "var(--color-bg-surface, #ffffff)",
                  border: "1px solid var(--color-border-subtle, #e2e8f0)",
                  borderRadius: "var(--radius-lg, 8px)",
                  overflow: "hidden",
                  boxShadow: "0 1px 3px rgba(15, 23, 42, 0.04)",
                }}
              >
                {/* Table Header Summary */}
                <div
                  style={{
                    padding: "14px 20px",
                    borderBottom:
                      "1px solid var(--color-border-subtle, #e2e8f0)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                  }}
                >
                  <div
                    style={{
                      fontWeight: 600,
                      fontSize: "14px",
                      color: "var(--color-text-primary, #0f172a)",
                    }}
                  >
                    {activeTriage === "all"
                      ? "All Dispatched Work Orders"
                      : TRIAGE_TABS.find((t) => t.id === activeTriage)?.label}
                  </div>
                  <div
                    style={{
                      fontSize: "12px",
                      color: "var(--color-text-muted, #64748b)",
                      fontVariantNumeric: "tabular-nums",
                    }}
                  >
                    {filteredWorkOrders.length} record
                    {filteredWorkOrders.length === 1 ? "" : "s"}
                  </div>
                </div>

                {/* Selection Banner */}
                {selectedRowIds.size > 0 && (
                  <div
                    role="region"
                    aria-label="Table row selection bar"
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      padding: "10px 20px",
                      backgroundColor: "#eff6ff",
                      borderBottom: "1px solid #bfdbfe",
                      fontSize: "13px",
                      color: "#1e40af",
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "8px",
                        fontWeight: 600,
                      }}
                    >
                      <span style={{ fontSize: "15px" }}>✓</span>
                      <span>
                        {selectedRowIds.size} work order
                        {selectedRowIds.size === 1 ? "" : "s"} selected
                      </span>
                      <span
                        style={{
                          fontWeight: 400,
                          color: "#3b82f6",
                          fontSize: "12px",
                          marginLeft: "8px",
                        }}
                      >
                        (Bulk operations scheduled for future release)
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedRowIds(new Set())}
                      style={{
                        fontSize: "12px",
                        fontWeight: 600,
                        color: "#1d4ed8",
                        backgroundColor: "#ffffff",
                        border: "1px solid #93c5fd",
                        padding: "4px 10px",
                        borderRadius: "var(--radius-sm, 4px)",
                        cursor: "pointer",
                      }}
                    >
                      Clear selection
                    </button>
                  </div>
                )}

                {/* Scrollable Table Viewport (Sticky columns 0 & 1, min-width 1084px) */}
                <div style={{ overflowX: "auto" }}>
                  <table
                    style={{
                      width: "100%",
                      minWidth: "1084px",
                      borderCollapse: "collapse",
                      textAlign: "left",
                      fontSize: "13px",
                    }}
                  >
                    <thead>
                      <tr
                        style={{
                          backgroundColor: "var(--color-bg-subtle, #f8fafc)",
                          borderBottom:
                            "1px solid var(--color-border-subtle, #e2e8f0)",
                          color: "var(--color-text-secondary, #475569)",
                          fontWeight: 600,
                        }}
                      >
                        {/* Col 0: Checkbox (Sticky left: 0) */}
                        <th
                          style={{
                            width: "44px",
                            minWidth: "44px",
                            maxWidth: "44px",
                            padding: "10px 12px",
                            textAlign: "center",
                            position: "sticky",
                            left: 0,
                            zIndex: 30,
                            backgroundColor: "#f8fafc",
                          }}
                        >
                          <input
                            ref={selectAllRef}
                            type="checkbox"
                            checked={isAllSelected}
                            onChange={handleToggleSelectAll}
                            aria-label="Select all work orders on this page"
                            style={{
                              cursor: "pointer",
                              width: "16px",
                              height: "16px",
                            }}
                          />
                        </th>

                        {/* Col 1: Work Order Ref & Title (Sticky left: 44px) */}
                        <th
                          aria-sort={
                            sortField === "reference"
                              ? sortDirection === "asc"
                                ? "ascending"
                                : "descending"
                              : "none"
                          }
                          style={{
                            width: "250px",
                            minWidth: "250px",
                            maxWidth: "250px",
                            padding: "10px 16px",
                            position: "sticky",
                            left: "44px",
                            zIndex: 30,
                            backgroundColor: "#f8fafc",
                            borderRight: "1px solid #e2e8f0",
                            boxShadow: "2px 0 4px -2px rgba(15, 23, 42, 0.08)",
                          }}
                        >
                          {renderSortHeader("reference", "Work Order")}
                        </th>

                        {/* Col 2: Customer & Site */}
                        <th
                          style={{
                            width: "180px",
                            minWidth: "180px",
                            padding: "10px 16px",
                          }}
                        >
                          Customer & Site
                        </th>

                        {/* Col 3: Priority */}
                        <th
                          aria-sort={
                            sortField === "priority"
                              ? sortDirection === "asc"
                                ? "ascending"
                                : "descending"
                              : "none"
                          }
                          style={{
                            width: "110px",
                            minWidth: "110px",
                            padding: "10px 16px",
                          }}
                        >
                          {renderSortHeader("priority", "Priority")}
                        </th>

                        {/* Col 4: Status */}
                        <th
                          aria-sort={
                            sortField === "status"
                              ? sortDirection === "asc"
                                ? "ascending"
                                : "descending"
                              : "none"
                          }
                          style={{
                            width: "140px",
                            minWidth: "140px",
                            padding: "10px 16px",
                          }}
                        >
                          {renderSortHeader("status", "Status")}
                        </th>

                        {/* Col 5: Technician */}
                        <th
                          aria-sort={
                            sortField === "technician"
                              ? sortDirection === "asc"
                                ? "ascending"
                                : "descending"
                              : "none"
                          }
                          style={{
                            width: "140px",
                            minWidth: "140px",
                            padding: "10px 16px",
                          }}
                        >
                          {renderSortHeader("technician", "Technician")}
                        </th>

                        {/* Col 6: Due Date */}
                        <th
                          aria-sort={
                            sortField === "dueAt"
                              ? sortDirection === "asc"
                                ? "ascending"
                                : "descending"
                              : "none"
                          }
                          style={{
                            width: "130px",
                            minWidth: "130px",
                            padding: "10px 16px",
                          }}
                        >
                          {renderSortHeader("dueAt", "Due Date")}
                        </th>

                        {/* Col 7: Exceptions & Actions */}
                        <th
                          style={{
                            width: "110px",
                            minWidth: "110px",
                            padding: "10px 20px",
                            textAlign: "right",
                          }}
                        >
                          Actions
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                    {sortedAndFilteredWorkOrders.map((wo, index) => {
                        const customer = customers.find(
                          (c) => c.id === wo.customerId,
                        );
                        const site = sites.find((s) => s.id === wo.siteId);
                        const asset = assets.find((a) => a.id === wo.assetId);
                        const tech = technicians.find(
                          (t) => t.id === wo.assignedTechnicianId,
                        );

                        const isRowSelected = selectedRowIds.has(wo.id);
                        const isInspectorSelected = selectedWo?.id === wo.id;
                        const isOverdue = isJobOverdue(wo);

                        const rowBg =
                          isRowSelected || isInspectorSelected
                            ? "#eff6ff"
                            : "#ffffff";

                        return (
                          <tr
                            key={wo.id}
                            data-wo-id={wo.id}
                            tabIndex={-1}
                            className="animate-slide-up"
                            style={{
                              animationDelay: `${index * 25}ms`,
                              borderBottom:
                                "1px solid var(--color-border-subtle, #e2e8f0)",
                              cursor: "pointer",
                              backgroundColor: rowBg,
                              transition: "background-color 0.12s ease",
                            }}
                            onMouseEnter={(e) => {
                              if (!isRowSelected && !isInspectorSelected) {
                                e.currentTarget.style.backgroundColor =
                                  "#f8fafc";
                                const stickyCells =
                                  e.currentTarget.querySelectorAll(
                                    ".sticky-cell",
                                  );
                                stickyCells.forEach((c) => {
                                  (c as HTMLElement).style.backgroundColor =
                                    "#f8fafc";
                                });
                              }
                            }}
                            onMouseLeave={(e) => {
                              if (!isRowSelected && !isInspectorSelected) {
                                e.currentTarget.style.backgroundColor =
                                  "#ffffff";
                                const stickyCells =
                                  e.currentTarget.querySelectorAll(
                                    ".sticky-cell",
                                  );
                                stickyCells.forEach((c) => {
                                  (c as HTMLElement).style.backgroundColor =
                                    "#ffffff";
                                });
                              }
                            }}
                          >
                            {/* Col 0: Checkbox (Sticky left: 0) */}
                            <td
                              className="sticky-cell"
                              style={{
                                width: "44px",
                                minWidth: "44px",
                                maxWidth: "44px",
                                padding: "12px 12px",
                                textAlign: "center",
                                position: "sticky",
                                left: 0,
                                zIndex: 10,
                                backgroundColor: rowBg,
                                boxShadow: isInspectorSelected
                                  ? "inset 3px 0 0 #1d4ed8"
                                  : undefined,
                              }}
                            >
                              <input
                                type="checkbox"
                                checked={isRowSelected}
                                onChange={() => handleToggleRow(wo.id)}
                                onClick={(e) => e.stopPropagation()}
                                aria-label={`Select work order ${wo.reference}`}
                                style={{
                                  cursor: "pointer",
                                  width: "16px",
                                  height: "16px",
                                }}
                              />
                            </td>

                            {/* Col 1: Work Order Ref & Title (Sticky left: 44px) */}
                            <td
                              className="sticky-cell"
                              style={{
                                width: "250px",
                                minWidth: "250px",
                                maxWidth: "250px",
                                padding: "12px 16px",
                                position: "sticky",
                                left: "44px",
                                zIndex: 10,
                                backgroundColor: rowBg,
                                borderRight: "1px solid #e2e8f0",
                                boxShadow:
                                  "2px 0 4px -2px rgba(15, 23, 42, 0.08)",
                              }}
                            >
                              <div
                                style={{
                                  display: "flex",
                                  alignItems: "center",
                                  gap: "6px",
                                }}
                              >
                                <span
                                  style={{
                                    fontFamily: "var(--font-mono, monospace)",
                                    fontWeight: 700,
                                    color: "var(--color-primary, #1d4ed8)",
                                    fontSize: "13px",
                                  }}
                                >
                                  {wo.reference}
                                </span>
                                {asset?.referenceTag && (
                                  <span
                                    title={`Asset: ${asset.name}`}
                                    style={{
                                      fontSize: "10px",
                                      fontFamily: "var(--font-mono, monospace)",
                                      fontWeight: 600,
                                      padding: "1px 5px",
                                      borderRadius: "4px",
                                      backgroundColor: "#f1f5f9",
                                      color: "#475569",
                                      border: "1px solid #e2e8f0",
                                    }}
                                  >
                                    {asset.referenceTag}
                                  </span>
                                )}
                              </div>
                              <div
                                title={wo.title}
                                style={{
                                  fontSize: "12px",
                                  color: "#334155",
                                  marginTop: "2px",
                                  whiteSpace: "nowrap",
                                  overflow: "hidden",
                                  textOverflow: "ellipsis",
                                }}
                              >
                                {wo.title}
                              </div>
                            </td>

                            {/* Col 2: Customer & Site */}
                            <td
                              style={{
                                width: "180px",
                                minWidth: "180px",
                                padding: "12px 16px",
                              }}
                            >
                              <div
                                style={{
                                  fontSize: "13px",
                                  fontWeight: 600,
                                  color: "#0f172a",
                                  whiteSpace: "nowrap",
                                  overflow: "hidden",
                                  textOverflow: "ellipsis",
                                }}
                              >
                                {customer?.name || "—"}
                              </div>
                              <div
                                style={{
                                  fontSize: "12px",
                                  color: "#64748b",
                                  marginTop: "2px",
                                  whiteSpace: "nowrap",
                                  overflow: "hidden",
                                  textOverflow: "ellipsis",
                                }}
                              >
                                {site?.name || "—"}
                              </div>
                            </td>

                            {/* Col 3: Priority */}
                            <td
                              style={{
                                width: "110px",
                                minWidth: "110px",
                                padding: "12px 16px",
                              }}
                            >
                              <span
                                style={{
                                  fontSize: "11px",
                                  fontWeight: 700,
                                  textTransform: "uppercase",
                                  letterSpacing: "0.025em",
                                  padding: "3px 8px",
                                  borderRadius: "var(--radius-sm, 4px)",
                                  display: "inline-block",
                                  backgroundColor:
                                    wo.priority === "urgent"
                                      ? "#fee2e2"
                                      : wo.priority === "high"
                                        ? "#ffedd5"
                                        : wo.priority === "medium"
                                          ? "#f1f5f9"
                                          : "#f8fafc",
                                  color:
                                    wo.priority === "urgent"
                                      ? "#991b1b"
                                      : wo.priority === "high"
                                        ? "#9a3412"
                                        : wo.priority === "medium"
                                          ? "#475569"
                                          : "#64748b",
                                  border: `1px solid ${
                                    wo.priority === "urgent"
                                      ? "#fecaca"
                                      : wo.priority === "high"
                                        ? "#fed7aa"
                                        : "#e2e8f0"
                                  }`,
                                }}
                              >
                                {wo.priority}
                              </span>
                            </td>

                            {/* Col 4: Status */}
                            <td
                              style={{
                                width: "140px",
                                minWidth: "140px",
                                padding: "12px 16px",
                              }}
                            >
                              {(() => {
                                const style = getStatusStyles(wo.status);
                                return (
                                  <span
                                    style={{
                                      fontSize: "12px",
                                      fontWeight: 600,
                                      padding: "3px 8px",
                                      borderRadius: "var(--radius-sm, 4px)",
                                      backgroundColor: style.bg,
                                      color: style.text,
                                      border: `1px solid ${style.border}`,
                                      display: "inline-block",
                                      whiteSpace: "nowrap",
                                    }}
                                  >
                                    {wo.status}
                                  </span>
                                );
                              })()}
                            </td>

                            {/* Col 5: Technician */}
                            <td
                              style={{
                                width: "140px",
                                minWidth: "140px",
                                padding: "12px 16px",
                              }}
                            >
                              {tech ? (
                                <div>
                                  <div
                                    style={{
                                      fontSize: "13px",
                                      fontWeight: 500,
                                      color: "#0f172a",
                                    }}
                                  >
                                    {tech.name}
                                  </div>
                                  <div
                                    style={{
                                      fontSize: "11px",
                                      color: "#64748b",
                                      textTransform: "capitalize",
                                      marginTop: "1px",
                                    }}
                                  >
                                    {tech.trade}
                                  </div>
                                </div>
                              ) : (
                                <span
                                  style={{
                                    fontStyle: "italic",
                                    color: "#94a3b8",
                                    fontSize: "12px",
                                  }}
                                >
                                  Unassigned
                                </span>
                              )}
                            </td>

                            {/* Col 6: Due Date */}
                            <td
                              style={{
                                width: "130px",
                                minWidth: "130px",
                                padding: "12px 16px",
                              }}
                            >
                              <div
                                style={{
                                  fontSize: "12px",
                                  fontVariantNumeric: "tabular-nums",
                                  color: "#334155",
                                }}
                              >
                                {formatDueDate(wo.dueAt, orgTimezone)}
                              </div>
                              {isOverdue && (
                                <div
                                  style={{
                                    fontSize: "11px",
                                    color: "#b91c1c",
                                    fontWeight: 600,
                                    marginTop: "2px",
                                    display: "flex",
                                    alignItems: "center",
                                    gap: "4px",
                                  }}
                                >
                                  <span>⚠️ Overdue</span>
                                </div>
                              )}
                            </td>

                            {/* Col 7: Exceptions & Actions */}
                            <td
                              style={{
                                width: "110px",
                                minWidth: "110px",
                                padding: "12px 20px",
                                textAlign: "right",
                                position: "relative",
                              }}
                            >
                              <div
                                style={{
                                  display: "flex",
                                  alignItems: "center",
                                  justifyContent: "flex-end",
                                  gap: "8px",
                                }}
                              >
                                {wo.blockedState?.isBlocked && (
                                  <span
                                    style={{
                                      fontSize: "10px",
                                      fontWeight: 700,
                                      backgroundColor:
                                        "var(--status-blocked-bg, #fee2e2)",
                                      color:
                                        "var(--status-blocked-text, #991b1b)",
                                      padding: "2px 5px",
                                      borderRadius: "var(--radius-sm, 4px)",
                                      border:
                                        "1px solid var(--status-blocked-border, #fecaca)",
                                      letterSpacing: "0.02em",
                                    }}
                                  >
                                    BLOCKED
                                  </span>
                                )}

                                <div style={{ position: "relative" }}>
                                  <button
                                    type="button"
                                    data-wo-menu-trigger={wo.id}
                                    onPointerDown={(e) => e.stopPropagation()}
                                    aria-label={`Actions for ${wo.reference}`}
                                    aria-haspopup="menu"
                                    aria-expanded={activeMenuWoId === wo.id}
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      if (activeMenuWoId === wo.id) {
                                        setActiveMenuWoId(null);
                                        setActiveMenuAnchor(null);
                                        return;
                                      }
                                      const rect =
                                        e.currentTarget.getBoundingClientRect();
                                      const estimatedHeight = 200;
                                      const openUpward =
                                        rect.bottom + estimatedHeight >
                                        window.innerHeight;
                                      setActiveMenuAnchor({
                                        top: openUpward
                                          ? Math.max(
                                              8,
                                              rect.top - estimatedHeight,
                                            )
                                          : rect.bottom + 4,
                                        right: Math.max(
                                          8,
                                          window.innerWidth - rect.right,
                                        ),
                                      });
                                      setActiveMenuWoId(wo.id);
                                    }}
                                    style={{
                                      width: "28px",
                                      height: "28px",
                                      minWidth: "28px",
                                      minHeight: "28px",
                                      padding: 0,
                                      borderRadius: "var(--radius-md, 6px)",
                                      border: "1px solid #cbd5e1",
                                      backgroundColor:
                                        activeMenuWoId === wo.id
                                          ? "#f1f5f9"
                                          : "#ffffff",
                                      color: "#475569",
                                      cursor: "pointer",
                                      display: "inline-flex",
                                      alignItems: "center",
                                      justifyContent: "center",
                                      transition: "all 120ms ease",
                                    }}
                                  >
                                    <svg
                                      width="14"
                                      height="14"
                                      viewBox="0 0 16 16"
                                      fill="currentColor"
                                      aria-hidden="true"
                                    >
                                      <circle cx="3" cy="8" r="1.5" />
                                      <circle cx="8" cy="8" r="1.5" />
                                      <circle cx="13" cy="8" r="1.5" />
                                    </svg>
                                  </button>

                                  {/* Contextual Action Menu Dropdown */}
                                  {activeMenuWoId === wo.id &&
                                    typeof document !== "undefined" &&
                                    createPortal(
                                    <div
                                      role="menu"
                                      data-wo-action-menu={wo.id}
                                      aria-label={`Action menu for ${wo.reference}`}
                                      onPointerDown={(e) => e.stopPropagation()}
                                      onClick={(e) => e.stopPropagation()}
                                      style={{
                                        position: "fixed",
                                        right: activeMenuAnchor?.right ?? 24,
                                        top: activeMenuAnchor?.top ?? 120,
                                        backgroundColor: "#ffffff",
                                        border: "1px solid #cbd5e1",
                                        borderRadius: "var(--radius-md, 6px)",
                                        boxShadow:
                                          "0 10px 25px -3px rgba(15, 23, 42, 0.16), 0 4px 10px -4px rgba(15, 23, 42, 0.1)",
                                        zIndex: 99999,
                                        minWidth: "210px",
                                        padding: "4px 0",
                                        textAlign: "left",
                                      }}
                                    >
                                      {/* Lifecycle-aware actions */}
                                      {wo.status === "Draft" && (
                                        <button
                                          role="menuitem"
                                          type="button"
                                          onClick={() => {
                                            setActiveMenuWoId(null);
                                            setAssignModalWo(wo);
                                            setSelectedTechForAssign(
                                              wo.assignedTechnicianId || "",
                                            );
                                          }}
                                          style={menuItemStyle}
                                          onMouseEnter={(e) =>
                                            (e.currentTarget.style.backgroundColor =
                                              "#f8fafc")
                                          }
                                          onMouseLeave={(e) =>
                                            (e.currentTarget.style.backgroundColor =
                                              "transparent")
                                          }
                                        >
                                          <span>👤</span>
                                          <span>Assign Technician</span>
                                        </button>
                                      )}

                                      {(wo.status === "Assigned" ||
                                        wo.status === "Accepted" ||
                                        wo.status === "En route" ||
                                        wo.status === "On site") && (
                                        <button
                                          role="menuitem"
                                          type="button"
                                          onClick={() => {
                                            setActiveMenuWoId(null);
                                            setAssignModalWo(wo);
                                            setSelectedTechForAssign(
                                              wo.assignedTechnicianId || "",
                                            );
                                          }}
                                          style={menuItemStyle}
                                          onMouseEnter={(e) =>
                                            (e.currentTarget.style.backgroundColor =
                                              "#f8fafc")
                                          }
                                          onMouseLeave={(e) =>
                                            (e.currentTarget.style.backgroundColor =
                                              "transparent")
                                          }
                                        >
                                          <span>🔄</span>
                                          <span>Reassign Technician</span>
                                        </button>
                                      )}

                                      {(wo.status === "Assigned" ||
                                        wo.status === "Accepted" ||
                                        wo.status === "En route" ||
                                        wo.status === "On site") &&
                                        wo.assignedTechnicianId && (
                                          <button
                                            role="menuitem"
                                            type="button"
                                            onClick={() => {
                                              setActiveMenuWoId(null);
                                              setUnassignModalWo(wo);
                                            }}
                                            style={{
                                              ...menuItemStyle,
                                              color: "#dc2626",
                                            }}
                                            onMouseEnter={(e) =>
                                              (e.currentTarget.style.backgroundColor =
                                                "#fef2f2")
                                            }
                                            onMouseLeave={(e) =>
                                              (e.currentTarget.style.backgroundColor =
                                                "transparent")
                                            }
                                          >
                                            <span>👤⃠</span>
                                            <span>Unassign Technician</span>
                                          </button>
                                        )}

                                      {wo.status === "Work completed" && (
                                        <button
                                          role="menuitem"
                                          type="button"
                                          onClick={() => {
                                            inspectorTriggerRef.current =
                                              document.querySelector<HTMLElement>(
                                                `[data-wo-menu-trigger="${wo.id}"]`,
                                              );
                                            setActiveMenuWoId(null);
                                            selectWorkOrder(wo);
                                          }}
                                          style={menuItemStyle}
                                          onMouseEnter={(e) =>
                                            (e.currentTarget.style.backgroundColor =
                                              "#f8fafc")
                                          }
                                          onMouseLeave={(e) =>
                                            (e.currentTarget.style.backgroundColor =
                                              "transparent")
                                          }
                                        >
                                          <span>📋</span>
                                          <span>Open Completion Proof</span>
                                        </button>
                                      )}

                                      {wo.status === "Customer confirmed" &&
                                        (activeRole === "manager" ||
                                        activeRole === "owner" ? (
                                          <button
                                            role="menuitem"
                                            type="button"
                                            onClick={() =>
                                              handleCloseWorkOrder(wo)
                                            }
                                            style={menuItemStyle}
                                            onMouseEnter={(e) =>
                                              (e.currentTarget.style.backgroundColor =
                                                "#f8fafc")
                                            }
                                            onMouseLeave={(e) =>
                                              (e.currentTarget.style.backgroundColor =
                                                "transparent")
                                            }
                                          >
                                            <span>✅</span>
                                            <span>Close Work Order</span>
                                          </button>
                                        ) : (
                                          <div
                                            title="Requires Operations Manager or Owner authorization"
                                            style={{
                                              ...menuItemStyle,
                                              color: "#94a3b8",
                                              cursor: "not-allowed",
                                              backgroundColor: "#f8fafc",
                                              flexDirection: "column",
                                              alignItems: "flex-start",
                                              gap: "2px",
                                            }}
                                          >
                                            <div
                                              style={{
                                                display: "flex",
                                                alignItems: "center",
                                                gap: "6px",
                                              }}
                                            >
                                              <span>🔒</span>
                                              <span>Close Work Order</span>
                                            </div>
                                            <span
                                              style={{
                                                fontSize: "10px",
                                                color: "#64748b",
                                              }}
                                            >
                                              Requires Manager authorization
                                            </span>
                                          </div>
                                        ))}

                                      {wo.blockedState?.isBlocked && (
                                        <button
                                          role="menuitem"
                                          type="button"
                                          onClick={() => {
                                            setActiveMenuWoId(null);
                                            setBlockDetailsWo(wo);
                                          }}
                                          style={menuItemStyle}
                                          onMouseEnter={(e) =>
                                            (e.currentTarget.style.backgroundColor =
                                              "#f8fafc")
                                          }
                                          onMouseLeave={(e) =>
                                            (e.currentTarget.style.backgroundColor =
                                              "transparent")
                                          }
                                        >
                                          <span>⚠️</span>
                                          <span>Review Block Details</span>
                                        </button>
                                      )}

                                      <div
                                        style={{
                                          height: "1px",
                                          backgroundColor: "#e2e8f0",
                                          margin: "4px 0",
                                        }}
                                      />

                                      <button
                                        role="menuitem"
                                        type="button"
                                        onClick={() => {
                                          inspectorTriggerRef.current =
                                            document.querySelector<HTMLElement>(
                                              `[data-wo-menu-trigger="${wo.id}"]`,
                                            );
                                          setActiveMenuWoId(null);
                                          selectWorkOrder(wo);
                                        }}
                                        style={menuItemStyle}
                                        onMouseEnter={(e) =>
                                          (e.currentTarget.style.backgroundColor =
                                            "#f8fafc")
                                        }
                                        onMouseLeave={(e) =>
                                          (e.currentTarget.style.backgroundColor =
                                            "transparent")
                                        }
                                      >
                                        <span>🔍</span>
                                        <span>Open in Inspector</span>
                                      </button>
                                    </div>,
                                    document.body,
                                  )}
                                </div>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Selected Work Order Inspector removed — now a fixed drawer (Step 3A) */}
          </div>
        )}

        {/* Create & Dispatch Work Order Modal (Section 4) */}
        <CreateWorkOrderModal
          isOpen={showCreateModal}
          onClose={() => setShowCreateModal(false)}
          triggerRef={createButtonRef}
          customers={customers}
          sites={sites}
          assets={assets}
          technicians={technicians}
          checklistTemplates={checklistTemplates}
          activeOrgId={activeOrgId}
          activeRole={activeRole}
          orgTimezone={orgTimezone}
          onSubmitCreate={handleCreateWorkOrder}
          onCreateCustomer={
            backendClient.hasAccessToken()
              ? async (input) => {
                  const { customer } = await backendClient.createCustomer(input);
                  await refreshData();
                  return customer.id;
                }
              : undefined
          }
          onCreateSite={
            backendClient.hasAccessToken()
              ? async (input) => {
                  const { site } = await backendClient.createSite(input);
                  await refreshData();
                  return site.id;
                }
              : undefined
          }
          onCreateAsset={
            backendClient.hasAccessToken()
              ? async (input) => {
                  const { asset } = await backendClient.createAsset(input);
                  await refreshData();
                  return asset.id;
                }
              : undefined
          }
        />

        {/* Reassign / Assign Technician Dialog */}
        {assignModalWo && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="assign-modal-title"
            style={{
              position: "fixed",
              inset: 0,
              backgroundColor: "rgba(15, 23, 42, 0.45)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              zIndex: 100,
              backdropFilter: "blur(2px)",
            }}
            onClick={() => setAssignModalWo(null)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              style={{
                backgroundColor: "#ffffff",
                borderRadius: "var(--radius-lg, 8px)",
                width: "100%",
                maxWidth: "460px",
                padding: "24px",
                boxShadow: "0 20px 25px -5px rgba(0, 0, 0, 0.1)",
                border: "1px solid #e2e8f0",
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "flex-start",
                  marginBottom: "16px",
                }}
              >
                <div>
                  <span
                    style={{
                      fontSize: "12px",
                      fontFamily: "var(--font-mono, monospace)",
                      fontWeight: 700,
                      color: "var(--color-primary, #1d4ed8)",
                    }}
                  >
                    {assignModalWo.reference}
                  </span>
                  <h3
                    id="assign-modal-title"
                    style={{
                      fontSize: "17px",
                      fontWeight: 700,
                      color: "#0f172a",
                      marginTop: "2px",
                    }}
                  >
                    {assignModalWo.assignedTechnicianId
                      ? "Reassign Technician"
                      : "Assign Technician"}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setAssignModalWo(null)}
                  aria-label="Close dialog"
                  style={{
                    fontSize: "18px",
                    color: "#64748b",
                    cursor: "pointer",
                    border: "none",
                    background: "none",
                    padding: "2px 6px",
                  }}
                >
                  ✕
                </button>
              </div>

              <p
                style={{
                  fontSize: "13px",
                  color: "#475569",
                  marginBottom: "16px",
                  lineHeight: 1.45,
                }}
              >
                Work Order: <strong>{assignModalWo.title}</strong>
                <br />
                Current status:{" "}
                <span style={{ fontWeight: 600 }}>{assignModalWo.status}</span>
                {assignModalWo.assignedTechnicianId && (
                  <span>
                    {" "}
                    (Currently assigned to{" "}
                    {technicians.find(
                      (t) => t.id === assignModalWo.assignedTechnicianId,
                    )?.name || "Technician"}
                    )
                  </span>
                )}
              </p>

              <form onSubmit={handleAssignSubmit}>
                <div style={{ marginBottom: "20px" }}>
                  <label
                    htmlFor="assign-tech-select"
                    style={{
                      display: "block",
                      fontSize: "12px",
                      fontWeight: 600,
                      color: "#334155",
                      marginBottom: "6px",
                    }}
                  >
                    Select Active Technician:
                  </label>
                  <AppDropdown
                    id="assign-tech-select"
                    ariaLabel="Select Active Technician"
                    value={selectedTechForAssign}
                    onChange={(val) => setSelectedTechForAssign(val)}
                    placeholder="-- Select technician --"
                    style={{ width: "100%" }}
                    options={technicians.map((t) => ({
                      value: t.id,
                      label: `${t.name} (${t.trade} • ${t.skills?.join(", ") || "General"})`,
                    }))}
                  />
                </div>

                <div
                  style={{
                    display: "flex",
                    justifyContent: "flex-end",
                    gap: "10px",
                  }}
                >
                  <button
                    type="button"
                    onClick={() => setAssignModalWo(null)}
                    style={{
                      padding: "8px 16px",
                      backgroundColor: "#f1f5f9",
                      border: "1px solid #cbd5e1",
                      borderRadius: "var(--radius-md, 6px)",
                      fontWeight: 600,
                      fontSize: "13px",
                      color: "#334155",
                      cursor: "pointer",
                    }}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={!selectedTechForAssign || isAssigning}
                    style={{
                      padding: "8px 18px",
                      backgroundColor: "var(--color-primary, #1d4ed8)",
                      border: "1px solid #1d4ed8",
                      borderRadius: "var(--radius-md, 6px)",
                      fontWeight: 600,
                      fontSize: "13px",
                      color: "#ffffff",
                      cursor:
                        !selectedTechForAssign || isAssigning
                          ? "not-allowed"
                          : "pointer",
                      opacity: !selectedTechForAssign || isAssigning ? 0.6 : 1,
                    }}
                  >
                    {isAssigning ? "Assigning..." : "Confirm Assignment"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Unassign Technician Dialog */}
        {unassignModalWo && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="unassign-modal-title"
            style={{
              position: "fixed",
              inset: 0,
              backgroundColor: "rgba(15, 23, 42, 0.45)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              zIndex: 100,
              backdropFilter: "blur(2px)",
            }}
            onClick={() => !isUnassigning && setUnassignModalWo(null)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              style={{
                backgroundColor: "#ffffff",
                borderRadius: "var(--radius-lg, 8px)",
                width: "100%",
                maxWidth: "460px",
                padding: "24px",
                boxShadow: "0 20px 25px -5px rgba(0, 0, 0, 0.1)",
                border: "1px solid #e2e8f0",
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "flex-start",
                  marginBottom: "16px",
                }}
              >
                <div>
                  <span
                    style={{
                      fontSize: "12px",
                      fontFamily: "var(--font-mono, monospace)",
                      fontWeight: 700,
                      color: "var(--color-primary, #1d4ed8)",
                    }}
                  >
                    {unassignModalWo.reference}
                  </span>
                  <h3
                    id="unassign-modal-title"
                    style={{
                      fontSize: "17px",
                      fontWeight: 700,
                      color: "#0f172a",
                      marginTop: "2px",
                    }}
                  >
                    Unassign Technician
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => !isUnassigning && setUnassignModalWo(null)}
                  aria-label="Close dialog"
                  style={{
                    fontSize: "18px",
                    color: "#64748b",
                    cursor: "pointer",
                    border: "none",
                    background: "none",
                    padding: "2px 6px",
                  }}
                >
                  ✕
                </button>
              </div>

              <p
                style={{
                  fontSize: "13px",
                  color: "#475569",
                  marginBottom: "14px",
                  lineHeight: 1.45,
                }}
              >
                Are you sure you want to unassign{" "}
                <strong>
                  {technicians.find(
                    (t) => t.id === unassignModalWo.assignedTechnicianId,
                  )?.name || "the current technician"}
                </strong>{" "}
                from <strong>{unassignModalWo.reference}</strong>?
              </p>

              <div
                style={{
                  padding: "12px 14px",
                  backgroundColor: "#f8fafc",
                  border: "1px solid #e2e8f0",
                  borderRadius: "6px",
                  marginBottom: "16px",
                  display: "flex",
                  flexDirection: "column",
                  gap: "6px",
                }}
              >
                <div style={{ fontSize: "12px", color: "#64748b" }}>
                  Work Order Title:
                </div>
                <div
                  style={{
                    fontSize: "13px",
                    fontWeight: 600,
                    color: "#0f172a",
                  }}
                >
                  {unassignModalWo.title}
                </div>
                <div
                  style={{
                    fontSize: "12px",
                    color: "#b45309",
                    backgroundColor: "#fef3c7",
                    border: "1px solid #fde68a",
                    borderRadius: "4px",
                    padding: "6px 10px",
                    marginTop: "4px",
                  }}
                >
                  ⚠️ Work order status will revert to <strong>Draft</strong> and
                  return to the unassigned backlog.
                </div>
              </div>

              <div
                style={{
                  display: "flex",
                  justifyContent: "flex-end",
                  gap: "10px",
                }}
              >
                <button
                  type="button"
                  disabled={isUnassigning}
                  onClick={() => setUnassignModalWo(null)}
                  style={{
                    padding: "8px 16px",
                    backgroundColor: "#f1f5f9",
                    border: "1px solid #cbd5e1",
                    borderRadius: "var(--radius-md, 6px)",
                    fontWeight: 600,
                    fontSize: "13px",
                    color: "#334155",
                    cursor: isUnassigning ? "not-allowed" : "pointer",
                  }}
                >
                  Keep Assigned
                </button>
                <button
                  type="button"
                  disabled={isUnassigning}
                  onClick={() => handleUnassignTechnician(unassignModalWo)}
                  style={{
                    padding: "8px 18px",
                    backgroundColor: "#dc2626",
                    border: "1px solid #dc2626",
                    borderRadius: "var(--radius-md, 6px)",
                    fontWeight: 600,
                    fontSize: "13px",
                    color: "#ffffff",
                    cursor: isUnassigning ? "not-allowed" : "pointer",
                    opacity: isUnassigning ? 0.6 : 1,
                  }}
                >
                  {isUnassigning ? "Unassigning..." : "Confirm Unassignment"}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Review Block Details Dialog (Read-only, no Clear Block) */}
        {blockDetailsWo && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="block-details-title"
            style={{
              position: "fixed",
              inset: 0,
              backgroundColor: "rgba(15, 23, 42, 0.45)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              zIndex: 100,
              backdropFilter: "blur(2px)",
            }}
            onClick={() => setBlockDetailsWo(null)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              style={{
                backgroundColor: "#ffffff",
                borderRadius: "var(--radius-lg, 8px)",
                width: "100%",
                maxWidth: "480px",
                padding: "24px",
                boxShadow: "0 20px 25px -5px rgba(0, 0, 0, 0.1)",
                border: "1px solid #fecaca",
              }}
            >
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "flex-start",
                  marginBottom: "14px",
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
                    <span
                      style={{
                        fontSize: "11px",
                        fontWeight: 700,
                        backgroundColor: "#fee2e2",
                        color: "#991b1b",
                        padding: "2px 6px",
                        borderRadius: "4px",
                        border: "1px solid #fecaca",
                      }}
                    >
                      OPERATIONAL EXCEPTION
                    </span>
                    <span
                      style={{
                        fontSize: "12px",
                        fontFamily: "var(--font-mono, monospace)",
                        fontWeight: 700,
                        color: "#1d4ed8",
                      }}
                    >
                      {blockDetailsWo.reference}
                    </span>
                  </div>
                  <h3
                    id="block-details-title"
                    style={{
                      fontSize: "17px",
                      fontWeight: 700,
                      color: "#0f172a",
                    }}
                  >
                    Review Block Details
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setBlockDetailsWo(null)}
                  aria-label="Close dialog"
                  style={{
                    fontSize: "18px",
                    color: "#64748b",
                    cursor: "pointer",
                    border: "none",
                    background: "none",
                    padding: "2px 6px",
                  }}
                >
                  ✕
                </button>
              </div>

              <div
                style={{
                  backgroundColor: "#fff5f5",
                  border: "1px solid #fed7d7",
                  borderRadius: "var(--radius-md, 6px)",
                  padding: "14px",
                  marginBottom: "16px",
                }}
              >
                <div
                  style={{
                    fontSize: "12px",
                    color: "#742a2a",
                    fontWeight: 600,
                    marginBottom: "4px",
                    textTransform: "uppercase",
                    letterSpacing: "0.025em",
                  }}
                >
                  Category:{" "}
                  {blockDetailsWo.blockedState?.category || "General Block"}
                </div>
                <div
                  style={{
                    fontSize: "13px",
                    color: "#1a202c",
                    lineHeight: 1.5,
                  }}
                >
                  {blockDetailsWo.blockedState?.notes ||
                    "No detailed reason provided."}
                </div>
              </div>

              <div
                style={{
                  fontSize: "12px",
                  color: "#475569",
                  marginBottom: "20px",
                  lineHeight: 1.6,
                  display: "flex",
                  flexDirection: "column",
                  gap: "4px",
                }}
              >
                <div>
                  <strong>Work Order:</strong> {blockDetailsWo.reference} —{" "}
                  {blockDetailsWo.title}
                </div>
                <div>
                  <strong>Status:</strong>{" "}
                  <span style={{ fontWeight: 600 }}>
                    {blockDetailsWo.status}
                  </span>
                </div>
                <div>
                  <strong>Assigned Technician:</strong>{" "}
                  <span>
                    {technicians.find(
                      (t) => t.id === blockDetailsWo.assignedTechnicianId,
                    )?.name || "Unassigned"}
                  </span>
                </div>
                {blockDetailsWo.blockedState?.blockedAt && (
                  <div>
                    <strong>Reported At:</strong>{" "}
                    <span style={{ fontVariantNumeric: "tabular-nums" }}>
                      {new Date(
                        blockDetailsWo.blockedState.blockedAt,
                      ).toLocaleString("en-GB")}
                    </span>
                  </div>
                )}
              </div>

              <div style={{ display: "flex", justifyContent: "flex-end" }}>
                <button
                  type="button"
                  onClick={() => setBlockDetailsWo(null)}
                  style={{
                    padding: "8px 18px",
                    backgroundColor: "#f1f5f9",
                    border: "1px solid #cbd5e1",
                    borderRadius: "var(--radius-md, 6px)",
                    fontWeight: 600,
                    fontSize: "13px",
                    color: "#0f172a",
                    cursor: "pointer",
                  }}
                >
                  Dismiss
                </button>
              </div>
            </div>
          </div>
        )}

      </div>

      {/* Section 3: Work Order Inspector Drawer (rendered outside content wrapper as sibling) */}
      <WorkOrderInspector
        workOrder={selectedWo}
        onClose={() => setSelectedWo(null)}
        triggerRef={inspectorTriggerRef}
        technicians={technicians}
        customers={customers}
        sites={sites}
        assets={assets}
        activeRole={activeRole || "dispatcher"}
        orgTimezone={orgTimezone}
        checklistResponses={checklistResponses}
        checklistTemplate={checklistTemplate}
        photoEvidence={evidenceList}
        signatureRecord={signatureRecord}
        auditEvents={auditEvents}
        onUnassignTechnician={handleUnassignTechnician}
        onAssignTechnician={async (wo, techId) => {
          await client.assignWorkOrder(wo.id, { technicianId: techId });
          const tech = technicians.find((t) => t.id === techId);
          toast.success(`${wo.reference} assigned to ${tech?.name || "technician"}.`);
          await refreshData();
          setSelectedWo((prev) =>
            prev && prev.id === wo.id
              ? {
                  ...prev,
                  assignedTechnicianId: techId,
                  status: prev.status === "Draft" ? "Assigned" : prev.status,
                  updatedAt: new Date().toISOString(),
                }
              : prev,
          );
        }}
        onCloseWorkOrder={async (wo) => {
          await client.updateWorkOrderStatus(wo.id, { status: "Closed" });
          toast.success(`Work order ${wo.reference} closed`);
          await refreshData();
          setSelectedWo((prev) =>
            prev && prev.id === wo.id
              ? {
                  ...prev,
                  status: "Closed",
                  closedAt: new Date().toISOString(),
                  updatedAt: new Date().toISOString(),
                }
              : prev,
          );
        }}
        onCancelWorkOrder={async (wo, reason) => {
          await client.cancelWorkOrder(wo.id, { cancellationReason: reason });
          toast.success(`Work order ${wo.reference} cancelled.`);
          await refreshData();
          setSelectedWo((prev) =>
            prev && prev.id === wo.id
              ? {
                  ...prev,
                  status: "Cancelled",
                  assignedTechnicianId: null,
                  cancelledAt: new Date().toISOString(),
                  cancellationReason: reason,
                  updatedAt: new Date().toISOString(),
                }
              : prev,
          );
        }}
      />

      {/* Organization Activity Feed Drawer */}
      {showActivityDrawer && (
        <div
          role="dialog"
          aria-label="Organization Activity Feed"
          aria-modal="true"
          style={{
            position: "fixed",
            top: "56px",
            right: 0,
            bottom: 0,
            left: 0,
            zIndex: 99999,
            display: "flex",
            justifyContent: "flex-end",
          }}
        >
          {/* Backdrop */}
          <div
            onClick={() => setShowActivityDrawer(false)}
            style={{
              position: "fixed",
              top: "56px",
              right: 0,
              bottom: 0,
              left: 0,
              backgroundColor: "transparent",
              zIndex: 99999,
            }}
          />

          {/* Drawer Card */}
          <div
            style={{
              position: "relative",
              width: "100%",
              maxWidth: "480px",
              backgroundColor: "#ffffff",
              boxShadow: "-8px 0 24px rgba(0, 0, 0, 0.15)",
              display: "flex",
              flexDirection: "column",
              zIndex: 100000,
            }}
          >
            {/* Drawer Header */}
            <div
              style={{
                padding: "20px 24px",
                borderBottom: "1px solid #e2e8f0",
                display: "flex",
                alignItems: "center",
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
                    fontSize: "16px",
                    fontWeight: 700,
                    color: "#0f172a",
                  }}
                >
                  <span>Organization Activity Feed</span>
                </div>
                <div
                  style={{
                    fontSize: "12px",
                    color: "#64748b",
                    marginTop: "2px",
                  }}
                >
                  {activeMembership?.organizationName ?? activeOrgId ?? "Workspace"}{" "}
                  • Scoped Operational Events
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowActivityDrawer(false)}
                aria-label="Close activity feed"
                style={{
                  width: "32px",
                  height: "32px",
                  borderRadius: "6px",
                  border: "1px solid #cbd5e1",
                  backgroundColor: "#ffffff",
                  color: "#64748b",
                  fontSize: "16px",
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                ✕
              </button>
            </div>

            {/* Filter Tabs */}
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "8px",
                padding: "12px 24px",
                borderBottom: "1px solid #e2e8f0",
                backgroundColor: "#ffffff",
              }}
            >
              <button
                type="button"
                onClick={() => setActivityFilter("all")}
                style={{
                  padding: "5px 10px",
                  borderRadius: "4px",
                  fontSize: "12px",
                  fontWeight: activityFilter === "all" ? 700 : 500,
                  backgroundColor:
                    activityFilter === "all" ? "#eff6ff" : "transparent",
                  color: activityFilter === "all" ? "#1d4ed8" : "#64748b",
                  border: `1px solid ${activityFilter === "all" ? "#bfdbfe" : "transparent"}`,
                  cursor: "pointer",
                }}
              >
                All ({orgActivityEvents.length})
              </button>
              <button
                type="button"
                onClick={() => setActivityFilter("sign_in")}
                style={{
                  padding: "5px 10px",
                  borderRadius: "4px",
                  fontSize: "12px",
                  fontWeight: activityFilter === "sign_in" ? 700 : 500,
                  backgroundColor:
                    activityFilter === "sign_in" ? "#eff6ff" : "transparent",
                  color: activityFilter === "sign_in" ? "#1d4ed8" : "#64748b",
                  border: `1px solid ${activityFilter === "sign_in" ? "#bfdbfe" : "transparent"}`,
                  cursor: "pointer",
                }}
              >
                Sign-Ins (
                {
                  orgActivityEvents.filter((e) => e.action === "user_signed_in")
                    .length
                }
                )
              </button>
              <button
                type="button"
                onClick={() => setActivityFilter("work_order")}
                style={{
                  padding: "5px 10px",
                  borderRadius: "4px",
                  fontSize: "12px",
                  fontWeight: activityFilter === "work_order" ? 700 : 500,
                  backgroundColor:
                    activityFilter === "work_order" ? "#eff6ff" : "transparent",
                  color:
                    activityFilter === "work_order" ? "#1d4ed8" : "#64748b",
                  border: `1px solid ${activityFilter === "work_order" ? "#bfdbfe" : "transparent"}`,
                  cursor: "pointer",
                }}
              >
                Work Orders (
                {
                  orgActivityEvents.filter((e) => e.action !== "user_signed_in")
                    .length
                }
                )
              </button>
            </div>

            {/* Event List */}
            <div
              style={{
                flex: 1,
                overflowY: "auto",
                padding: "16px 24px",
                display: "flex",
                flexDirection: "column",
                gap: "12px",
              }}
            >
              {(() => {
                const filtered = orgActivityEvents.filter((ev) => {
                  if (activityFilter === "sign_in")
                    return ev.action === "user_signed_in";
                  if (activityFilter === "work_order")
                    return ev.action !== "user_signed_in";
                  return true;
                });

                if (filtered.length === 0) {
                  return (
                    <div
                      style={{
                        padding: "48px 16px",
                        textAlign: "center",
                        color: "#64748b",
                        border: "1px dashed #cbd5e1",
                        borderRadius: "8px",
                        backgroundColor: "#f8fafc",
                      }}
                    >
                      <div style={{ fontSize: "28px", marginBottom: "8px" }}>
                        📋
                      </div>
                      <div style={{ fontSize: "13px", fontWeight: 600 }}>
                        No events recorded
                      </div>
                      <div style={{ fontSize: "12px", marginTop: "4px" }}>
                        Operational events for this organization will appear
                        here in real time.
                      </div>
                    </div>
                  );
                }

                return filtered.map((ev, i) => {
                  const isSignIn = ev.action === "user_signed_in";
                  return (
                    <div
                      key={ev.id || i}
                      style={{
                        border: "1px solid #e2e8f0",
                        borderRadius: "6px",
                        padding: "12px 14px",
                        backgroundColor: isSignIn ? "#f8fafc" : "#ffffff",
                        display: "flex",
                        flexDirection: "column",
                        gap: "6px",
                      }}
                    >
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "space-between",
                          gap: "8px",
                        }}
                      >
                        <span
                          style={{
                            fontSize: "11px",
                            fontWeight: 700,
                            textTransform: "uppercase",
                            letterSpacing: "0.04em",
                            padding: "2px 6px",
                            borderRadius: "3px",
                            backgroundColor: isSignIn ? "#eff6ff" : "#f1f5f9",
                            color: isSignIn ? "#1d4ed8" : "#475569",
                            border: `1px solid ${isSignIn ? "#bfdbfe" : "#e2e8f0"}`,
                          }}
                        >
                          {isSignIn
                            ? "Mobile Sign-In"
                            : ev.action.replace(/_/g, " ")}
                        </span>
                        <span
                          style={{
                            fontSize: "11px",
                            color: "#94a3b8",
                            fontVariantNumeric: "tabular-nums",
                          }}
                        >
                          {new Date(ev.timestamp).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}{" "}
                          •{" "}
                          {new Date(ev.timestamp).toLocaleDateString([], {
                            month: "short",
                            day: "numeric",
                          })}
                        </span>
                      </div>
                      <div
                        style={{
                          fontSize: "13px",
                          color: "#0f172a",
                          fontWeight: 500,
                          lineHeight: 1.4,
                        }}
                      >
                        {ev.summary}
                      </div>
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "6px",
                          fontSize: "11px",
                          color: "#64748b",
                        }}
                      >
                        <span>Actor:</span>
                        <strong style={{ color: "#334155" }}>
                          {ev.actor.name}
                        </strong>
                        <span
                          style={{
                            textTransform: "capitalize",
                            padding: "1px 5px",
                            backgroundColor: "#f1f5f9",
                            borderRadius: "3px",
                            fontSize: "10px",
                          }}
                        >
                          {ev.actor.role}
                        </span>
                      </div>
                    </div>
                  );
                });
              })()}
            </div>

            {/* Footer */}
            <div
              style={{
                padding: "12px 24px",
                borderTop: "1px solid #e2e8f0",
                backgroundColor: "#f8fafc",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <span style={{ fontSize: "11px", color: "#64748b" }}>
                Tenant isolated to {activeOrgId}
              </span>
              <button
                type="button"
                onClick={async () => {
                  const events = await client
                    .getOrganizationActivity(activeOrgId)
                    .catch(() => []);
                  setOrgActivityEvents(events);
                }}
                style={{
                  padding: "6px 12px",
                  backgroundColor: "#ffffff",
                  border: "1px solid #cbd5e1",
                  borderRadius: "4px",
                  fontSize: "12px",
                  fontWeight: 600,
                  color: "#1d4ed8",
                  cursor: "pointer",
                }}
              >
                Refresh
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Team & Members Modal */}
      {showTeamModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Organization Team & Members"
          onClick={() => !addingMember && setShowTeamModal(false)}
          style={{
            position: "fixed",
            inset: 0,
            backgroundColor: "transparent",
            zIndex: 99999,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "16px",
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: "100%",
              maxWidth: "520px",
              maxHeight: "85vh",
              backgroundColor: "#ffffff",
              borderRadius: "var(--radius-lg, 10px)",
              border: "1px solid #e2e8f0",
              boxShadow: "0 20px 40px -10px rgba(15, 23, 42, 0.25)",
              display: "flex",
              flexDirection: "column",
              overflow: "visible",
            }}
          >
            <div
              style={{
                padding: "16px 20px",
                borderBottom: "1px solid #e2e8f0",
                borderTopLeftRadius: "var(--radius-lg, 10px)",
                borderTopRightRadius: "var(--radius-lg, 10px)",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
              }}
            >
              <div>
                <h2
                  style={{
                    margin: 0,
                    fontSize: "16px",
                    fontWeight: 700,
                    color: "#0f172a",
                  }}
                >
                  Team & Members
                </h2>
                <p
                  style={{
                    margin: "2px 0 0 0",
                    fontSize: "12px",
                    color: "#64748b",
                  }}
                >
                  Link registered mobile technicians or dispatchers to this
                  organization by email.
                </p>
              </div>
              <button
                type="button"
                aria-label="Close Team modal"
                onClick={() => setShowTeamModal(false)}
                style={{
                  width: "30px",
                  height: "30px",
                  borderRadius: "6px",
                  border: "1px solid #e2e8f0",
                  backgroundColor: "#ffffff",
                  color: "#475569",
                  cursor: "pointer",
                  fontSize: "14px",
                  fontWeight: 600,
                }}
              >
                ✕
              </button>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const trimmed = memberEmail.trim();
                if (!trimmed) {
                  setTeamError("Enter the user's registered email address.");
                  return;
                }
                setTeamError(null);
                setAddingMember(true);
                try {
                  await backendClient.addMember(trimmed, memberRole);
                  setMemberEmail("");
                  const res = await backendClient.listMembers();
                  setTeamMembers(res.members);
                  await refreshData();
                  toast.success(
                    `Added ${trimmed} as ${memberRole.toLowerCase()}.`,
                  );
                } catch (err) {
                  setTeamError(
                    err instanceof Error
                      ? err.message
                      : "Failed to add member. Ensure the user has registered first.",
                  );
                } finally {
                  setAddingMember(false);
                }
              }}
              style={{
                padding: "16px 20px",
                borderBottom: "1px solid #e2e8f0",
                backgroundColor: "#f8fafc",
                display: "flex",
                flexDirection: "column",
                gap: "10px",
              }}
            >
              {teamError && (
                <div
                  role="alert"
                  style={{
                    padding: "8px 10px",
                    borderRadius: "6px",
                    backgroundColor: "#fef2f2",
                    border: "1px solid #fecaca",
                    color: "#b91c1c",
                    fontSize: "12.5px",
                  }}
                >
                  {teamError}
                </div>
              )}

              <div
                style={{
                  display: "flex",
                  gap: "8px",
                  flexWrap: "wrap",
                  alignItems: "center",
                }}
              >
                <input
                  type="email"
                  required
                  placeholder="technician@company.com"
                  value={memberEmail}
                  onChange={(e) => setMemberEmail(e.target.value)}
                  disabled={addingMember}
                  style={{
                    flex: "1 1 200px",
                    height: "36px",
                    padding: "0 12px",
                    borderRadius: "6px",
                    border: "1px solid #cbd5e1",
                    backgroundColor: "#ffffff",
                    fontSize: "13px",
                    color: "#0f172a",
                  }}
                />
                <AppDropdown
                  ariaLabel="Member role"
                  value={memberRole}
                  disabled={addingMember}
                  minWidth={145}
                  onChange={(val) =>
                    setMemberRole(
                      val as "TECHNICIAN" | "DISPATCHER" | "MANAGER" | "OWNER",
                    )
                  }
                  options={[
                    { value: "TECHNICIAN", label: "TECHNICIAN" },
                    { value: "DISPATCHER", label: "DISPATCHER" },
                    { value: "MANAGER", label: "MANAGER" },
                    { value: "OWNER", label: "OWNER" },
                  ]}
                />
                <button
                  type="submit"
                  disabled={addingMember}
                  style={{
                    height: "36px",
                    padding: "0 14px",
                    borderRadius: "6px",
                    border: "none",
                    backgroundColor: "#1d4ed8",
                    color: "#ffffff",
                    fontSize: "13px",
                    fontWeight: 600,
                    cursor: addingMember ? "not-allowed" : "pointer",
                    opacity: addingMember ? 0.7 : 1,
                  }}
                >
                  {addingMember ? "Adding..." : "Add Member"}
                </button>
              </div>
            </form>

            <div
              className="scrollbar-none"
              style={{
                padding: "12px 20px 20px",
                overflowY: "auto",
                display: "flex",
                flexDirection: "column",
                gap: "8px",
              }}
            >
              {loadingTeam ? (
                <div style={{ fontSize: "13px", color: "#64748b" }}>
                  Loading organization members...
                </div>
              ) : teamMembers.length === 0 ? (
                <div style={{ fontSize: "13px", color: "#64748b" }}>
                  No members loaded yet.
                </div>
              ) : (
                teamMembers.map((member) => (
                  <div
                    key={member.id}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      padding: "10px 12px",
                      borderRadius: "6px",
                      border: "1px solid #e2e8f0",
                      backgroundColor: "#ffffff",
                    }}
                  >
                    <div>
                      <div
                        style={{
                          fontSize: "13px",
                          fontWeight: 600,
                          color: "#0f172a",
                        }}
                      >
                        {member.user.firstName} {member.user.lastName}
                      </div>
                      <div style={{ fontSize: "12px", color: "#64748b" }}>
                        {member.user.email}
                      </div>
                    </div>
                    <span
                      style={{
                        fontSize: "11px",
                        fontWeight: 700,
                        padding: "3px 8px",
                        borderRadius: "9999px",
                        backgroundColor:
                          member.role === "TECHNICIAN" ? "#eff6ff" : "#f1f5f9",
                        color:
                          member.role === "TECHNICIAN" ? "#1d4ed8" : "#334155",
                        border:
                          member.role === "TECHNICIAN"
                            ? "1px solid #bfdbfe"
                            : "1px solid #cbd5e1",
                      }}
                    >
                      {member.role}
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

export default function DispatchDashboard() {
  return (
    <React.Suspense
      fallback={
        <div
          className="animate-pulse-slow"
          style={{
            padding: "24px",
            color: "#64748b",
            fontSize: "14px",
            display: "flex",
            alignItems: "center",
            gap: "8px",
          }}
        >
          <span style={{ width: "8px", height: "8px", borderRadius: "50%", backgroundColor: "#94a3b8" }} />
          Loading workspace…
        </div>
      }
    >
      <DispatchDashboardContent />
    </React.Suspense>
  );
}
