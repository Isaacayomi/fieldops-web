"use client";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import type { WorkOrder } from "@/domain/model";
import { useWorkspace } from "@/features/session/WorkspaceProvider";
import { DueLabel, Empty, StatusLabel } from "@/shared/ui";
export function WorkTable({
  jobs,
  compact = false,
  returnTo,
}: {
  jobs: WorkOrder[];
  compact?: boolean;
  returnTo?: string;
}) {
  const { data, scope } = useWorkspace();
  const base = `/org/${scope.organizationId}`;
  if (!jobs.length)
    return (
      <Empty title="No work orders here">
        There are no jobs in this view. Change filters or create a demo draft.
      </Empty>
    );
  return (
    <div className="table-wrap">
      <table className="work-table">
        <thead>
          <tr>
            <th>Work order</th>
            <th>Site / customer</th>
            <th>Status</th>
            {!compact && <th>Technician</th>}
            <th>Due</th>
            <th>
              <span className="sr-only">Open record</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {jobs.map((w) => {
            const site = data.sites.find((s) => s.id === w.siteId);
            const customer = data.customers.find(
              (c) => c.id === site?.customerId,
            );
            const tech = data.technicians.find((t) => t.id === w.technicianId);
            return (
              <tr key={w.id}>
                <td>
                  <Link
                    className="job-title"
                    href={`${base}/work-orders/${w.id}${returnTo ? `?returnTo=${encodeURIComponent(returnTo)}` : ""}`}
                  >
                    <span className="reference">{w.reference}</span>
                    <strong>{w.title}</strong>
                  </Link>
                </td>
                <td>
                  <Link href={`${base}/sites/${site?.id}`}>{site?.name}</Link>
                  <small>{customer?.name}</small>
                </td>
                <td>
                  <StatusLabel status={w.status} />
                </td>
                {!compact && (
                  <td>
                    {tech ? (
                      <Link
                        className="assignee"
                        href={`${base}/technicians/${tech.id}`}
                      >
                        <span className="avatar small">{tech.initials}</span>
                        {tech.name}
                      </Link>
                    ) : (
                      <span className="muted">Unassigned</span>
                    )}
                  </td>
                )}
                <td>
                  <DueLabel job={w} />
                </td>
                <td>
                  <Link
                    className="icon-button"
                    href={`${base}/work-orders/${w.id}${returnTo ? `?returnTo=${encodeURIComponent(returnTo)}` : ""}`}
                    aria-label={`Open ${w.reference}`}
                  >
                    <ArrowUpRight size={17} />
                  </Link>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
