import type {
  User,
  Session,
  Technician,
  Customer,
  Site,
  Asset,
  WorkOrder,
  ChecklistTemplate,
  ChecklistResponse,
  PhotoEvidence,
  CustomerSignatureRecord,
  AuditEvent,
  CreateWorkOrderDto,
  AssignWorkOrderDto,
  UpdateWorkOrderStatusDto,
  ReportBlockedDto,
  SubmitSignatureDto,
  CancelWorkOrderDto,
} from "../index";
import { canTransition } from "../domain/workOrders";

export interface StoredMockFile {
  id: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  dataBase64: string;
  organizationId?: string;
  workOrderId?: string;
  createdAt: string;
}

export class MockDataStore {
  public session!: Session;
  public users!: User[];
  public technicians!: Technician[];
  public customers!: Customer[];
  public sites!: Site[];
  public assets!: Asset[];
  public checklistTemplates!: ChecklistTemplate[];
  public workOrders!: WorkOrder[];
  public checklistResponses!: Map<string, Record<string, ChecklistResponse>>; // workOrderId -> responses
  public notes!: Map<string, string>; // workOrderId -> notes
  public evidence!: Map<string, PhotoEvidence[]>; // workOrderId -> evidence[]
  public signatures!: Map<string, CustomerSignatureRecord>; // workOrderId -> signature
  public auditEvents!: AuditEvent[];
  public files!: Map<string, StoredMockFile>; // fileId -> stored file data

  constructor() {
    this.reset();
  }

