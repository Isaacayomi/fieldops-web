"use client";
import Link from "next/link";
import { useWorkspace } from "@/features/session/WorkspaceProvider";
import { isOpen } from "@/domain/model";
import { Back, Empty, PageHeader, Section, RecordLink } from "@/shared/ui";
import { WorkTable } from "@/features/work-orders/WorkTable";
import type { DirectoryKind } from "./Directory";
export function DirectoryDetail({
  kind,
  id,
}: {
  kind: DirectoryKind;
  id: string;
}) {
  const { data, scope } = useWorkspace();
  const base = `/org/${scope.organizationId}`;
  const record = data[kind].find((x) => x.id === id);
  if (!record)
    return (
      <>
        <Back href={`${base}/${kind}`}>{kind}</Back>
        <Empty title="Record unavailable">
          This record does not exist in the active workspace.
        </Empty>
      </>
    );
  const tech = data.technicians.find((t) => t.id === id);
  const site = data.sites.find((s) => s.id === id);
  const asset = data.assets.find((a) => a.id === id);
  const customer = data.customers.find((c) => c.id === id);
  const related = data.workOrders.filter((w) =>
    tech
      ? w.technicianId === id
      : site
        ? w.siteId === id
        : asset
          ? w.assetId === id
          : data.sites.some((s) => s.customerId === id && s.id === w.siteId),
  );
  const parentSite = asset
    ? data.sites.find((s) => s.id === asset.siteId)
    : null;
  const parentCustomer = site
    ? data.customers.find((c) => c.id === site.customerId)
    : null;
  return (
    <>
      <Back href={`${base}/${kind}`}>
        {kind.charAt(0).toUpperCase() + kind.slice(1)}
      </Back>
      <PageHeader
        eyebrow={`PEOPLE & PLACES / ${kind.toUpperCase()}`}
        title={record.name}
        description={
          tech?.specialty ??
          site?.address ??
          asset?.reference ??
          "Customer account"
        }
      />
      <div className="detail-grid">
        <div>
          {tech && (
            <>
              <div className="metrics mini">
                <div className="metric">
                  <span>Open assignments</span>
                  <strong>{related.filter(isOpen).length}</strong>
                </div>
                <div className="metric">
                  <span>All sample jobs</span>
                  <strong>{related.length}</strong>
                </div>
              </div>
              <div className="notice">
                <strong>{tech.availability}</strong>
                <p>
                  Sample availability only. Shift schedules, leave, capacity,
                  and live technician tracking are not connected.
                </p>
              </div>
            </>
          )}
          {customer && (
            <Section title="Customer sites">
              {data.sites
                .filter((s) => s.customerId === id)
                .map((s) => (
                  <div className="related-row" key={s.id}>
                    <RecordLink href={`${base}/sites/${s.id}`}>
                      {s.name}
                    </RecordLink>
                    <small>{s.address}</small>
                  </div>
                ))}
            </Section>
          )}
          {site && (
            <Section title="Equipment at this site">
              {data.assets
                .filter((a) => a.siteId === id)
                .map((a) => (
                  <div className="related-row" key={a.id}>
                    <RecordLink href={`${base}/assets/${a.id}`}>
                      {a.reference} · {a.name}
                    </RecordLink>
                    <small>
                      {a.model} · {a.serial}
                    </small>
                  </div>
                ))}
            </Section>
          )}
          {asset && (
            <Section title="Service history">
              <div className="related-row">
                <strong>Limited sample history</strong>
                <p>
                  Related sample work orders appear below. A complete historical
                  service or audit record is not connected.
                </p>
              </div>
            </Section>
          )}
          <Section
            title="Related work orders"
            action={<span className="muted">{related.length} records</span>}
          >
            <WorkTable compact jobs={related} />
          </Section>
        </div>
        <aside>
          <Section title="Record information">
            <dl className="metadata">
              {tech && (
                <>
                  <dt>Technician</dt>
                  <dd>{tech.name}</dd>
                  <dt>Specialty (sample)</dt>
                  <dd>{tech.specialty}</dd>
                  <dt>Availability (sample)</dt>
                  <dd>{tech.availability}</dd>
                </>
              )}
              {customer && (
                <>
                  <dt>Contact</dt>
                  <dd>{customer.contact}</dd>
                  <dt>Fictional email</dt>
                  <dd>{customer.email}</dd>
                </>
              )}
              {site && (
                <>
                  <dt>Customer</dt>
                  <dd>
                    <Link href={`${base}/customers/${parentCustomer?.id}`}>
                      {parentCustomer?.name}
                    </Link>
                  </dd>
                  <dt>Address</dt>
                  <dd>{site.address}</dd>
                  <dt>Contact</dt>
                  <dd>{site.contact}</dd>
                  <dt>Access notes</dt>
                  <dd>{site.notes}</dd>
                </>
              )}
              {asset && (
                <>
                  <dt>Site</dt>
                  <dd>
                    <Link href={`${base}/sites/${parentSite?.id}`}>
                      {parentSite?.name}
                    </Link>
                  </dd>
                  <dt>Reference</dt>
                  <dd>{asset.reference}</dd>
                  <dt>Manufacturer</dt>
                  <dd>{asset.manufacturer}</dd>
                  <dt>Model</dt>
                  <dd>{asset.model}</dd>
                  <dt>Serial number</dt>
                  <dd>{asset.serial}</dd>
                </>
              )}
            </dl>
          </Section>
          <div className="notice">
            <strong>Read-only directory</strong>
            <p>
              Editing records, invitations, and administrative permissions
              remain deferred.
            </p>
          </div>
        </aside>
      </div>
    </>
  );
}
