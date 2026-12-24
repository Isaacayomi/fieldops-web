"use client";

import React, {
  Suspense,
  useState,
  useEffect,
  useCallback,
  useMemo,
  useRef,
} from "react";
import dynamic from "next/dynamic";
import { usePathname, useRouter } from "next/navigation";
import { type WorkOrder } from "@fieldops/shared";
import { type ApiHealthState } from "./Sidebar";

// Dashboard-only chrome: keep it out of the landing/auth bundles.
const Sidebar = dynamic(() => import("./Sidebar"), { ssr: false });
import { useOrganization } from "../context/OrganizationContext";
import { useSession } from "../context/SessionContext";

export default function DashboardShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { activeOrgId, setActiveOrgId, searchQuery, setSearchQuery } =
    useOrganization();
  const {
    client,
    session,
    activeMembership,
    activeRole,
    sessionStatus,
    signOut,
  } = useSession();
  const [isSigningOut, setIsSigningOut] = useState(false);
  const displayName = session?.user.name || "";
  const displayRole =
    activeRole !== "unknown"
      ? activeRole.charAt(0).toUpperCase() + activeRole.slice(1)
      : "Dispatcher";
  const displayOrgName =
    activeMembership?.organizationName ??
    (activeOrgId && activeOrgId.length > 0 ? activeOrgId : "Workspace");
  const initials =
    displayName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? "")
      .join("") || "FO";
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [blockedCount, setBlockedCount] = useState(0);
  const [apiHealth, setApiHealth] = useState<ApiHealthState>({
    connected: false,
    latencyMs: null,
    lastChecked: null,
  });

  const hamburgerBtnRef = useRef<HTMLButtonElement>(null);

  // Responsive Breakpoints:
  // - >= 1280px: expanded sidebar default (or user preference)
  // - 1024px - 1279px: compact 68px rail
  // - < 1024px: off-canvas drawer
  useEffect(() => {
    const handleResize = () => {
      const width = window.innerWidth;
      if (width < 1024) {
        setIsCollapsed(false); // Drawer renders full width when open
      } else if (width < 1280) {
        setIsCollapsed(true); // Compact rail
      } else {
        const stored = localStorage.getItem("fieldops_sidebar_collapsed");
        if (stored !== null) {
          setIsCollapsed(stored === "true");
        } else {
          setIsCollapsed(false); // Expanded default on large screens
        }
      }
    };

    handleResize();
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  const toggleCollapse = useCallback(() => {
    setIsCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem("fieldops_sidebar_collapsed", String(next));
      return next;
    });
  }, []);

  const handleCloseMobile = useCallback(() => {
    setIsMobileOpen(false);
    hamburgerBtnRef.current?.focus();
  }, []);

  const handleSignOut = useCallback(async () => {
    if (isSigningOut) return;
    setIsSigningOut(true);
    try {
      await signOut();
    } finally {
      router.replace("/sign-in");
      router.refresh();
      setIsSigningOut(false);
    }
  }, [isSigningOut, router, signOut]);

  // Poll real API health and work-order exception counts
  const checkHealthAndCounts = useCallback(async () => {
    if (sessionStatus !== "ready" || !session) return;
    const start = performance.now();
    try {
      await client.checkHealth();
      const latencyMs = Math.round(performance.now() - start);

      setApiHealth({
        connected: true,
        latencyMs,
        lastChecked: new Date().toISOString(),
      });

      // Fetch work orders strictly scoped to active organization
      const workOrders: WorkOrder[] = await client.listWorkOrders({
        organizationId: activeOrgId,
      });

      const blocked = workOrders.filter(
        (w) => w.blockedState?.isBlocked && w.organizationId === activeOrgId,
      ).length;

      setBlockedCount(blocked);
    } catch (err: any) {
      setApiHealth({
        connected: false,
        latencyMs: null,
        error: err.message,
        lastChecked: new Date().toISOString(),
      });
      setBlockedCount(0);
    }
  }, [client, activeOrgId, sessionStatus, session]);

  useEffect(() => {
    if (sessionStatus !== "ready") return;
    let active = true;
    const run = async () => {
      if (active) await checkHealthAndCounts();
    };
    run();
    const interval = setInterval(run, 5000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [checkHealthAndCounts, sessionStatus]);

  // Read ?view= after mount instead of useSearchParams: the hook forces a
  // client-side-rendering bailout for everything inside the shell, which
  // left the landing page blank in the initial HTML until JS loaded.
  const [viewParam, setViewParam] = useState<string | null>(null);
  useEffect(() => {
    setViewParam(new URLSearchParams(window.location.search).get("view"));
  }, [pathname]);

  const isDashboardView =
    pathname === "/dashboard" ||
    viewParam === "dashboard" ||
    viewParam === "console";

  if (
    !isDashboardView &&
    (pathname === "/" ||
      pathname?.startsWith("/landing") ||
      pathname === "/sign-in" ||
      pathname === "/sign-up")
  ) {
    return <>{children}</>;
  }

  return (
    <div
      style={{
        display: "flex",
        minHeight: "100vh",
        backgroundColor: "var(--color-bg-canvas, #f8f9fa)",
      }}
    >
      {/* Sidebar Navigation */}
      <Suspense fallback={null}>
        <Sidebar
          isCollapsed={isCollapsed}
          onToggleCollapse={toggleCollapse}
          isMobileOpen={isMobileOpen}
          onCloseMobile={handleCloseMobile}
          blockedCount={blockedCount}
          apiHealth={apiHealth}
          activeOrgId={activeOrgId}
          onSelectOrg={(orgId) => {
            setActiveOrgId(orgId);
            client.setOrganization(orgId);
          }}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
        />
      </Suspense>

      {/* Main Content Area */}
      <div
        style={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          minWidth: 0,
        }}
      >
        {/* Top Application Bar */}
        <header
          style={{
            height: "56px",
            backgroundColor: "var(--color-bg-surface, #ffffff)",
            borderBottom: "1px solid var(--color-border-subtle, #e2e8f0)",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "0 24px",
            position: "sticky",
            top: 0,
            zIndex: 30,
          }}
        >
          {/* Left: Hamburger Button (<1024px) + Breadcrumb */}
          <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
            <button
              ref={hamburgerBtnRef}
              type="button"
              onClick={() => setIsMobileOpen(true)}
              aria-label="Open navigation menu"
              aria-expanded={isMobileOpen}
              aria-controls="dashboard-sidebar"
              className="mobile-hamburger-btn"
              style={{
                width: "36px",
                height: "36px",
                display: "none", // Controlled via CSS media query @media (max-width: 1023px)
                alignItems: "center",
                justifyContent: "center",
                borderRadius: "8px",
                color: "var(--color-text-secondary, #475569)",
                border: "1px solid var(--color-border-subtle, #e2e8f0)",
                backgroundColor: "transparent",
              }}
            >
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <line x1="3" y1="12" x2="21" y2="12" />
                <line x1="3" y1="6" x2="21" y2="6" />
                <line x1="3" y1="18" x2="21" y2="18" />
              </svg>
            </button>

            {/* Breadcrumb Hierarchy */}
            <nav
              aria-label="Breadcrumbs"
              style={{ display: "flex", alignItems: "center", gap: "8px" }}
            >
              <span
                style={{
                  fontSize: "13px",
                  fontWeight: 500,
                  color: "var(--color-text-muted, #64748b)",
                }}
              >
                Operations
              </span>
              <span
                style={{
                  fontSize: "13px",
                  color: "var(--color-border-strong, #94a3b8)",
                }}
              >
                /
              </span>
              <span
                style={{
                  fontSize: "13px",
                  fontWeight: 600,
                  color: "var(--color-text-primary, #0f172a)",
                }}
              >
                Work Orders
              </span>
            </nav>
          </div>

          {/* Right: Global User & Session Controls */}
          <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
            <div style={{ textAlign: "right", fontSize: "12px" }}>
              <div
                style={{
                  fontWeight: 600,
                  color: "var(--color-text-primary, #0f172a)",
                }}
              >
                {displayName}
              </div>
              <div style={{ color: "var(--color-text-muted, #64748b)" }}>
                {displayRole} • {displayOrgName}
              </div>
            </div>
            <button
              type="button"
              onClick={handleSignOut}
              disabled={isSigningOut}
              aria-label="Sign out"
              style={{
                minHeight: "34px",
                padding: "0 12px",
                border: "1px solid var(--color-border-subtle, #cbd5e1)",
                borderRadius: "8px",
                backgroundColor: "#ffffff",
                color: "var(--color-text-secondary, #475569)",
                fontSize: "12px",
                fontWeight: 600,
                cursor: isSigningOut ? "wait" : "pointer",
                opacity: isSigningOut ? 0.7 : 1,
              }}
            >
              {isSigningOut ? "Signing out…" : "Sign out"}
            </button>
            <div
              style={{
                width: "32px",
                height: "32px",
                borderRadius: "8px",
                backgroundColor: "var(--color-primary-subtle, #eff6ff)",
                border: "1px solid var(--color-border-subtle, #e2e8f0)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontWeight: 600,
                fontSize: "13px",
                color: "var(--color-primary, #1d4ed8)",
              }}
              title={`${displayName} (${displayRole})`}
            >
              {initials}
            </div>
          </div>
        </header>

        {/* Viewport Content */}
        <main
          className="animate-fade-in"
          style={{
            flex: 1,
            padding: "24px 32px",
            maxWidth: "1440px",
            width: "100%",
            margin: "0 auto",
          }}
        >
          {children}
        </main>
      </div>
    </div>
  );
}
