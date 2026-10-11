"use client";
import { useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import Image from "next/image";
import { Check, ClipboardCheck, ImageOff, ArrowUpRight } from "lucide-react";
import { formatDue, type Evidence } from "@/domain/model";
import { useWorkspace } from "@/features/session/WorkspaceProvider";
import {
  Back,
  Dialog,
  DueLabel,
  Empty,
  PageHeader,
  RecordLink,
  Section,
  StatusLabel,
} from "@/shared/ui";
import { AssignmentDialog } from "./AssignmentDialog";
export function WorkDetail({ id }: { id: string }) {
  const { data, scope } = useWorkspace();
  const [assign, setAssign] = useState(false);
  const [preview, setPreview] = useState<Evidence | null>(null);
  const base = `/org/${scope.organizationId}`;
  const returnTo = useSearchParams().get("returnTo");
  const backHref = returnTo?.startsWith(`${base}/work-orders?`)
    ? returnTo
    : `${base}/work-orders`;
  const w = data.workOrders.find((w) => w.id === id);
  if (!w)
    return (
      <>
        <Back href={backHref} />
        <Empty title="Work order unavailable">
          This record does not exist in your workspace.
        </Empty>
      </>
    );
  const site = data.sites.find((s) => s.id === w.siteId)!;
  const customer = data.customers.find((c) => c.id === site.customerId)!;
  const asset = data.assets.find((a) => a.id === w.assetId)!;
  const technician = data.technicians.find((t) => t.id === w.technicianId);
  const checklist = data.checklists.find((c) => c.id === w.checklistId);
  return (
    <>
      <Back href={backHref} />
      <PageHeader
        eyebrow={`WORK ORDER / ${w.reference}`}
        title={w.title}
        description={`${site.name} · ${customer.name}`}
        action={
          w.status === "Draft" &&
          scope.session.role === "dispatcher" && (
            <button className="primary" onClick={() => setAssign(true)}>
              Assign technician <ArrowUpRight size={16} />
            </button>
          )
        }
      />
      <div className="record-strip">
        <StatusLabel status={w.status} />
        <span>
          Due <DueLabel job={w} />
        </span>
        <span>Created {formatDue(w.createdAt)}</span>
        <span className="muted">Version {w.version} · sample record</span>
      </div>
      {w.exception && (
        <div className="notice warning">
          <strong>{w.exception.kind}</strong>
          <p>{w.exception.message}</p>
        </div>
      )}
      <div className="detail-grid">
        <div>
          <Section title="Work instructions">
            <p className="instructions">{w.instructions}</p>
          </Section>
          <Section
            title="Checklist"
            action={
              <span className="muted">
                {checklist?.title} · v{checklist?.version}
              </span>
            }
          >
            <p className="section-intro">
              Read-only technician responses · sample requirements
            </p>
            {checklist?.items.map((item) => {
              const answer = w.responses[item.id];
              return (
                <div className="checklist-row" key={item.id}>
                  <span
                    className={`check-box ${answer !== undefined ? "checked" : ""}`}
                  >
                    {answer !== undefined && <Check size={14} />}
                  </span>
                  <div>
                    <strong>{item.label}</strong>
                    <small>
                      {item.type}
                      {item.required
                        ? " · Required in this sample"
                        : " · Optional"}
                    </small>
                  </div>
                  <span>
                    {answer === undefined ? (
                      <span className="muted">Not recorded</span>
                    ) : typeof answer === "boolean" ? (
                      answer ? (
                        "Yes"
                      ) : (
                        "No"
                      )
                    ) : (
                      `${answer}${item.unit ? ` ${item.unit}` : ""}`
                    )}
                  </span>
                </div>
              );
            })}
          </Section>
          <Section
            title="Evidence"
            action={<span className="muted">Before / after</span>}
          >
            <p className="section-intro">
              Sample media only. Uploads and mobile files are not connected.
            </p>
            {w.evidence.length ? (
              <div className="evidence-grid">
                {w.evidence.map((e) => (
                  <button
                    className="evidence-tile"
                    key={e.id}
                    onClick={() => setPreview(e)}
                  >
                    {e.available ? (
                      <div className="evidence-drawing">
                        <Image
                          width={640}
                          height={360}
                          src="/brand/pump-evidence.svg"
                          alt="Illustrative sample of pump equipment"
                        />
                      </div>
                    ) : (
                      <div className="evidence-drawing">
                        <ImageOff size={32} />
                        <span>Media unavailable</span>
                      </div>
                    )}
                    <strong>{e.context}</strong>
                    <small>{e.caption}</small>
                  </button>
                ))}
              </div>
            ) : (
              <Empty title="No evidence recorded">
                Before and after files will appear here when connected.
              </Empty>
            )}
          </Section>
          <Section title="Customer acknowledgement">
            <div className="acknowledgement">
              <ClipboardCheck size={22} />
              <div>
                <strong>
                  {w.acknowledgement
                    ? "Sample acknowledgement"
                    : "Not recorded"}
                </strong>
                <p>
                  {w.acknowledgement ??
                    "Acknowledgement is captured on the technician device. No confirmation or signature waiver is available here."}
                </p>
              </div>
            </div>
          </Section>
          <Section
            title="Activity"
            action={<span className="muted">Sample history</span>}
          >
            <ol className="timeline">
              {w.activity.toReversed().map((event) => (
                <li key={event.id}>
                  <span className="timeline-dot" />
                  <div>
                    <strong>{event.message}</strong>
                    <small>
                      {event.actor} · {event.source} event
                    </small>
                  </div>
                  <time>{formatDue(event.at)}</time>
                </li>
              ))}
            </ol>
          </Section>
        </div>
        <aside>
          <Section title="Assignment">
            {technician ? (
              <>
                <div className="person-heading">
                  <span className="avatar">{technician.initials}</span>
                  <div>
                    <strong>{technician.name}</strong>
                    <small>{technician.specialty}</small>
                  </div>
                </div>
                <RecordLink href={`${base}/technicians/${technician.id}`}>
                  View technician
                </RecordLink>
              </>
            ) : (
              <p className="instructions">
                Unassigned draft. A dispatcher can assign this job.
              </p>
            )}
            <p className="footnote">
              Reassignment and lifecycle overrides are deferred.
            </p>
          </Section>
          <Section title="Customer & site">
            <dl className="metadata">
              <dt>Customer</dt>
              <dd>
                <Link href={`${base}/customers/${customer.id}`}>
                  {customer.name}
                </Link>
              </dd>
              <dt>Site</dt>
              <dd>
                <Link href={`${base}/sites/${site.id}`}>{site.name}</Link>
              </dd>
              <dt>Address</dt>
              <dd>{site.address}</dd>
              <dt>Site contact</dt>
              <dd>{site.contact}</dd>
            </dl>
          </Section>
          <Section title="Asset">
            <dl className="metadata">
              <dt>Equipment reference</dt>
              <dd>{asset.reference}</dd>
              <dt>Equipment</dt>
              <dd>
                <Link href={`${base}/assets/${asset.id}`}>{asset.name}</Link>
              </dd>
              <dt>Model</dt>
              <dd>{asset.model}</dd>
            </dl>
          </Section>
          <div className="notice">
            <strong>Execution stays in the field</strong>
            <p>
              Checklist edits, camera capture, completion, and acknowledgement
              belong to the mobile workflow.
            </p>
          </div>
        </aside>
      </div>
      {assign && <AssignmentDialog job={w} onClose={() => setAssign(false)} />}
      {preview && (
        <Dialog
          title={`${preview.context} evidence`}
          onClose={() => setPreview(null)}
        >
          {preview.available ? (
            <Image
              width={640}
              height={360}
              className="preview-image"
              src="/brand/pump-evidence.svg"
              alt={preview.caption}
            />
          ) : (
            <Empty title="Sample media unavailable">
              Real upload retry is deferred until backend integration.
            </Empty>
          )}
          <p>{preview.caption}</p>
          <small>Illustrative sample; this is not proof of real work.</small>
        </Dialog>
      )}
    </>
  );
}
