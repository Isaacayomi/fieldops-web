"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "@/features/session/SessionProvider";
import { useWorkspace } from "@/features/session/WorkspaceProvider";
import { Dialog, PageHeader, Section } from "@/shared/ui";
export function Settings() {
  const { scope, data } = useWorkspace();
  const { service, signOut, mode, setMode } = useSession();
  const router = useRouter();
  const [confirm, setConfirm] = useState<"reset" | "sign-out" | null>(null);
  const [message, setMessage] = useState("");
  const org = data.organizations.find((o) => o.id === scope.organizationId)!;
  return (
    <>
      <PageHeader
        eyebrow="WORKSPACE"
        title="Workspace settings"
        description="Your organization, your account, and the limits of this demo."
      />
      <div className="settings-grid">
        <Section title="Organization">
          <dl className="metadata">
            <dt>Workspace</dt>
            <dd>{org.name}</dd>
            <dt>Timezone</dt>
            <dd>{org.timezone}</dd>
            <dt>Sample date</dt>
            <dd>11 October 2026, 08:00 WAT</dd>
            <dt>Membership</dt>
            <dd>{scope.session.role} · demo capability policy</dd>
          </dl>
          <Link className="button" href="/organizations">
            Switch organization
          </Link>
        </Section>
        <Section title="Your account">
          <dl className="metadata">
            <dt>Name</dt>
            <dd>{scope.session.name}</dd>
            <dt>Fictional email</dt>
            <dd>{scope.session.email}</dd>
            <dt>Session</dt>
            <dd>In memory · resets on browser refresh</dd>
          </dl>
          <button onClick={() => setConfirm("sign-out")}>Sign out</button>
        </Section>
        <Section title="Preview controls">
          <p>
            Simulate unavailable reads and commands. Existing dashboard data
            stays visible as an in-memory snapshot.
          </p>
          <div className="segmented">
            {["normal", "offline", "error"].map((value) => (
              <button
                key={value}
                aria-pressed={mode === value}
                className={mode === value ? "selected" : ""}
                onClick={() => {
                  setMode(value as "normal" | "offline" | "error");
                  setMessage(
                    `${value} preview selected. No actual network setting changed.`,
                  );
                }}
              >
                {value === "normal"
                  ? "Normal"
                  : value === "offline"
                    ? "Offline preview"
                    : "Failure preview"}
              </button>
            ))}
          </div>
          <p role="status">{message}</p>
          <button onClick={() => setConfirm("reset")}>
            Reset all demo data
          </button>
        </Section>
        <Section title="Not connected yet">
          <ul className="deferred-list">
            <li>
              Backend authentication, invitations, and server-enforced
              permissions
            </li>
            <li>
              Live mobile status, push alerts, file uploads, and durable
              synchronization
            </li>
            <li>
              Lifecycle overrides, reassignment, cancellation, and exception
              recovery
            </li>
            <li>SLA policy, capacity planning, and complete audit history</li>
          </ul>
          <small>Appearance follows the approved FieldOps light theme.</small>
        </Section>
      </div>
      {confirm && (
        <Dialog
          title={confirm === "reset" ? "Reset all demo data?" : "Sign out?"}
          onClose={() => setConfirm(null)}
        >
          <p>
            All created drafts and assignments will be cleared across
            organizations. Source fixtures and the mobile app are unaffected.
          </p>
          <div className="dialog-actions">
            <button onClick={() => setConfirm(null)}>Cancel</button>
            <button
              className="primary"
              onClick={() => {
                if (confirm === "reset") {
                  service.reset();
                  setMode("normal");
                  setMessage("Sample data restored.");
                  setConfirm(null);
                } else {
                  signOut();
                  router.push("/sign-in");
                }
              }}
            >
              {confirm === "reset" ? "Reset demo" : "Sign out"}
            </button>
          </div>
        </Dialog>
      )}
    </>
  );
}