  public reset(): void {
    const fixedClock = "2026-10-11T08:00:00+01:00";
    const orgDelta = "org-delta";
    const orgCoast = "org-coast";

    this.users = [
      {
        id: "user-amina",
        name: "Amina Bello",
        email: "amina@fieldops.example",
        phone: "+234 801 555 0192",
      },
      {
        id: "user-chidi",
        name: "Chidi Okafor",
        email: "chidi@fieldops.example",
        phone: "+234 802 555 0144",
      },
      {
        id: "user-dispatcher",
        name: "Marcus Dispatcher",
        email: "dispatcher@fieldops.example",
      },
    ];

    this.session = {
      user: {
        id: "user-chidi",
        name: "Chidi Okafor",
        email: "chidi@fieldops.example",
        phone: "+234 802 555 0144",
      },
      activeOrganizationId: orgDelta,
      memberships: [
        {
          organizationId: orgDelta,
          organizationName: "Delta Plant Services",
          timezone: "Africa/Lagos",
          role: "dispatcher",
        },
        {
          organizationId: orgCoast,
          organizationName: "Coast Facilities",
          timezone: "Africa/Lagos",
          role: "manager",
        },
      ],
    };

    this.technicians = [
      {
        id: "tech-amina",
        organizationId: orgDelta,
        name: "Amina Bello",
        role: "technician",
        email: "amina@fieldops.example",
        trade: "HVAC/R & Industrial Pumps",
        isActive: true,
        createdAt: "2026-10-01T08:00:00+01:00",
        updatedAt: fixedClock,
      },
      {
        id: "tech-chidi",
        organizationId: orgDelta,
        name: "Chidi Okafor",
        role: "technician",
        email: "chidi@fieldops.example",
        trade: "Electrical Systems",
        isActive: true,
        createdAt: "2026-10-01T08:00:00+01:00",
        updatedAt: fixedClock,
      },
      {
        id: "tech-amina-coast",
        organizationId: orgCoast,
        name: "Amina Bello",
        role: "technician",
        email: "amina@fieldops.example",
        trade: "General Mechanical",
        isActive: true,
        createdAt: "2026-10-01T08:00:00+01:00",
        updatedAt: fixedClock,
      },
    ];

    this.customers = [
      {
        id: "customer-meridian",
        organizationId: orgDelta,
        name: "Meridian Cold Storage",
        accountReference: "CUST-MER-01",
        primaryContactName: "Fola Adeyemi",
        primaryContactEmail: "operations@meridian.example",
        primaryContactPhone: "+234 1 555 4920",
        createdAt: "2026-10-01T08:00:00+01:00",
        updatedAt: fixedClock,
      },
      {
        id: "customer-harbour",
        organizationId: orgDelta,
        name: "Harbour Packaging",
        accountReference: "CUST-HAR-02",
        primaryContactName: "Tunde Bakare",
        primaryContactEmail: "plant@harbour.example",
        primaryContactPhone: "+234 1 555 3301",
        createdAt: "2026-10-01T08:00:00+01:00",
        updatedAt: fixedClock,
      },
    ];

    this.sites = [
      {
        id: "site-north",
        organizationId: orgDelta,
        customerId: "customer-meridian",
        name: "North Depot Cold Store",
        address: "Plot 14 Industrial Avenue, Ikeja, Lagos",
        latitude: 6.6018,
        longitude: 3.3515,
        accessCode: "GATE-4091",
        operationalNotes:
          "Report to security gate 2. Hi-vis vest and steel-toe boots mandatory.",
        createdAt: "2026-10-01T08:00:00+01:00",
        updatedAt: fixedClock,
      },
      {
        id: "site-east",
        organizationId: orgDelta,
        customerId: "customer-harbour",
        name: "East Wharf Packaging Facility",
        address: "Dock 6 Maritime Way, Apapa, Lagos",
        latitude: 6.4474,
        longitude: 3.3642,
        accessCode: "DOCK-11",
        operationalNotes:
          "Dock master clearance required before entering machinery room.",
        createdAt: "2026-10-01T08:00:00+01:00",
        updatedAt: fixedClock,
      },
    ];

    this.assets = [
      {
        id: "asset-pump",
        organizationId: orgDelta,
        siteId: "site-north",
        name: "Secondary Glycol Circulation Pump",
        referenceTag: "PUMP-P-07",
        manufacturer: "Grundfos",
        modelNumber: "TPED 65-260",
        serialNumber: "GF-2024-9912",
        installedDate: "2024-03-15",
        createdAt: "2026-10-01T08:00:00+01:00",
        updatedAt: fixedClock,
      },
      {
        id: "asset-panel",
        organizationId: orgDelta,
        siteId: "site-north",
        name: "Refrigeration Main Control Panel",
        referenceTag: "PANEL-CP-02",
        manufacturer: "Schneider Electric",
        modelNumber: "PrismaSeT P",
        serialNumber: "SE-88210-CP",
        installedDate: "2023-11-20",
        createdAt: "2026-10-01T08:00:00+01:00",
        updatedAt: fixedClock,
      },
      {
        id: "asset-compressor",
        organizationId: orgDelta,
        siteId: "site-east",
        name: "Primary Screw Compressor Unit",
        referenceTag: "COMP-AC-02",
        manufacturer: "Bitzer",
        modelNumber: "CSH8573-140",
        serialNumber: "BZ-77402-AC",
        installedDate: "2022-08-10",
        createdAt: "2026-10-01T08:00:00+01:00",
        updatedAt: fixedClock,
      },
    ];

    this.checklistTemplates = [
      {
        id: "check-pump-v1",
        organizationId: orgDelta,
        version: 1,
        title: "Circulation Pump Operational Inspection",
        assetCategory: "Industrial Pumps",
        items: [
          {
            id: "item-leakage",
            label: "Inspect mechanical shaft seal for active leakage",
            instructions: "Verify no fluid pooling beneath seal housing.",
            required: true,
            type: "yesNo",
          },
          {
            id: "item-pressure",
            label: "Discharge pressure reading",
            instructions:
              "Read calibrated analogue gauge on discharge manifold.",
            required: true,
            type: "numeric",
            unit: "PSI",
            min: 20,
            max: 200,
          },
          {
            id: "item-notes",
            label: "General vibration or noise observations",
            instructions: "Note any bearing noise or abnormal cavitation.",
            required: false,
            type: "text",
            maxLength: 500,
          },
        ],
        createdAt: "2026-10-01T08:00:00+01:00",
        updatedAt: fixedClock,
      },
      {
        id: "check-panel-v1",
        organizationId: orgDelta,
        version: 1,
        title: "Electrical Control Panel Condition Audit",
        assetCategory: "Electrical Panels",
        items: [
          {
            id: "item-enclosure",
            label: "Enclosure doors seal tightly with gaskets intact",
            required: true,
            type: "yesNo",
          },
          {
            id: "item-voltage",
            label: "Three-phase supply voltage (L1-L2)",
            required: true,
            type: "numeric",
            unit: "V",
            min: 380,
            max: 440,
          },
        ],
        createdAt: "2026-10-01T08:00:00+01:00",
        updatedAt: fixedClock,
      },
      {
        id: "tpl-gen-maint",
        organizationId: orgDelta,
        version: 1,
        title: "Emergency Generator Maintenance",
        assetCategory: "Emergency Power",
        items: [
          {
            id: "chk-1",
            label: "Coolant loop flushed and valve seals inspected",
            required: true,
            type: "yesNo",
          },
          {
            id: "chk-2",
            label: "Discharge pressure reading",
            required: true,
            type: "numeric",
            unit: "PSI",
            min: 20,
            max: 100,
          },
        ],
        createdAt: "2026-10-01T08:00:00+01:00",
        updatedAt: fixedClock,
      },
    ];

    this.workOrders = [
      {
        id: "wo-1048",
        organizationId: orgDelta,
        reference: "WO-1048",
        title: "Inspect circulation pump leakage",
        instructions:
          "Inspect pump P-07 and record observed condition and discharge pressure.",
        priority: "high",
        status: "On site",
        customerId: "customer-meridian",
        siteId: "site-north",
        assetId: "asset-pump",
        assignedTechnicianId: "tech-amina",
        checklistTemplateId: "check-pump-v1",
        checklistVersion: 1,
        dueAt: "2026-10-11T10:30:00+01:00",
        scheduledStartAt: "2026-10-11T09:00:00+01:00",
        scheduledEndAt: "2026-10-11T11:00:00+01:00",
        completedAt: null,
        closedAt: null,
        blockedState: {
          isBlocked: true,
          blockedAt: "2026-10-11T09:15:00+01:00",
          category: "Access",
          notes:
            "Facility security gate locked; awaiting supervisor badge verification.",
        },
        createdAt: "2026-10-09T09:00:00+01:00",
        updatedAt: fixedClock,
      },
      {
        id: "wo-1049",
        organizationId: orgDelta,
        reference: "WO-1049",
        title: "Inspect refrigeration control panel",
        instructions: "Inspect enclosure CP-02 and record three-phase voltage.",
        priority: "medium",
        status: "Accepted",
        customerId: "customer-meridian",
        siteId: "site-north",
        assetId: "asset-panel",
        assignedTechnicianId: "tech-amina",
        checklistTemplateId: "check-panel-v1",
        checklistVersion: 1,
        dueAt: "2026-10-11T14:00:00+01:00",
        scheduledStartAt: "2026-10-11T13:30:00+01:00",
        scheduledEndAt: "2026-10-11T15:00:00+01:00",
        completedAt: null,
        closedAt: null,
        blockedState: {
          isBlocked: true,
          blockedAt: "2026-10-11T09:15:00+01:00",
          category: "Access",
          notes:
            "Facility security gate locked; awaiting supervisor badge verification.",
        },
        createdAt: "2026-10-09T09:00:00+01:00",
        updatedAt: fixedClock,
      },
      {
        id: "wo-1050",
        organizationId: orgDelta,
        reference: "WO-1050",
        title: "Primary compressor unit service",
        instructions:
          "Check oil level and record operating hours on compressor AC-02.",
        priority: "urgent",
        status: "Assigned",
        customerId: "customer-harbour",
        siteId: "site-east",
        assetId: "asset-compressor",
        assignedTechnicianId: "tech-chidi",
        checklistTemplateId: null,
        dueAt: "2026-10-11T12:00:00+01:00",
        scheduledStartAt: "2026-10-11T11:00:00+01:00",
        scheduledEndAt: "2026-10-11T13:00:00+01:00",
        completedAt: null,
        closedAt: null,
        createdAt: "2026-10-10T08:00:00+01:00",
        updatedAt: fixedClock,
      },
      {
        id: "wo-1051",
        organizationId: orgDelta,
        reference: "WO-1051",
        title: "Follow-up pump condition inspection",
        instructions:
          "Record secondary pump vibration readings after bearing flush.",
        priority: "low",
        status: "Assigned",
        customerId: "customer-meridian",
        siteId: "site-north",
        assetId: "asset-pump",
        assignedTechnicianId: "tech-amina",
        checklistTemplateId: "check-pump-v1",
        checklistVersion: 1,
        dueAt: "2026-10-12T11:00:00+01:00",
        scheduledStartAt: "2026-10-12T10:00:00+01:00",
        scheduledEndAt: "2026-10-12T12:00:00+01:00",
        completedAt: null,
        closedAt: null,
        createdAt: "2026-10-10T14:00:00+01:00",
        updatedAt: fixedClock,
      },
      {
        id: "wo-1052",
        organizationId: orgDelta,
        reference: "WO-1052",
        title: "Unassigned spare pump overhaul",
        instructions: "Overhaul standby glycol pump in storage shed.",
        priority: "medium",
        status: "Draft",
        customerId: "customer-meridian",
        siteId: "site-north",
        assetId: "asset-pump",
        assignedTechnicianId: null, // Unassigned draft work order
        checklistTemplateId: null,
        dueAt: null,
        scheduledStartAt: null,
        scheduledEndAt: null,
        completedAt: null,
        closedAt: null,
        createdAt: "2026-10-11T07:30:00+01:00",
        updatedAt: fixedClock,
      },
      {
        id: "wo-1053",
        organizationId: orgDelta,
        reference: "WO-1053",
        title: "Emergency chiller condenser descaling",
        instructions:
          "Descale tube bundle on shell-and-tube condenser and record delta P.",
        priority: "high",
        status: "Customer confirmed",
        customerId: "customer-meridian",
        siteId: "site-north",
        assetId: "asset-pump",
        assignedTechnicianId: "tech-amina",
        checklistTemplateId: "check-pump-v1",
        checklistVersion: 1,
        dueAt: "2026-10-11T16:00:00+01:00",
        scheduledStartAt: "2026-10-11T13:00:00+01:00",
        scheduledEndAt: "2026-10-11T15:30:00+01:00",
        completedAt: "2026-10-11T15:20:00+01:00",
        closedAt: null,
        createdAt: "2026-10-10T09:00:00+01:00",
        updatedAt: fixedClock,
      },
    ];

    this.checklistResponses = new Map();
    this.notes = new Map();
    this.evidence = new Map();
    this.files = new Map();

    // Seed a sample verified PDF inspection document for WO-1051
    const samplePdfContent = `%PDF-1.4
1 0 obj
<< /Type /Catalog /Pages 2 0 R >>
endobj
2 0 obj
<< /Type /Pages /Kids [3 0 R] /Count 1 >>
endobj
3 0 obj
<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>
endobj
4 0 obj
<< /Length 175 >>
stream
BT
/F1 18 Tf
50 720 Td
(FieldOps Official Inspection Record) Tj
0 -30 Td
/F1 12 Tf
(Work Order Reference: WO-1051) Tj
0 -20 Td
(Asset: Air Compressor Alpha #AC-01) Tj
0 -20 Td
(Site: Victoria Island Facility, Lagos) Tj
0 -20 Td
(Status: Verified Safety Inspection) Tj
ET
endstream
endobj
5 0 obj
<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>
endobj
xref
0 6
0000000000 65535 f 
0000000009 00000 n 
0000000058 00000 n 
0000000115 00000 n 
0000000224 00000 n 
0000000450 00000 n 
trailer
<< /Size 6 /Root 1 0 R >>
startxref
519
%%EOF`;
    const samplePdfBase64 = Buffer.from(samplePdfContent).toString("base64");
    const samplePdfFileId = "file-wo1051-inspection-cert";
    this.files.set(samplePdfFileId, {
      id: samplePdfFileId,
      fileName: "WO-1051-Safety-Certificate.pdf",
      mimeType: "application/pdf",
      sizeBytes: Buffer.byteLength(samplePdfContent),
      dataBase64: samplePdfBase64,
      organizationId: orgDelta,
      workOrderId: "wo-1051",
      createdAt: fixedClock,
    });
    this.signatures = new Map();
    this.auditEvents = [];

    // Seed realistic sample execution data for wo-1048 & wo-1053
    this.checklistResponses.set("wo-1048", {
      "chk-1": { itemId: "chk-1", type: "yesNo", value: true },
      "chk-2": { itemId: "chk-2", type: "numeric", value: 65 },
    });

    this.evidence.set("wo-1048", [
      {
        id: "ev-1048-1",
        organizationId: orgDelta,
        workOrderId: "wo-1048",
        context: "Before",
        fileUri:
          "https://images.unsplash.com/photo-1581092160607-ee22621dd758?auto=format&fit=crop&w=600&q=80",
        caption: "Pump casing seal showing weeping before maintenance",
        capturedAt: "2026-10-11T09:25:00+01:00",
        createdAt: fixedClock,
        updatedAt: fixedClock,
      },
      {
        id: "ev-1048-2",
        organizationId: orgDelta,
        workOrderId: "wo-1048",
        context: "After",
        fileUri:
          "https://images.unsplash.com/photo-1581092335397-9583fe92d232?auto=format&fit=crop&w=600&q=80",
        caption: "Gland pack replaced and torqued to specification",
        capturedAt: "2026-10-11T10:15:00+01:00",
        createdAt: fixedClock,
        updatedAt: fixedClock,
      },
    ]);

    this.evidence.set("wo-1051", [
      {
        id: "ev-1051-doc-1",
        organizationId: orgDelta,
        workOrderId: "wo-1051",
        context: "Before",
        fileUri: `/api/v1/files/${samplePdfFileId}`,
        caption: "Safety Certificate & Equipment Manual",
        capturedAt: fixedClock,
        createdAt: fixedClock,
        updatedAt: fixedClock,
        type: "document",
        mimeType: "application/pdf",
        fileName: "WO-1051-Safety-Certificate.pdf",
        fileSizeBytes: Buffer.byteLength(samplePdfContent),
      },
    ]);

    this.signatures.set("wo-1053", {
      id: "sig-1053",
      organizationId: orgDelta,
      workOrderId: "wo-1053",
      signerName: "Babatunde Adeleke",
      signerRoleOrTitle: "Plant Facilities Supervisor",
      signatureVectorSvg:
        '<svg viewBox="0 0 400 160"><path d="M 20 80 Q 50 10 90 80 T 170 80 Q 210 30 250 90 T 330 70" /><path d="M 40 100 L 320 100" /></svg>',
      capturedAt: "2026-10-11T15:30:00+01:00",
      createdAt: "2026-10-11T15:30:00+01:00",
      updatedAt: "2026-10-11T15:30:00+01:00",
    });

    // Seed initial audit events
    for (const wo of this.workOrders) {
      this.auditEvents.push({
        id: `audit-${wo.id}-created`,
        organizationId: wo.organizationId,
        workOrderId: wo.id,
        action: "work_order_created",
        actor: {
          id: "user-dispatcher",
          name: "Marcus Dispatcher",
          role: "dispatcher",
        },
        timestamp: wo.createdAt,
        summary: `Work order ${wo.reference} created in status ${wo.status}.`,
        createdAt: wo.createdAt,
        updatedAt: wo.createdAt,
      });

      if (wo.assignedTechnicianId) {
        this.auditEvents.push({
          id: `audit-${wo.id}-assigned`,
          organizationId: wo.organizationId,
          workOrderId: wo.id,
          action: "work_order_assigned",
          actor: {
            id: "user-dispatcher",
            name: "Marcus Dispatcher",
            role: "dispatcher",
          },
          timestamp: wo.createdAt,
          summary: `Assigned to technician ${wo.assignedTechnicianId}.`,
          createdAt: wo.createdAt,
          updatedAt: wo.createdAt,
        });
      }
    }
  }

