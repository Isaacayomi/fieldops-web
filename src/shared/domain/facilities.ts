import type { TenantEntity } from "./common";

export interface Customer extends TenantEntity {
  name: string;
  accountReference: string;
  primaryContactName: string;
  primaryContactEmail: string;
  primaryContactPhone: string;
}

export interface Site extends TenantEntity {
  customerId: string;
  name: string;
  address: string;
  latitude?: number;
  longitude?: number;
  accessCode?: string;
  operationalNotes?: string;
}

export interface Asset extends TenantEntity {
  siteId: string;
  name: string;
  referenceTag: string; // e.g., "PUMP-07", "HVAC-ROOFTOP-02"
  manufacturer: string;
  modelNumber: string;
  serialNumber: string;
  installedDate?: string;
}

export interface SiteContext {
  site: Site;
  customer: Customer | null;
  contact: { name: string; role: string; email: string; phone?: string } | null;
  operationalNotes: string | null;
  assets: readonly Asset[];
}

export interface ServiceRecord extends TenantEntity {
  assetId: string;
  technicianId: string;
  servicedAt: string;
  summary: string;
}

export interface AssetContext {
  asset: Asset;
  site: Site | null;
  identification: {
    manufacturer: string;
    model: string;
    serialNumber: string;
  } | null;
  serviceHistory: readonly ServiceRecord[];
}
