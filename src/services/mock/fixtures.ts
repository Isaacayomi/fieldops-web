import { clock, type WorkspaceData, type WorkOrder } from "@/domain/model";
const organizationId = "org-delta";
const entity = (id: string) => ({
  id,
  organizationId,
  createdAt: "2026-10-09T09:00:00+01:00",
  updatedAt: clock,
});
const technicians = [
  {
    ...entity("tech-amina"),
    name: "Amina Bello",
    initials: "AB",
    specialty: "Mechanical systems",
    availability: "On assignment",
  },
  {
    ...entity("tech-chidi"),
    name: "Chidi Okafor",
    initials: "CO",
    specialty: "Plant equipment",
    availability: "On site",
  },
  {
    ...entity("tech-funmi"),
    name: "Funmi Adewale",
    initials: "FA",
    specialty: "Electrical systems",
    availability: "Available · sample",
  },
  {
    ...entity("tech-emeka"),
    name: "Emeka Nwosu",
    initials: "EN",
    specialty: "Preventive maintenance",
    availability: "On assignment",
  },
];
const customers = [
  {
    ...entity("customer-meridian"),
    name: "Meridian Cold Storage",
    contact: "Tunde Adeyemi",
    email: "tunde@meridian.example",
  },
  {
    ...entity("customer-harbour"),
    name: "Harbour Packaging",
    contact: "Ngozi Eze",
    email: "ngozi@harbour.example",
  },
];
const sites = [
  {
    ...entity("site-north"),
    customerId: "customer-meridian",
    name: "North depot",
    address: "18 Depot Road, Ikeja, Lagos",
    contact: "Tunde Adeyemi",
    notes:
      "Report to depot reception. Ask the facilities coordinator for plant-room access.",
  },
  {
    ...entity("site-east"),
    customerId: "customer-harbour",
    name: "East packaging plant",
    address: "42 Industrial Avenue, Ilupeju, Lagos",
    contact: "Ngozi Eze",
    notes:
      "Use the maintenance entrance. Confirm access with the site coordinator.",
  },
];
const assets = [
  {
    ...entity("asset-pump"),
    siteId: "site-north",
    name: "Chilled-water circulation pump",
    reference: "P-07",
    manufacturer: "Meridian Industrial (fictional)",
    model: "CW-40",
    serial: "MI-CW40-2024-007",
  },
  {
    ...entity("asset-panel"),
    siteId: "site-north",
    name: "Refrigeration control panel",
    reference: "CP-02",
    manufacturer: "Delta Controls (fictional)",
    model: "RC-200",
    serial: "DC-RC200-2023-002",
  },
  {
    ...entity("asset-compressor"),
    siteId: "site-east",
    name: "Line 2 air compressor",
    reference: "AC-02",
    manufacturer: "Harbour Air (fictional)",
    model: "HA-22",
    serial: "HA22-2022-002",
  },
];
const checklists: WorkspaceData["checklists"] = [
  {
    ...entity("check-pump-v1"),
    title: "Pump inspection",
    version: 1,
    items: [
      {
        id: "pump-leak",
        label: "Is visible leakage present?",
        type: "yesNo",
        required: true,
      },
      {
        id: "pump-pressure",
        label: "Outlet pressure",
        type: "numeric",
        unit: "bar",
        required: true,
      },
      {
        id: "pump-observation",
        label: "Inspection observations",
        type: "text",
        required: false,
      },
    ],
  },
  {
    ...entity("check-panel-v1"),
    title: "Control panel inspection",
    version: 1,
    items: [
      {
        id: "panel-damage",
        label: "Is visible enclosure damage present?",
        type: "yesNo",
        required: true,
      },
      {
        id: "panel-observation",
        label: "Inspection observations",
        type: "text",
        required: false,
      },
    ],
  },
  {
    ...entity("check-compressor-v1"),
    title: "Compressor service record",
    version: 1,
    items: [
      {
        id: "compressor-hours",
        label: "Operating hours reading",
        type: "numeric",
        unit: "h",
        required: true,
      },
      {
        id: "compressor-work",
        label: "Work carried out",
        type: "text",
        required: true,
      },
    ],
  },
];
function job(
  n: number,
  title: string,
  assetId: string,
  technicianId: string | null,
  status: WorkOrder["status"],
  dueAt: string | null,
): WorkOrder {
  const asset = assets.find((a) => a.id === assetId)!;
  return {
    ...entity(`wo-${n}`),
    reference: `WO-${n}`,
    title,
    assetId,
    siteId: asset.siteId,
    checklistId:
      assetId === "asset-pump"
        ? "check-pump-v1"
        : assetId === "asset-panel"
          ? "check-panel-v1"
          : "check-compressor-v1",
    instructions: `Inspect ${asset.reference}, record the observed condition and document all work carried out. Follow site access instructions before beginning.`,
    technicianId,
    status,
    dueAt,
    version: 1,
    createdAt: "2026-10-09T09:00:00+01:00",
    responses: {},
    evidence: [],
    acknowledgement: null,
    activity: [
      {
        id: `event-${n}`,
        at: "2026-10-09T09:00:00+01:00",
        actor: "Dispatch desk",
        source: "user",
        message: "Sample work order created.",
      },
      {
        id: `event-${n}-2`,
        at: clock,
        actor: "Demo service",
        source: "system",
        message: `Sample snapshot loaded · ${status}.`,
      },
    ],
  };
}
const workOrders = [
  job(
    1048,
    "Inspect circulation pump leakage",
    "asset-pump",
    "tech-amina",
    "Assigned",
    "2026-10-11T10:30:00+01:00",
  ),
  job(
    1049,
    "Inspect refrigeration control panel",
    "asset-panel",
    "tech-amina",
    "Accepted",
    "2026-10-11T14:00:00+01:00",
  ),
  job(
    1050,
    "Record compressor service findings",
    "asset-compressor",
    "tech-chidi",
    "On site",
    "2026-10-11T12:00:00+01:00",
  ),
  job(
    1051,
    "Follow-up pump condition inspection",
    "asset-pump",
    "tech-amina",
    "Assigned",
    "2026-10-12T11:00:00+01:00",
  ),
  job(
    1052,
    "Document panel enclosure condition",
    "asset-panel",
    "tech-amina",
    "Assigned",
    null,
  ),
  job(
    1053,
    "Investigate intermittent pressure drop",
    "asset-pump",
    null,
    "Draft",
    "2026-10-12",
  ),
  job(
    1054,
    "Inspect compressor discharge line",
    "asset-compressor",
    "tech-emeka",
    "En route",
    "2026-10-11T11:00:00+01:00",
  ),
  job(
    1055,
    "Review plant-room electrical enclosure",
    "asset-panel",
    "tech-chidi",
    "On site",
    "2026-10-10T15:00:00+01:00",
  ),
  job(
    1056,
    "Pump seal condition assessment",
    "asset-pump",
    "tech-emeka",
    "Work completed",
    "2026-10-10T16:00:00+01:00",
  ),
  job(
    1057,
    "Document compressor operating condition",
    "asset-compressor",
    "tech-chidi",
    "Customer confirmed",
    "2026-10-09",
  ),
  job(
    1058,
    "Routine control panel inspection",
    "asset-panel",
    "tech-emeka",
    "Closed",
    "2026-10-08",
  ),
  job(1059, "Prepare pump follow-up visit", "asset-pump", null, "Draft", null),
];
workOrders[7].exception = {
  kind: "Blocked report",
  message:
    "Sample technician report: plant-room access is unavailable. Lifecycle remains On site. Recovery permissions are not configured.",
};
workOrders[8].responses = {
  "pump-leak": false,
  "pump-pressure": 0,
  "pump-observation": "Sample inspection completed; seal condition recorded.",
};
workOrders[8].evidence = [
  {
    id: "evidence-before",
    context: "Before",
    caption: "Pump housing · sample evidence illustration",
    available: true,
  },
  {
    id: "evidence-after",
    context: "After",
    caption: "Media unavailable · simulated interrupted upload",
    available: false,
  },
];
workOrders[8].exception = {
  kind: "Evidence unavailable",
  message:
    "One sample evidence file is unavailable. No real upload or retry service is connected.",
};
workOrders[9].acknowledgement =
  "Sample acknowledgement recorded on technician device. Signature image is unavailable in this prototype.";
export function createSeed(): WorkspaceData {
  return structuredClone({
    organizations: [
      {
        id: organizationId,
        name: "Delta Plant Services",
        timezone: "Africa/Lagos",
      },
      { id: "org-coast", name: "Coast Facilities", timezone: "Africa/Lagos" },
    ],
    technicians,
    customers,
    sites,
    assets,
    checklists,
    workOrders,
    assignments: workOrders
      .filter((w) => w.technicianId)
      .map((w) => ({
        ...entity(`assignment-${w.id}`),
        workOrderId: w.id,
        technicianId: w.technicianId!,
        assignedAt: w.createdAt,
      })),
  });
}
