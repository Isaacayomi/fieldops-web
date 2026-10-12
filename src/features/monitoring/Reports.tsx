"use client";
import { useState } from "react";
import Link from "next/link";
import { Download } from "lucide-react";
import { statuses, isOpen, isOverdue } from "@/domain/model";
import { useWorkspace } from "@/features/session/WorkspaceProvider";
import { Empty, PageHeader, Section } from "@/shared/ui";
export function Reports() {
  const { data, scope } = useWorkspace();
  const [site, setSite] = useState("");
  const base = `/org/${scope.organizationId}`;
  if (scope.session.role !== "manager")
    return (
      <Empty title="Manager access required">
        Reports are available to the manager demo account.
      </Empty>
    );
  const jobs = data.workOrders.filter((w) => !site || w.siteId === site);
  const max = Math.max(
    1,
    ...statuses.map((s) => jobs.filter((w) => w.status === s).length),
  );
  function download() {
    const rows = [
      ["Reference", "Title", "Status", "Due date", "Technician"],
      ...jobs.map((w) => [
        w.reference,
        w.title,
        w.status,
        w.dueAt ?? "",
        data.technicians.find((t) => t.id === w.technicianId)?.name ??
          "Unassigned",
      ]),
    ];
    const csv = rows
      .map((row) => row.map((v) => `"${v.replaceAll('"', '""')}"`).join(","))
      .join("\r\n");
    const url = URL.createObjectURL(
      new Blob([csv], { type: "text/csv;charset=utf-8" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = "fieldops-sample-report.csv";
    link.click();
    URL.revokeObjectURL(url);
  }
  return (
    <>
      <PageHeader
        eyebrow="MANAGEMENT"
        title="Operational reports"
        description="A measured view of the work. Every total traces back to a record."
        action={
          <button onClick={download}>
            <Download size={16} />
            Export sample CSV
          </button>
        }
      />
      <div className="report-toolbar">
        <span>Current sample snapshot · 11 October 2026 · WAT</span>
        <select
          aria-label="Report site"
          value={site}
          onChange={(e) => setSite(e.target.value)}
        >
          <option value="">All sites</option>
          {data.sites.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
      </div>
      <div className="metrics">
        <div className="metric">
          <span>Total work orders</span>
          <strong>{jobs.length}</strong>
          <small>All recorded sample stages</small>
        </div>
        <div className="metric">
          <span>Open work</span>
          <strong>{jobs.filter(isOpen).length}</strong>
          <small>Draft through On site</small>
        </div>
        <Link
          className="metric"
          href={`${base}/work-orders?due=overdue${site ? `&site=${site}` : ""}`}
        >
          <span>Overdue open work</span>
          <strong>{jobs.filter(isOverdue).length}</strong>
          <small>Due-date comparison only</small>
        </Link>
        <Link
          className="metric"
          href={`${base}/work-orders?status=Closed${site ? `&site=${site}` : ""}`}
        >
          <span>Closed work</span>
          <strong>{jobs.filter((w) => w.status === "Closed").length}</strong>
          <small>Recorded final stage</small>
        </Link>
      </div>
      <div className="reports-grid">
        <Section
          title="Work by lifecycle"
          action={<span className="muted">{jobs.length} work orders</span>}
        >
          <div
            className="bar-chart"
            role="img"
            aria-label={`Work by lifecycle: ${statuses.map((s) => `${s}: ${jobs.filter((w) => w.status === s).length}`).join(", ")}`}
          >
            {statuses.map((s) => {
              const n = jobs.filter((w) => w.status === s).length;
              return (
                <Link
                  className="bar-row"
                  key={s}
                  href={`${base}/work-orders?status=${encodeURIComponent(s)}${site ? `&site=${site}` : ""}`}
                >
                  <span>{s}</span>
                  <div className="bar-track">
                    <div style={{ width: `${(n / max) * 100}%` }} />
                  </div>
                  <strong>{n}</strong>
                </Link>
              );
            })}
          </div>
        </Section>
        <Section
          title="Assigned workload"
          action={<span className="muted">Open work only</span>}
        >
          <div className="workload-chart">
            {data.technicians.map((t) => {
              const n = jobs.filter(
                (w) => w.technicianId === t.id && isOpen(w),
              ).length;
              return (
                <Link key={t.id} href={`${base}/technicians/${t.id}`}>
                  <span className="avatar">{t.initials}</span>
                  <div>
                    <strong>{t.name}</strong>
                    <div className="workload-track">
                      <span
                        style={{
                          width: `${(n / Math.max(1, jobs.filter(isOpen).length)) * 100}%`,
                        }}
                      />
                    </div>
                  </div>
                  <b>{n}</b>
                </Link>
              );
            })}
          </div>
        </Section>
      </div>
      <Section title="Reading these numbers">
        <div className="report-definitions">
          <div>
            <h3>Snapshot, not performance scoring</h3>
            <p>
              Counts describe the filtered fixture records. The sample is
              limited and includes open and historical work; it is not a
              date-range trend.
            </p>
          </div>
          <div>
            <h3>Metrics awaiting business definitions</h3>
            <p>
              SLA compliance, acceptance time, on-time completion, and sync
              failure rates are unavailable until rules and authoritative events
              are approved.
            </p>
          </div>
        </div>
      </Section>
    </>
  );
}
