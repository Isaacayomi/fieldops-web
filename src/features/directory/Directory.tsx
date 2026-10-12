"use client";
import { useState } from "react";
import Link from "next/link";
import {
  Search,
  ArrowUpRight,
  Users,
  Building2,
  MapPin,
  Box,
} from "lucide-react";
import { isOpen } from "@/domain/model";
import { useWorkspace } from "@/features/session/WorkspaceProvider";
import { Empty, PageHeader } from "@/shared/ui";
export type DirectoryKind = "technicians" | "customers" | "sites" | "assets";
const config = {
  technicians: {
    title: "Technicians",
    description: "Know your team. See who is carrying the work.",
    Icon: Users,
  },
  customers: {
    title: "Customers",
    description: "The organizations your field team keeps running.",
    Icon: Building2,
  },
  sites: {
    title: "Sites",
    description: "Connected places, access instructions, and equipment.",
    Icon: MapPin,
  },
  assets: {
    title: "Assets",
    description: "Equipment records with the context your team needs.",
    Icon: Box,
  },
};
export function Directory({ kind }: { kind: DirectoryKind }) {
  const { data, scope } = useWorkspace();
  const [search, setSearch] = useState("");
  const { title, description, Icon } = config[kind];
  const base = `/org/${scope.organizationId}`;
  const records = data[kind].filter((record) =>
    record.name.toLowerCase().includes(search.toLowerCase()),
  );
  return (
    <>
      <PageHeader
        eyebrow="PEOPLE & PLACES"
        title={title}
        description={description}
      />
      <div className="directory-toolbar">
        <label className="search-field">
          <Search size={17} />
          <span className="sr-only">Search {title.toLowerCase()}</span>
          <input
            placeholder={`Search ${title.toLowerCase()}…`}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        <span>
          {records.length} {title.toLowerCase()}
        </span>
      </div>
      {kind === "technicians" && (
        <p className="board-note">
          Availability is fictional roster context, not a live signal. Open-job
          counts do not imply capacity.
        </p>
      )}
      <div className="directory-grid">
        {records.map((record) => {
          const tech =
            kind === "technicians"
              ? data.technicians.find((t) => t.id === record.id)
              : undefined;
          const site =
            kind === "sites"
              ? data.sites.find((s) => s.id === record.id)
              : undefined;
          const asset =
            kind === "assets"
              ? data.assets.find((a) => a.id === record.id)
              : undefined;
          const customer =
            kind === "customers"
              ? data.customers.find((c) => c.id === record.id)
              : undefined;
          const count = data.workOrders.filter((w) =>
            tech
              ? w.technicianId === tech.id && isOpen(w)
              : site
                ? w.siteId === site.id
                : asset
                  ? w.assetId === asset.id
                  : data.sites.some(
                      (s) => s.customerId === record.id && s.id === w.siteId,
                    ),
          ).length;
          return (
            <Link
              className="directory-record"
              href={`${base}/${kind}/${record.id}`}
              key={record.id}
            >
              <div className="directory-record-top">
                {tech ? (
                  <span className="avatar large">{tech.initials}</span>
                ) : (
                  <span className="directory-icon">
                    <Icon size={24} />
                  </span>
                )}
                <ArrowUpRight size={18} />
              </div>
              <h2>{record.name}</h2>
              <p>
                {tech?.specialty ??
                  site?.address ??
                  (asset
                    ? `${asset.reference} · ${data.sites.find((s) => s.id === asset.siteId)?.name}`
                    : customer?.contact)}
              </p>
              <div className="directory-record-bottom">
                <span>
                  {tech?.availability ??
                    (site
                      ? data.customers.find((c) => c.id === site.customerId)
                          ?.name
                      : (asset?.model ??
                        `${data.sites.filter((s) => s.customerId === record.id).length} sites`))}
                </span>
                <strong>
                  {count} {tech ? "open jobs" : "work orders"}
                </strong>
              </div>
            </Link>
          );
        })}
      </div>
      {!records.length && (
        <Empty title={`No ${title.toLowerCase()} found`}>
          Try another search or select the populated Delta workspace.
        </Empty>
      )}
    </>
  );
}