  // --- Work Order Queries & Mutations ---

  public listWorkOrders(filter?: {
    organizationId?: string;
    assignedTechnicianId?: string | null;
    status?: string;
    excludeDrafts?: boolean;
  }): WorkOrder[] {
    return this.workOrders.filter((wo) => {
      if (filter?.organizationId && wo.organizationId !== filter.organizationId)
        return false;
      if (filter?.excludeDrafts && wo.status === "Draft") return false;
      if (filter?.assignedTechnicianId !== undefined) {
        if (wo.assignedTechnicianId !== filter.assignedTechnicianId)
          return false;
      }
      if (filter?.status && wo.status !== filter.status) return false;
      return true;
    });
  }

  public getWorkOrder(id: string): WorkOrder | null {
    return this.workOrders.find((w) => w.id === id) ?? null;
  }

  public resolveTechnicianId(actorId: string, orgId?: string): string | null {
    // 1. Direct match on technician ID
    const directTech = this.technicians.find(
      (t) => t.id === actorId && (!orgId || t.organizationId === orgId),
    );
    if (directTech) return directTech.id;

    // 2. Lookup in session memberships
    const userMembership = this.session.memberships.find(
      (m) =>
        (!orgId || m.organizationId === orgId) &&
        (m.technicianId === actorId || this.session.user.id === actorId),
    );
    if (userMembership?.technicianId) return userMembership.technicianId;

    // 3. Match user email with technician email
    const user = this.users.find((u) => u.id === actorId);
    if (user) {
      const techByEmail = this.technicians.find(
        (t) =>
          Boolean(t.email) &&
          t.email!.toLowerCase() === user.email.toLowerCase() &&
          (!orgId || t.organizationId === orgId),
      );
      if (techByEmail) return techByEmail.id;
    }

    // 4. Fallback if actorId matches technician id format
    if (actorId.startsWith("tech-")) return actorId;

    return null;
  }

