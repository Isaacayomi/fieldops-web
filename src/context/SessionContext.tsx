"use client";

import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useMemo,
  useCallback,
  useRef,
} from "react";
import {
  FieldOpsApiClient,
  type Session,
  type OrganizationMembership,
  type UserRole,
} from "@fieldops/shared";
import { useOrganization } from "./OrganizationContext";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:4001";

export type SessionStatus = "initializing" | "ready" | "syncing" | "error";
export type ActiveRole = UserRole | "unknown";

interface SessionContextType {
  session: Session | null;
  sessionStatus: SessionStatus;
  errorMessage: string | null;
  activeMembership: OrganizationMembership | null;
  activeRole: ActiveRole;
  client: FieldOpsApiClient;
  refreshSession: () => Promise<void>;
}

const SessionContext = createContext<SessionContextType | null>(null);

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const { activeOrgId } = useOrganization();

  // Create single shared API client instance
  const client = useMemo(
    () =>
      new FieldOpsApiClient({
        baseUrl: API_URL,
      }),
    [],
  );

  const [session, setSession] = useState<Session | null>(null);
  const [sessionStatus, setSessionStatus] =
    useState<SessionStatus>("initializing");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Active membership and role derived dynamically from current activeOrgId
  const activeMembership = useMemo(() => {
    if (!session || !activeOrgId) return null;
    return (
      session.memberships.find((m) => m.organizationId === activeOrgId) ?? null
    );
  }, [session, activeOrgId]);

  const activeRole: ActiveRole = activeMembership?.role ?? "unknown";

  // Synchronize client instance immediately during render whenever activeOrgId or session changes
  if (sessionStatus !== "initializing") {
    client.setOrganization(activeOrgId);
    if (session) {
      client.setActor(session.user.id, session.user.name, activeRole);
    } else {
      client.setActor("anonymous", "Unknown User", "unknown");
    }
  }

  // Initial session fetch
  const fetchSession = useCallback(async () => {
    try {
      setErrorMessage(null);
      setSessionStatus("initializing");
      const data = await client.getSession();
      setSession(data);

      // Synchronize headers immediately
      const matchedMembership =
        data.memberships.find((m) => m.organizationId === activeOrgId) ?? null;
      const role = matchedMembership?.role ?? "unknown";

      client.setOrganization(activeOrgId);
      client.setActor(data.user.id, data.user.name, role);
      setSessionStatus("ready");
    } catch (err: any) {
      setErrorMessage(err.message || "Failed to load session");
      client.setOrganization(activeOrgId);
      client.setActor("anonymous", "Unknown User", "unknown");
      setSessionStatus("error");
    }
  }, [client, activeOrgId]);

  useEffect(() => {
    fetchSession();
  }, [fetchSession]);

  // Track org changes after initialization to synchronize headers cleanly
  const prevOrgIdRef = useRef(activeOrgId);
  useEffect(() => {
    if (sessionStatus === "initializing") {
      prevOrgIdRef.current = activeOrgId;
      return;
    }

    if (prevOrgIdRef.current !== activeOrgId) {
      prevOrgIdRef.current = activeOrgId;

      // Enter syncing state to prevent stale queries
      setSessionStatus("syncing");

      // Synchronize headers atomically before state turns ready
      const matchedMembership =
        session?.memberships.find((m) => m.organizationId === activeOrgId) ??
        null;
      const role = matchedMembership?.role ?? "unknown";

      client.setOrganization(activeOrgId);
      if (session) {
        client.setActor(session.user.id, session.user.name, role);
      } else {
        client.setActor("anonymous", "Unknown User", "unknown");
      }

      // Mark ready synchronously in effect so listeners only trigger with updated headers
      setSessionStatus("ready");
    }
  }, [activeOrgId, session, client, sessionStatus]);

  return (
    <SessionContext.Provider
      value={{
        session,
        sessionStatus,
        errorMessage,
        activeMembership,
        activeRole,
        client,
        refreshSession: fetchSession,
      }}
    >
      {children}
    </SessionContext.Provider>
  );
}

export function useSession() {
  const context = useContext(SessionContext);
  if (!context) {
    throw new Error("useSession must be used within a SessionProvider");
  }
  return context;
}
