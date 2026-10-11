"use client";
import { useState } from "react";
import Link from "next/link";
import { useSearchParams, useRouter, usePathname } from "next/navigation";
import { CalendarDays, Columns3, ArrowUpRight } from "lucide-react";
import { useWorkspace } from "@/features/session/WorkspaceProvider";
import { statuses, formatDue } from "@/domain/model";
import {
  DueLabel,
  Empty,
  NewOrder,
  PageHeader,
  StatusLabel,
} from "@/shared/ui";
import { AssignmentDialog } from "@/features/work-orders/AssignmentDialog";
export function DispatchBoard() {
  const { data, scope } = useWorkspace();
  const search = useSearchParams();
  const router = useRouter();
  const path = usePathname();
  const [assignment, setAssignment] = useState<string | null>(null);
  const base = `/org/${scope.organizationId}`;
  const view = search.get("view") ?? "board";
  const stage = search.get("stage") ?? "active";
  const tech = search.get("technician") ?? "";
  function update(key: string, value: string) {
    const params = new URLSearchParams(search);
    params.set(key, value);
    router.replace(`${path}?${params}`, { scroll: false });
  }
  const jobs = data.workOrders.filter(
    (w) =>
      !tech ||
      (tech === "unassigned" ? !w.technicianId : w.technicianId === tech),
  );
  const columns = stage === "active" ? statuses.slice(0, 5) : statuses.slice(5);
  const selectedJob = data.workOrders.find((w) => w.id === assignment);
  const dates = [
    ...new Set(jobs.map((w) => w.dueAt?.slice(0, 10) ?? "Undated")),
  ].sort();
  return (
    <>
      <PageHeader
        title="Dispatch board"
        description="Coordinate the work. Keep assignments and due dates in view."
        action={scope.session.role === "dispatcher" && <NewOrder base={base} />}
      />
      <div className="board-toolbar">
        <div className="segmented">
          <button
            className={view === "board" ? "selected" : ""}
            onClick={() => update("view", "board")}
          >
            <Columns3 size={16} />
            Lifecycle board
          </button>
          <button
            className={view === "schedule" ? "selected" : ""}
            onClick={() => update("view", "schedule")}
          >
            <CalendarDays size={16} />
            Due-date schedule
          </button>
        </div>
        <div className="flex gap-2">
          <select
            aria-label="Board technician"
            value={tech}
            onChange={(e) => update("technician", e.target.value)}
          >
            <option value="">All technicians</option>
            <option value="unassigned">Unassigned</option>
            {data.technicians.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </select>
          {view === "board" && (
            <select
              aria-label="Board stages"
              value={stage}
              onChange={(e) => update("stage", e.target.value)}
            >
              <option value="active">Active work</option>
              <option value="finished">Completion & closure</option>
            </select>
          )}
        </div>
      </div>
      <div className="board-note">
        {view === "board"
          ? "Columns reflect recorded lifecycle. Status changes and reassignment are unavailable."
          : "Due-date planning view · dates are deadlines, not appointments or optimized routes."}
      </div>
      {view === "board" ? (
        <div className="board-columns">
          {columns.map((status) => (
            <section className="board-column" key={status}>
              <header>
                <StatusLabel status={status} />
                <span>{jobs.filter((w) => w.status === status).length}</span>
              </header>
              <div>
                {jobs
                  .filter((w) => w.status === status)
                  .map((w) => (
                    <article className="board-job" key={w.id}>
                      <Link href={`${base}/work-orders/${w.id}`}>
                        <span className="reference">
                          {w.reference}
                          <ArrowUpRight size={13} />
                        </span>
                        <h3>{w.title}</h3>
                        <p>{data.sites.find((s) => s.id === w.siteId)?.name}</p>
                      </Link>
                      <DueLabel job={w} />
                      <footer>
                        {w.technicianId ? (
                          <span className="board-assignee">
                            <span className="avatar tiny">
                              {
                                data.technicians.find(
                                  (t) => t.id === w.technicianId,
                                )?.initials
                              }
                            </span>
                            {
                              data.technicians.find(
                                (t) => t.id === w.technicianId,
                              )?.name
                            }
                          </span>
                        ) : scope.session.role === "dispatcher" ? (
                          <button
                            className="text-button"
                            onClick={() => setAssignment(w.id)}
                          >
                            + Assign technician
                          </button>
                        ) : (
                          <span className="muted">Unassigned</span>
                        )}
                      </footer>
                    </article>
                  ))}
                {!jobs.some((w) => w.status === status) && (
                  <p className="column-empty">No work at this stage</p>
                )}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <div className="schedule">
          {dates.map((date) => (
            <section key={date}>
              <h2>{date === "Undated" ? "No due date" : formatDue(date)}</h2>
              <div>
                {jobs
                  .filter((w) => (w.dueAt?.slice(0, 10) ?? "Undated") === date)
                  .map((w) => (
                    <Link
                      key={w.id}
                      className="schedule-job"
                      href={`${base}/work-orders/${w.id}`}
                    >
                      <span className="reference">{w.reference}</span>
                      <strong>{w.title}</strong>
                      <span>
                        {data.technicians.find((t) => t.id === w.technicianId)
                          ?.name ?? "Unassigned"}
                      </span>
                      <StatusLabel status={w.status} />
                    </Link>
                  ))}
              </div>
            </section>
          ))}
          {!dates.length && <Empty title="No due dates to plan" />}
        </div>
      )}
      {selectedJob && (
        <AssignmentDialog
          job={selectedJob}
          onClose={() => setAssignment(null)}
        />
      )}
    </>
  );
}
