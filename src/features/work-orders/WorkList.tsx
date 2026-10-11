"use client";
import { useSearchParams, useRouter, usePathname } from "next/navigation";
import { Search, SlidersHorizontal, X } from "lucide-react";
import { useWorkspace } from "@/features/session/WorkspaceProvider";
import { statuses } from "@/domain/model";
import { queryWork } from "@/domain/queryWork";
import { NewOrder, PageHeader } from "@/shared/ui";
import { WorkTable } from "./WorkTable";
export function WorkList() {
  const { data, scope } = useWorkspace();
  const search = useSearchParams();
  const router = useRouter();
  const path = usePathname();
  const base = `/org/${scope.organizationId}`;
  const value = (name: string) => search.get(name) ?? "";
  function update(name: string, v: string) {
    const params = new URLSearchParams(search);
    if (v) params.set(name, v);
    else params.delete(name);
    if (name !== "page") params.delete("page");
    router.replace(`${path}?${params}`, { scroll: false });
  }
  const query = {
    search: value("q"),
    status: value("status"),
    technician: value("technician"),
    site: value("site"),
    due: value("due"),
    sort: value("sort"),
    page: Number(value("page")) || 1,
  };
  const { items, total } = queryWork(data, query);
  const pages = Math.max(1, Math.ceil(total / 8));
  return (
    <>
      <PageHeader
        title="Work orders"
        description="Every job, from first assignment to final sign-off."
        action={scope.session.role === "dispatcher" && <NewOrder base={base} />}
      />
      <div className="list-tabs">
        <span className="selected">
          All work orders <b>{data.workOrders.length}</b>
        </span>
        <span>One connected record of field work</span>
      </div>
      <section className="list-surface">
        <div className="filter-toolbar">
          <label className="search-field">
            <Search size={17} />
            <span className="sr-only">Search work orders</span>
            <input
              placeholder="Search reference, job or site…"
              value={value("q")}
              onChange={(e) => update("q", e.target.value)}
            />
          </label>
          <select
            aria-label="Filter status"
            value={value("status")}
            onChange={(e) => update("status", e.target.value)}
          >
            <option value="">All statuses</option>
            {statuses.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
          <select
            aria-label="Filter technician"
            value={value("technician")}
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
          <select
            aria-label="Filter site"
            value={value("site")}
            onChange={(e) => update("site", e.target.value)}
          >
            <option value="">All sites</option>
            {data.sites.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          <select
            aria-label="Filter due date"
            value={value("due")}
            onChange={(e) => update("due", e.target.value)}
          >
            <option value="">Any due date</option>
            <option value="today">Due today</option>
            <option value="open">Open work</option>
            <option value="overdue">Overdue</option>
            <option value="undated">Undated</option>
            <option value="attention">Needs attention</option>
          </select>
        </div>
        <div className="results-toolbar">
          <span>
            <SlidersHorizontal size={14} />
            {total} matching work orders{" "}
            {search.size > 0 && (
              <button
                className="text-button"
                onClick={() => router.replace(path)}
              >
                Reset filters <X size={13} />
              </button>
            )}
          </span>
          <select
            aria-label="Sort work orders"
            value={value("sort")}
            onChange={(e) => update("sort", e.target.value)}
          >
            <option value="">Due date · earliest first</option>
            <option value="reference">Reference · newest first</option>
          </select>
        </div>
        <WorkTable jobs={items} returnTo={`${path}?${search.toString()}`} />
        <div className="pagination">
          <span>
            {total
              ? `Showing ${(query.page - 1) * 8 + 1}–${Math.min(query.page * 8, total)} of ${total}`
              : "No results"}
          </span>
          <div>
            <button
              disabled={query.page <= 1}
              onClick={() => update("page", String(query.page - 1))}
            >
              Previous
            </button>
            <span>
              Page {query.page} of {pages}
            </span>
            <button
              disabled={query.page >= pages}
              onClick={() => update("page", String(query.page + 1))}
            >
              Next
            </button>
          </div>
        </div>
      </section>
    </>
  );
}