  public updateChecklistTemplate(
    templateId: string,
    updates: Partial<ChecklistTemplate>,
  ): ChecklistTemplate {
    const tpl = this.checklistTemplates.find((t) => t.id === templateId);
    if (!tpl) throw new Error(`Checklist template ${templateId} not found`);

    if (updates.version !== undefined) tpl.version = updates.version;
    if (updates.title !== undefined) tpl.title = updates.title;
    if (updates.items !== undefined) tpl.items = updates.items;
    tpl.updatedAt = new Date().toISOString();

    return tpl;
  }

  public createWorkOrder(
    dto: CreateWorkOrderDto,
    orgId: string,
    actor: { id: string; name: string; role: any },
  ): WorkOrder {
    const nextNum = 1048 + this.workOrders.length;
    const ref = dto.reference ?? `WO-${nextNum}`;
    const id = `wo-${nextNum}`;
    const now = new Date().toISOString();

    const isDispatched = Boolean(dto.assignedTechnicianId);
    const initialStatus = isDispatched ? "Assigned" : "Draft";

    // Checklist template version is locked at dispatch, not draft creation
    let lockedVersion: number | undefined;
    if (isDispatched && dto.checklistTemplateId) {
      const tpl = this.checklistTemplates.find(
        (t) => t.id === dto.checklistTemplateId,
      );
      if (!tpl) {
        throw new Error(
          `Referenced checklist template '${dto.checklistTemplateId}' not found. Cannot lock version at dispatch.`,
        );
      }
      lockedVersion = tpl.version;
    }

    const wo: WorkOrder = {
      id,
      organizationId: orgId,
      reference: ref,
      title: dto.title,
      instructions: dto.instructions,
      priority: dto.priority,
      status: initialStatus,
      customerId: dto.customerId,
      siteId: dto.siteId,
      assetId: dto.assetId || null,
      assignedTechnicianId: dto.assignedTechnicianId ?? null,
      checklistTemplateId: dto.checklistTemplateId ?? null,
      dueAt: dto.dueAt ?? null,
      scheduledStartAt: dto.scheduledStartAt ?? null,
      scheduledEndAt: dto.scheduledEndAt ?? null,
      completedAt: null,
      closedAt: null,
      createdAt: now,
      updatedAt: now,
      ...(lockedVersion !== undefined
        ? { checklistVersion: lockedVersion }
        : {}),
    };

    this.workOrders.push(wo);

    this.logAudit(
      wo.id,
      orgId,
      "work_order_created",
      actor,
      `Created work order ${wo.reference}`,
    );
    if (wo.assignedTechnicianId) {
      this.logAudit(
        wo.id,
        orgId,
        "work_order_assigned",
        actor,
        `Assigned to technician ${wo.assignedTechnicianId}`,
      );
    }

    return wo;
  }

