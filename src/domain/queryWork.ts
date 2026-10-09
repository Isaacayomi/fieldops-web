import {
  attention,
  dueToday,
  isOverdue,
  isOpen,
  type WorkQuery,
  type WorkspaceData,
} from "./model";
export function queryWork(data: WorkspaceData, q: WorkQuery) {
  let rows = data.workOrders.filter((w) => {
    const site = data.sites.find((s) => s.id === w.siteId);
    const search = `${w.reference} ${w.title} ${site?.name}`.toLowerCase();
    return (
      (!q.search || search.includes(q.search.toLowerCase())) &&
      (!q.status || w.status === q.status) &&
      (!q.technician ||
        (q.technician === "unassigned"
          ? !w.technicianId
          : w.technicianId === q.technician)) &&
      (!q.site || w.siteId === q.site) &&
      (!q.due ||
        (q.due === "open"
          ? isOpen(w)
          : q.due === "overdue"
            ? isOverdue(w)
            : q.due === "today"
              ? dueToday(w)
              : q.due === "attention"
                ? attention(w).length > 0
                : q.due === "undated"
                  ? !w.dueAt
                  : true))
    );
  });
  rows = rows.toSorted((a, b) =>
    q.sort === "reference"
      ? b.reference.localeCompare(a.reference)
      : (a.dueAt ?? "9999").localeCompare(b.dueAt ?? "9999") ||
        a.reference.localeCompare(b.reference),
  );
  const total = rows.length;
  const size = q.pageSize ?? 8;
  const page = Math.max(1, q.page ?? 1);
  return { items: rows.slice((page - 1) * size, page * size), total };
}
