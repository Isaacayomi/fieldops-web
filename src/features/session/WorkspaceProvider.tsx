"use client";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import Link from "next/link";
import type { Scope, WorkspaceData } from "@/domain/model";
import { useSession } from "./SessionProvider";
const WorkspaceContext = createContext<{
  data: WorkspaceData;
  scope: Scope;
  refresh: () => void;
  error: string;
} | null>(null);
export function WorkspaceProvider({
  organizationId,
  children,
}: {
  organizationId: string;
  children: ReactNode;
}) {
  const { session, service, setMode } = useSession();
  const [result, setResult] = useState<{
    data: WorkspaceData | null;
    error: string;
    scopeId: string;
  }>({ data: null, error: "", scopeId: "" });
  const [revision, setRevision] = useState(0);
  const refresh = useCallback(() => setRevision((r) => r + 1), []);
  useEffect(() => service.subscribe(refresh), [service, refresh]);
  useEffect(() => {
    let alive = true;
    if (session)
      service
        .getWorkspace({ session, organizationId })
        .then((data) => {
          if (alive) setResult({ data, error: "", scopeId: organizationId });
        })
        .catch((e: Error) => {
          if (alive)
            setResult((old) => ({
              ...old,
              error: e.message,
              scopeId: organizationId,
            }));
        });
    return () => {
      alive = false;
    };
  }, [session, service, organizationId, revision]);
  if (!session)
    return (
      <main className="entry">
        <h1>Sign in to your workspace</h1>
        <p>Demo sessions reset on refresh.</p>
        <Link className="button primary" href="/sign-in">
          Sign in
        </Link>
      </main>
    );
  if (!session.organizationIds.includes(organizationId))
    return (
      <main className="entry">
        <h1>Workspace unavailable</h1>
        <Link href="/organizations">Choose a workspace</Link>
      </main>
    );
  if (!result.data || result.scopeId !== organizationId)
    return (
      <main className="entry">
        <h1>{result.error ? "Workspace unavailable" : "Loading workspace…"}</h1>
        {result.error && (
          <>
            <p role="alert">{result.error}</p>
            <button onClick={refresh}>Retry</button>
            <button onClick={() => setMode("normal")}>
              Restore normal preview
            </button>
            <Link href="/organizations">Back to workspaces</Link>
          </>
        )}
      </main>
    );
  return (
    <WorkspaceContext
      value={{
        data: result.data,
        scope: { session, organizationId },
        refresh,
        error: result.error,
      }}
    >
      {children}
    </WorkspaceContext>
  );
}
export function useWorkspace() {
  const context = useContext(WorkspaceContext);
  if (!context) throw new Error("Missing workspace");
  return context;
}