  public assignWorkOrder(
    id: string,
    dto: AssignWorkOrderDto,
    actor: { id: string; name: string; role: any },
  ): WorkOrder {
    const wo = this.getWorkOrder(id);
    if (!wo) throw new Error(`Work order ${id} not found`);

    const isOfficeRole =
      actor.role === "dispatcher" ||
      actor.role === "manager" ||
      actor.role === "owner";

    if (actor.role === "technician") {
      throw new Error(
        "Forbidden: Technicians are not permitted to assign or reassign work orders",
      );
    }
    if (!isOfficeRole) {
      throw new Error(
        "Forbidden: Insufficient permissions to assign or reassign work orders",
      );
    }

    // Atomic validation: If assigning to a technician and a checklist template is specified,
    // verify the referenced template exists before mutating work order state.
    let versionToLock: number | undefined;
    if (
      dto.technicianId &&
      wo.checklistTemplateId &&
      wo.checklistVersion === undefined
    ) {
      const tpl = this.checklistTemplates.find(
        (t) => t.id === wo.checklistTemplateId,
      );
      if (!tpl) {
        throw new Error(
          `Referenced checklist template '${wo.checklistTemplateId}' not found. Cannot lock version at dispatch.`,
        );
      }
      versionToLock = tpl.version;
    }

    const now = new Date().toISOString();
    const prevTech = wo.assignedTechnicianId;
    wo.assignedTechnicianId = dto.technicianId;
    wo.updatedAt = now;

    if (!dto.technicianId) {
      wo.status = "Draft";
      this.logAudit(
        wo.id,
        wo.organizationId,
        "work_order_assigned",
        actor,
        `Unassigned work order (reverted to Draft)`,
      );
    } else {
      if (wo.status === "Draft") {
        wo.status = "Assigned";
      }

      if (versionToLock !== undefined) {
        wo.checklistVersion = versionToLock;
      }

      this.logAudit(
        wo.id,
        wo.organizationId,
        "work_order_assigned",
        actor,
        `Assigned to technician ${dto.technicianId} (previous: ${prevTech ?? "none"})`,
      );
    }

    return wo;
  }

