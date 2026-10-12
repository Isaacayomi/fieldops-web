"use client";
import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, TriangleAlert } from "lucide-react";
import { attention, isOverdue } from "@/domain/model";
import { useWorkspace } from "@/features/session/WorkspaceProvider";
import { DueLabel, Empty, PageHeader, StatusLabel } from "@/shared/ui";
export function AttentionQueue() {
  const { data, scope } = useWorkspace();
  const [filter, setFilter] = useState("All attention");
  const base = `/org/${scope.organizationId}`;
  const labels = [
    "All attention",
    "Overdue",
    "Unassigned draft",
    "Awaiting acknowledgement",
    "Blocked report",
    "Evidence unavailable",
  ];
  const jobs = data.workOrders.filter(
    (w) =>
      attention(w).length &&
      (filter === "All attention" || attention(w).includes(filter)),
  );
  return (
    <>
      <PageHeader
        title="Attention queue"
        description="Find the work that needs a closer look. Follow the record, then coordinate."
      />
      <div className="notice warning">
        <TriangleAlert size={19} />
        <div>
          <strong>Operational attention, without assumed policy</strong>
          <p>
            Overdue reflects the sample due date, not an SLA breach. Blocked
            reports are contextual flags; they do not change lifecycle.
            Recovery, cancellation, and approval actions are deferred.
          </p>
        </div>
      </div>
      <div className="attention-filters">
        {labels.map((label) => (
          <button
            key={label}
            aria-pressed={filter === label}
            className={filter === label ? "selected" : ""}
            onClick={() => setFilter(label)}
          >
            {label}
            <span>
              {
                data.workOrders.filter((w) =>
                  label === "All attention"
                    ? attention(w).length
                    : attention(w).includes(label),
                ).length
              }
            </span>
          </button>
        ))}
      </div>
      <section className="attention-list">
        {jobs.map((w) => (
          <article
            className={`attention-record ${isOverdue(w) ? "urgent" : ""}`}
            key={w.id}
          >
            <div className="attention-record-reason">
              <TriangleAlert size={17} />
              {attention(w).map((reason) => (
                <span key={reason}>{reason}</span>
              ))}
            </div>
            <div className="attention-record-main">
              <div>
                <span className="reference">{w.reference}</span>
                <Link href={`${base}/work-orders/${w.id}`}>
                  <h2>{w.title}</h2>
                </Link>
                <p>
                  {data.sites.find((s) => s.id === w.siteId)?.name} ·{" "}
                  {data.technicians.find((t) => t.id === w.technicianId)
                    ?.name ?? "Unassigned"}
                </p>
                {w.exception && (
                  <p className="exception-description">{w.exception.message}</p>
                )}
              </div>
              <div>
                <StatusLabel status={w.status} />
                <DueLabel job={w} />
              </div>
              <Link className="button" href={`${base}/work-orders/${w.id}`}>
                Review record <ArrowUpRight size={16} />
              </Link>
            </div>
          </article>
        ))}
        {!jobs.length && (
          <Empty title="No cases in this view">
            There are no matching attention cases in this workspace.
          </Empty>
        )}
      </section>
    </>
  );
}
