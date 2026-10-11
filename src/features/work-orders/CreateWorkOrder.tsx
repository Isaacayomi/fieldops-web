"use client";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { useSession } from "@/features/session/SessionProvider";
import { useWorkspace } from "@/features/session/WorkspaceProvider";
import { Back, Empty, Field, PageHeader, Section } from "@/shared/ui";
import { useUnsavedGuard } from "@/shared/ui/useUnsavedGuard";
export function CreateWorkOrder() {
  const { data, scope } = useWorkspace();
  const { service } = useSession();
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [instructions, setInstructions] = useState("");
  const [siteId, setSite] = useState("");
  const [assetId, setAsset] = useState("");
  const [checklistId, setChecklist] = useState("");
  const [dueAt, setDue] = useState("");
  const [review, setReview] = useState(false);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");
  const [operationId] = useState(() => crypto.randomUUID());
  useUnsavedGuard(!saved && !!(title || instructions || siteId || dueAt));
  const base = `/org/${scope.organizationId}`;
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!review) {
      setReview(true);
      return;
    }
    setBusy(true);
    setError("");
    try {
      const job = await service.createDraft(scope, {
        title,
        instructions,
        siteId,
        assetId,
        checklistId,
        dueAt: dueAt || null,
        operationId,
      });
      setSaved(true);
      router.push(`${base}/work-orders/${job.id}`);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  if (scope.session.role !== "dispatcher")
    return (
      <Empty title="Dispatcher access required">
        The manager demo is read-only. Switch accounts to create work orders.
      </Empty>
    );
  return (
    <>
      <Back href={`${base}/work-orders`} />
      <PageHeader
        title="Create work order"
        description="Give your team a clear, connected record of the work to do."
      />
      <div className="form-layout">
        <form onSubmit={submit} className="creation-form">
          <Section title={review ? "Review your draft" : "01 / Work details"}>
            {review ? (
              <dl className="review-list">
                <dt>Title</dt>
                <dd>{title}</dd>
                <dt>Instructions</dt>
                <dd>{instructions}</dd>
                <dt>Site</dt>
                <dd>{data.sites.find((s) => s.id === siteId)?.name}</dd>
                <dt>Asset</dt>
                <dd>{data.assets.find((a) => a.id === assetId)?.name}</dd>
                <dt>Checklist</dt>
                <dd>
                  {data.checklists.find((c) => c.id === checklistId)?.title}
                </dd>
                <dt>Due date</dt>
                <dd>{dueAt || "Not set"} · date only, Africa/Lagos</dd>
              </dl>
            ) : (
              <>
                <Field
                  label="Job title"
                  hint="A short, specific description of the work."
                >
                  <input
                    autoFocus
                    required
                    maxLength={120}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Inspect circulation pump leakage"
                  />
                </Field>
                <Field label="Work instructions">
                  <textarea
                    required
                    maxLength={2000}
                    rows={5}
                    value={instructions}
                    onChange={(e) => setInstructions(e.target.value)}
                    placeholder="Describe the task, observations needed, and any important precautions."
                  />
                </Field>
              </>
            )}
          </Section>
          {!review && (
            <Section title="02 / Place & equipment">
              <div className="form-columns">
                <Field label="Site">
                  <select
                    required
                    value={siteId}
                    onChange={(e) => {
                      setSite(e.target.value);
                      setAsset("");
                    }}
                  >
                    <option value="">Select a site</option>
                    {data.sites.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ·{" "}
                        {
                          data.customers.find((c) => c.id === s.customerId)
                            ?.name
                        }
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Asset at this site">
                  <select
                    required
                    disabled={!siteId}
                    value={assetId}
                    onChange={(e) => setAsset(e.target.value)}
                  >
                    <option value="">Select an asset</option>
                    {data.assets
                      .filter((a) => a.siteId === siteId)
                      .map((a) => (
                        <option key={a.id} value={a.id}>
                          {a.reference} · {a.name}
                        </option>
                      ))}
                  </select>
                </Field>
                <Field label="Checklist">
                  <select
                    required
                    value={checklistId}
                    onChange={(e) => setChecklist(e.target.value)}
                  >
                    <option value="">Select a checklist</option>
                    {data.checklists.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.title} · v{c.version}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field
                  label="Due date (optional)"
                  hint="Date only · Africa/Lagos. This is not a scheduled visit."
                >
                  <input
                    type="date"
                    value={dueAt}
                    onChange={(e) => setDue(e.target.value)}
                  />
                </Field>
              </div>
            </Section>
          )}
          {error && (
            <p role="alert" className="error-text">
              {error}
            </p>
          )}
          <div className="form-actions">
            {review ? (
              <button type="button" onClick={() => setReview(false)}>
                Back to editing
              </button>
            ) : (
              <span className="muted">
                Saved as Draft · no technician assigned
              </span>
            )}
            <button className="primary" disabled={busy || !data.sites.length}>
              {busy
                ? "Creating…"
                : review
                  ? "Create demo draft"
                  : "Review draft"}
              <ArrowRight size={16} />
            </button>
          </div>
        </form>
        <aside>
          <div className="notice">
            <strong>A clear handoff starts here</strong>
            <p>
              Create the draft first, then choose a technician from the
              work-order details.
            </p>
          </div>
          <div className="notice">
            <strong>Session-only demo</strong>
            <p>
              Drafts and assignments are shared across this dashboard.
              Refreshing or signing out resets all changes.
            </p>
            <p>No notification is sent to the mobile application.</p>
          </div>
          {!data.sites.length && (
            <Empty title="No sites configured">
              Use Delta Plant Services to explore draft creation.
            </Empty>
          )}
        </aside>
      </div>
    </>
  );
}