  public updateStatus(
    id: string,
    dto: UpdateWorkOrderStatusDto,
    actor: { id: string; name: string; role: any },
  ): WorkOrder {
    const wo = this.getWorkOrder(id);
    if (!wo) throw new Error(`Work order ${id} not found`);

    if (wo.status === "Cancelled" || wo.status === "Closed") {
      throw new Error(
        `Cannot transition work order in terminal state ${wo.status}`,
      );
    }

    // Idempotent return if work order is already in the requested status
    if (wo.status === dto.status) {
      return wo;
    }

    // Role restrictions on target statuses
    const isOfficeRole =
      actor.role === "dispatcher" ||
      actor.role === "manager" ||
      actor.role === "owner";

    if (dto.status === "Customer confirmed") {
      if (actor.role === "technician") {
        throw new Error(
          "Forbidden: Technicians are not permitted to transition work orders to Customer confirmed",
        );
      }
      if (!isOfficeRole && actor.role !== "customer") {
        throw new Error(
          "Forbidden: Insufficient permissions to transition work orders to Customer confirmed",
        );
      }
    }

    if (dto.status === "Closed") {
      if (actor.role !== "manager" && actor.role !== "owner") {
        throw new Error(
          "Forbidden: Only operations managers and owners may close a work order",
        );
      }
    }

    // Verify valid lifecycle progression
    if (!canTransition(wo.status as any, dto.status)) {
      throw new Error(
        `Invalid status transition from ${wo.status} to ${dto.status}`,
      );
    }

    // Customer confirmed strictly requires a valid customer signature record
    if (dto.status === "Customer confirmed") {
      const sig = this.getSignature(id);
      if (
        !sig ||
        !sig.signerName ||
        !sig.signerRoleOrTitle ||
        !sig.signatureVectorSvg
      ) {
        throw new Error(
          "Cannot transition to Customer confirmed: valid customer signature record required",
        );
      }
    }

    const now = new Date().toISOString();
    const oldStatus = wo.status;
    wo.status = dto.status;
    wo.updatedAt = now;

    if (dto.status === "Work completed") {
      wo.completedAt = now;
    } else if (dto.status === "Closed") {
      wo.closedAt = now;
    }

    this.logAudit(
      wo.id,
      wo.organizationId,
      "status_changed",
      actor,
      `Status advanced from ${oldStatus} to ${dto.status}`,
    );
    return wo;
  }

  public reportBlocked(
    id: string,
    dto: ReportBlockedDto,
    actor: { id: string; name: string; role: any },
  ): WorkOrder {
    const wo = this.getWorkOrder(id);
    if (!wo) throw new Error(`Work order ${id} not found`);

    const now = new Date().toISOString();
    wo.blockedState = {
      isBlocked: true,
      blockedAt: now,
      category: dto.category,
      notes: dto.notes,
    };
    wo.updatedAt = now;

    this.logAudit(
      wo.id,
      wo.organizationId,
      "blocked_flag_set",
      actor,
      `Job reported BLOCKED (${dto.category}): ${dto.notes}`,
    );
    return wo;
  }

