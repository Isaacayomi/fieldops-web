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
  BackendApiClient,
  createLiveClientAdapter,
  FieldOpsApiClient,
  type Session,
  type OrganizationMembership,
  type UserRole,
} from "@fieldops/shared";
import { useOrganization } from "./OrganizationContext";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:4001";
const BACKEND_API_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000";

export type SessionStatus = "initializing" | "ready" | "syncing" | "error";
export type ActiveRole = UserRole | "unknown";

interface SessionContextType {
  session: Session | null;
  sessionStatus: SessionStatus;
  errorMessage: string | null;
  activeMembership: OrganizationMembership | null;
  activeRole: ActiveRole;
  client: FieldOpsApiClient;
  backendClient: BackendApiClient;
  refreshSession: () => Promise<void>;
  signOut: () => Promise<void>;
}

const SessionContext = createContext<SessionContextType | null>(null);

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const { activeOrgId } = useOrganization();

  // Create single shared API client instances
  const mockClient = useMemo(
    () =>
      new FieldOpsApiClient({
        baseUrl: API_URL,
      }),
    [],
  );

  const backendClient = useMemo(
    () =>
      new BackendApiClient({
        baseUrl: BACKEND_API_URL,
      }),
    [],
  );

  const liveClient = useMemo(
    () => createLiveClientAdapter(backendClient),
    [backendClient],
  );

  const client = backendClient.hasAccessToken() ? liveClient : mockClient;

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

      let data: Session;
      if (backendClient.hasAccessToken()) {
        const me = await backendClient.getMe();
        const memberships: OrganizationMembership[] = me.memberships.map(
          (m) => ({
            organizationId: m.organizationId,
            organizationName: m.organizationName,
            timezone: "UTC",
            role: m.role.toLowerCase() as UserRole,
          }),
        );
        const resolvedOrgId =
          memberships.find((m) => m.organizationId === activeOrgId)
            ?.organizationId ??
          memberships[0]?.organizationId ??
          null;
        backendClient.setOrganizationId(resolvedOrgId);
        data = {
          user: {
            id: me.user.id,
            name: `${me.user.firstName} ${me.user.lastName}`.trim(),
            email: me.user.email,
          },
          memberships,
          activeOrganizationId: resolvedOrgId,
        };
      } else if (process.env.NEXT_PUBLIC_USE_MOCK === "true") {
        data = await client.getSession();
      } else {
        setSession(null);
        setSessionStatus("ready");
        return;
      }

      setSession(data);

      // Synchronize headers immediately
      const matchedMembership =
        data.memberships.find((m) => m.organizationId === activeOrgId) ?? null;
      const role = matchedMembership?.role ?? "unknown";
      client.setOrganization(activeOrgId);
      backendClient.setOrganizationId(activeOrgId);
      client.setActor(data.user.id, data.user.name, role);
      setSessionStatus("ready");
    } catch (err: any) {
      setErrorMessage(err.message || "Failed to load session");
      client.setOrganization(activeOrgId);
      client.setActor("anonymous", "Unknown User", "unknown");
      setSessionStatus("error");
    }
  }, [client, backendClient, activeOrgId]);

  const signOut = useCallback(async () => {
    await backendClient.logout();
    setSession(null);
  }, [backendClient]);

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
        backendClient,
        refreshSession: fetchSession,
        signOut,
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
