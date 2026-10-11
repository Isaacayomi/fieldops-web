"use client";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  ClipboardList,
  Users,
  Clock3,
  TriangleAlert,
} from "lucide-react";
import { attention, dueToday, isOpen, isOverdue } from "@/domain/model";
import { useWorkspace } from "@/features/session/WorkspaceProvider";
import { Empty, NewOrder, PageHeader, Section } from "@/shared/ui";
import { WorkTable } from "@/features/work-orders/WorkTable";
export function Overview() {
  const { data, scope } = useWorkspace();
  const base = `/org/${scope.organizationId}`;
  const jobs = data.workOrders;
  const today = jobs.filter(dueToday);
  const active = jobs.filter((w) =>
    ["Accepted", "En route", "On site"].includes(w.status),
  );
  const overdue = jobs.filter(isOverdue);
  const alerts = jobs.filter((w) => attention(w).length);
  const metrics = [
    {
      label: "Open work orders",
      value: jobs.filter(isOpen).length,
      detail: "Draft through on-site work",
      Icon: ClipboardList,
      href: "/work-orders?due=open",
    },
    {
      label: "Due today",
      value: today.length,
      detail: "11 October · organization time",
      Icon: Clock3,
      href: "/work-orders?due=today",
    },
    {
      label: "Technicians on jobs",
      value: new Set(
        jobs
          .filter((w) => isOpen(w) && w.technicianId)
          .map((w) => w.technicianId),
      ).size,
      detail: `Of ${data.technicians.length} technicians in the roster`,
      Icon: Users,
      href: "/technicians",
    },
    {
      label: "Overdue work",
      value: overdue.length,
      detail: "Past due · not an SLA verdict",
      Icon: TriangleAlert,
      href: "/work-orders?due=overdue",
    },
  ];
  return (
    <>
      <PageHeader
        title="Operations overview"
        description="A clear view of the work ahead. Keep your field team moving."
        action={scope.session.role === "dispatcher" && <NewOrder base={base} />}
      />
      <div className="day-heading">
        <span>
          <span className="connection-dot" /> SUNDAY, 11 OCTOBER 2026
        </span>
        <span>
          {data.organizations.find((o) => o.id === scope.organizationId)?.name}{" "}
          · Africa/Lagos <span className="muted">/ sample day</span>
        </span>
      </div>
      <div className="metrics">
        {metrics.map(({ label, value, detail, Icon, href }) => (
          <Link className="metric" href={`${base}${href}`} key={label}>
            <div>
              <span>{label}</span>
              <Icon size={18} />
            </div>
            <strong>{String(value).padStart(2, "0")}</strong>
            <small>{detail}</small>
            <ArrowUpRight className="metric-arrow" size={15} />
          </Link>
        ))}
      </div>
      <div className="overview-grid">
        <div>
          <Section
            title="Today's work"
            action={
              <Link
                className="text-link"
                href={`${base}/work-orders?due=today`}
              >
                View all <ArrowRight size={14} />
              </Link>
            }
          >
            <div className="section-intro">
              <span className="small-dot" /> {today.length} jobs due today{" "}
              <span className="muted">
                · {active.length} jobs progressing across the workspace
              </span>
            </div>
            <WorkTable compact jobs={today} />
          </Section>
          <Section
            title="Team workload"
            action={
              <Link className="text-link" href={`${base}/technicians`}>
                Technician directory <ArrowRight size={14} />
              </Link>
            }
          >
            <div className="team-grid">
              {data.technicians.map((t) => {
                const count = jobs.filter(
                  (w) => w.technicianId === t.id && isOpen(w),
                ).length;
                return (
                  <Link
                    className="team-row"
                    key={t.id}
                    href={`${base}/technicians/${t.id}`}
                  >
                    <span className="avatar">{t.initials}</span>
                    <div>
                      <strong>{t.name}</strong>
                      <small>{t.specialty}</small>
                    </div>
                    <span className="workload-count">
                      {count}
                      <small>open jobs</small>
                    </span>
                  </Link>
                );
              })}
              {!data.technicians.length && (
                <Empty title="No team members in this workspace" />
              )}
            </div>
          </Section>
        </div>
        <aside>
          <Section
            title="Needs attention"
            action={<span className="count-label">{alerts.length}</span>}
          >
            <div className="attention-preview">
              {alerts.slice(0, 4).map((w) => (
                <Link key={w.id} href={`${base}/work-orders/${w.id}`}>
                  <div>
                    <span
                      className={`attention-marker ${isOverdue(w) ? "danger" : ""}`}
                    />
                    <span className="eyebrow">{attention(w)[0]}</span>
                    <ArrowUpRight size={14} />
                  </div>
                  <strong>{w.title}</strong>
                  <small>
                    {w.reference} ·{" "}
                    {data.sites.find((s) => s.id === w.siteId)?.name}
                  </small>
                </Link>
              ))}
              {!alerts.length && <Empty title="Nothing needs attention" />}
            </div>
            <Link className="panel-footer" href={`${base}/exceptions`}>
              Open attention queue <ArrowRight size={16} />
            </Link>
          </Section>
          <div className="dispatch-callout">
            <div className="eyebrow">DISPATCH DESK</div>
            <h2>
              The right work.
              <br />
              The right technician.
            </h2>
            <p>Review assignments and upcoming due dates in one place.</p>
            <Link className="button" href={`${base}/board`}>
              Open dispatch board <ArrowRight size={16} />
            </Link>
          </div>
        </aside>
      </div>
    </>
  );
}