  public clearBlocked(
    id: string,
    actor: { id: string; name: string; role: any },
  ): WorkOrder {
    const wo = this.getWorkOrder(id);
    if (!wo) throw new Error(`Work order ${id} not found`);

    const isOfficeRole =
      actor.role === "dispatcher" ||
      actor.role === "manager" ||
      actor.role === "owner";

    if (!isOfficeRole) {
      throw new Error(
        "Forbidden: Only dispatchers and managers may clear operational blocks",
      );
    }

    const now = new Date().toISOString();
    wo.blockedState = { isBlocked: false };
    wo.updatedAt = now;

    this.logAudit(
      wo.id,
      wo.organizationId,
      "blocked_flag_cleared",
      actor,
      `Operational block cleared.`,
    );
    return wo;
  }

  public cancelWorkOrder(
    id: string,
    dto: CancelWorkOrderDto,
    actor: { id: string; name: string; role: any },
  ): WorkOrder {
    const wo = this.getWorkOrder(id);
    if (!wo) throw new Error(`Work order ${id} not found`);

    const isOfficeRole =
      actor.role === "dispatcher" ||
      actor.role === "manager" ||
      actor.role === "owner";

    if (actor.role === "technician") {
      throw new Error(
        "Forbidden: Technicians are not permitted to cancel work orders",
      );
    }
    if (!isOfficeRole) {
      throw new Error(
        "Forbidden: Insufficient permissions to cancel work orders",
      );
    }

    if (
      wo.status === "Closed" ||
      wo.status === "Work completed" ||
      wo.status === "Customer confirmed"
    ) {
      throw new Error(
        `Cannot cancel a work order in status ${wo.status}. Cancellation is permitted prior to work completion.`,
      );
    }

    const now = new Date().toISOString();
    wo.status = "Cancelled";
    wo.cancelledAt = now;
    wo.cancellationReason = dto.cancellationReason;
    wo.assignedTechnicianId = null;
    wo.updatedAt = now;

    this.logAudit(
      wo.id,
      wo.organizationId,
      "work_order_cancelled",
      actor,
      `Work order cancelled: ${dto.cancellationReason}`,
    );
    return wo;
  }

  // --- Checklist Responses ---

  public getChecklistResponses(
    workOrderId: string,
  ): Record<string, ChecklistResponse> {
    return this.checklistResponses.get(workOrderId) ?? {};
  }

  public submitChecklistResponses(
    workOrderId: string,
    responses: Record<string, ChecklistResponse>,
    actor: { id: string; name: string; role: any },
  ): void {
    const wo = this.getWorkOrder(workOrderId);
    if (!wo) throw new Error(`Work order ${workOrderId} not found`);

    const current = this.checklistResponses.get(workOrderId) ?? {};
    const updated = { ...current, ...responses };
    this.checklistResponses.set(workOrderId, updated);

    this.logAudit(
      workOrderId,
      wo.organizationId,
      "checklist_submitted",
      actor,
      `Submitted ${Object.keys(responses).length} checklist responses.`,
    );
  }

  // --- Evidence ---

  public getEvidence(workOrderId: string): PhotoEvidence[] {
    return this.evidence.get(workOrderId) ?? [];
  }

