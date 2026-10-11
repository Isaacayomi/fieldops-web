"use client";
import { useState, type FormEvent } from "react";
import type { WorkOrder } from "@/domain/model";
import { isOpen } from "@/domain/model";
import { useWorkspace } from "@/features/session/WorkspaceProvider";
import { useSession } from "@/features/session/SessionProvider";
import { Dialog, Field } from "@/shared/ui";
export function AssignmentDialog({
  job,
  onClose,
}: {
  job: WorkOrder;
  onClose: () => void;
}) {
  const { data, scope } = useWorkspace();
  const { service } = useSession();
  const [technician, setTechnician] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [operationId] = useState(() => crypto.randomUUID());
  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await service.assign(scope, job.id, technician, job.version, operationId);
      onClose();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog title={`Assign ${job.reference}`} onClose={onClose}>
      <p>
        Choose a technician for this draft. This demo changes its status to
        Assigned; acceptance remains a technician workflow.
      </p>
      <form onSubmit={submit}>
        <Field label="Technician">
          <select
            autoFocus
            required
            value={technician}
            onChange={(e) => setTechnician(e.target.value)}
          >
            <option value="">Choose a technician</option>
            {data.technicians.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name} ·{" "}
                {
                  data.workOrders.filter(
                    (w) => w.technicianId === t.id && isOpen(w),
                  ).length
                }{" "}
                open jobs
              </option>
            ))}
          </select>
        </Field>
        <small>
          Workload counts do not establish availability, skills eligibility, or
          capacity.
        </small>
        {error && (
          <p role="alert" className="error-text">
            {error}
          </p>
        )}
        <div className="dialog-actions">
          <button type="button" onClick={onClose}>
            Cancel
          </button>
          <button className="primary" disabled={busy}>
            {busy ? "Assigning…" : "Confirm demo assignment"}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