  public addEvidence(
    workOrderId: string,
    item: Omit<
      PhotoEvidence,
      "id" | "createdAt" | "updatedAt" | "organizationId" | "workOrderId"
    >,
    actor: { id: string; name: string; role: any },
  ): PhotoEvidence {
    const wo = this.getWorkOrder(workOrderId);
    if (!wo) throw new Error(`Work order ${workOrderId} not found`);

    const now = new Date().toISOString();
    const id = `ev-${Date.now()}-${Math.floor(Math.random() * 1000)}`;

    let finalFileUri = item.fileUri;
    let fileName = item.fileName;
    let sizeBytes = item.fileSizeBytes;

    // Persist real binary file content if fileData or data URI is supplied
    const rawData =
      item.fileData ||
      (item.fileUri && item.fileUri.startsWith("data:") ? item.fileUri : null);
    if (rawData) {
      const fileId = `file-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
      let base64 = rawData;
      let mime =
        item.mimeType ||
        (item.type === "document" ? "application/pdf" : "image/jpeg");

      if (rawData.startsWith("data:")) {
        const matches = rawData.match(/^data:([^;]+);base64,(.+)$/);
        if (matches && matches[1] && matches[2]) {
          mime = matches[1];
          base64 = matches[2];
        }
      }

      fileName =
        fileName ||
        (mime === "application/pdf"
          ? `${wo.reference}-document.pdf`
          : `${wo.reference}-photo.jpg`);
      const buffer = Buffer.from(base64, "base64");
      sizeBytes = sizeBytes || buffer.length;

      this.files.set(fileId, {
        id: fileId,
        fileName,
        mimeType: mime,
        sizeBytes,
        dataBase64: base64,
        organizationId: wo.organizationId,
        workOrderId: wo.id,
        createdAt: now,
      });

      finalFileUri = `/api/v1/files/${fileId}`;
    }

    const record: PhotoEvidence = {
      id,
      organizationId: wo.organizationId,
      workOrderId,
      context: item.context,
      fileUri: finalFileUri,
      capturedAt: item.capturedAt ?? now,
      createdAt: now,
      updatedAt: now,
      ...(item.caption ? { caption: item.caption } : {}),
      ...(item.type ? { type: item.type } : {}),
      ...(item.mimeType ? { mimeType: item.mimeType } : {}),
      ...(fileName ? { fileName } : {}),
      ...(sizeBytes !== undefined ? { fileSizeBytes: sizeBytes } : {}),
    };

    const list = this.evidence.get(workOrderId) ?? [];
    list.push(record);
    this.evidence.set(workOrderId, list);

    const isDoc = item.type === "document";
    this.logAudit(
      workOrderId,
      wo.organizationId,
      "evidence_added",
      actor,
      isDoc
        ? `Attached ${record.context} document: ${fileName || "PDF document"}.`
        : `Captured ${record.context} photo.`,
      {
        evidenceId: record.id,
        type: item.type || "photo",
        fileName,
      },
    );
    return record;
  }

  public getFile(fileId: string): StoredMockFile | undefined {
    return this.files.get(fileId);
  }

  // --- Signatures ---

  public getSignature(workOrderId: string): CustomerSignatureRecord | null {
    return this.signatures.get(workOrderId) ?? null;
  }

  public submitSignature(
    workOrderId: string,
    dto: SubmitSignatureDto,
    actor: { id: string; name: string; role: any },
  ): CustomerSignatureRecord {
    const wo = this.getWorkOrder(workOrderId);
    if (!wo) throw new Error(`Work order ${workOrderId} not found`);

    if (wo.status === "Closed" || wo.status === "Cancelled") {
      throw new Error(
        `Cannot submit signature for work order in terminal state ${wo.status}`,
      );
    }

    if (this.signatures.has(workOrderId)) {
      throw new Error(
        `Customer signature already captured for work order ${workOrderId}`,
      );
    }

    const now = new Date().toISOString();
    const sig: CustomerSignatureRecord = {
      id: `sig-${workOrderId}`,
      organizationId: wo.organizationId,
      workOrderId,
      signerName: dto.signerName,
      signerRoleOrTitle: dto.signerRoleOrTitle,
      signatureVectorSvg: dto.signatureVectorSvg,
      capturedAt: now,
      createdAt: now,
      updatedAt: now,
    };

    this.signatures.set(workOrderId, sig);
    this.logAudit(
      workOrderId,
      wo.organizationId,
      "signature_captured",
      actor,
      `Signed by customer: ${sig.signerName} (${sig.signerRoleOrTitle}).`,
    );

    // Legitimate customer sign-off on technician device transitions work order to Customer confirmed
    if (wo.status === "Work completed") {
      const oldStatus = wo.status;
      wo.status = "Customer confirmed";
      wo.updatedAt = now;
      this.logAudit(
        workOrderId,
        wo.organizationId,
        "status_changed",
        actor,
        `Status transitioned from ${oldStatus} to Customer confirmed upon customer sign-off by ${sig.signerName} (${sig.signerRoleOrTitle}).`,
      );
    }

    return sig;
  }

  // --- Audit History ---

  public getAuditEvents(workOrderId: string): AuditEvent[] {
    return this.auditEvents.filter((ev) => ev.workOrderId === workOrderId);
  }

  public getOrganizationAuditEvents(organizationId: string): AuditEvent[] {
    return this.auditEvents.filter(
      (ev) => ev.organizationId === organizationId,
    );
  }

  public logSignIn(userId: string, organizationId: string): AuditEvent {
    const tech = this.technicians.find(
      (t) => t.id === userId || (t as any).userId === userId,
    );
    const actor: AuditEvent["actor"] = tech
      ? { id: tech.id, name: tech.name, role: "technician" }
      : {
          id: userId,
          name:
            userId === "tech-amina"
              ? "Amina Bello"
              : userId === "user-manager-1"
                ? "Emeka Okafor"
                : "Technician User",
          role: "technician",
        };

    const now = new Date().toISOString();
    const event: AuditEvent = {
      id: `audit-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      organizationId,
      workOrderId: null,
      action: "user_signed_in",
      actor,
      timestamp: now,
      summary: `${actor.name} signed in to mobile application.`,
      createdAt: now,
      updatedAt: now,
      metadata: {
        technicianId: actor.id,
        source: "mobile-app",
      },
    };

    this.auditEvents.push(event);
    return event;
  }

  private logAudit(
    workOrderId: string,
    organizationId: string,
    action: any,
    actor: { id: string; name: string; role: any },
    summary: string,
    metadata?: Record<string, unknown>,
  ): void {
    const now = new Date().toISOString();
    this.auditEvents.push({
      id: `audit-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      organizationId,
      workOrderId,
      action,
      actor,
      timestamp: now,
      summary,
      createdAt: now,
      updatedAt: now,
      ...(metadata ? { metadata } : {}),
    });
  }
}
