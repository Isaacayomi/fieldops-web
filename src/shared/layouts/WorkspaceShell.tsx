"use client";
import Link from "next/link";
import { attention } from "@/domain/model";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import {
  LayoutDashboard,
  ClipboardList,
  Columns3,
  Users,
  Building2,
  MapPin,
  Box,
  TriangleAlert,
  ChartNoAxesCombined,
  Settings,
  ChevronDown,
  Menu,
  LogOut,
  ArrowUpRight,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useWorkspace } from "@/features/session/WorkspaceProvider";
import { useSession } from "@/features/session/SessionProvider";
import { Dialog } from "@/shared/ui";
const groups: { title: string; items: [string, string, LucideIcon][] }[] = [
  {
    title: "OPERATIONS",
    items: [
      ["overview", "Overview", LayoutDashboard],
      ["work-orders", "Work orders", ClipboardList],
      ["board", "Dispatch board", Columns3],
      ["exceptions", "Attention queue", TriangleAlert],
    ],
  },
  {
    title: "PEOPLE & PLACES",
    items: [
      ["technicians", "Technicians", Users],
      ["customers", "Customers", Building2],
      ["sites", "Sites", MapPin],
      ["assets", "Assets", Box],
    ],
  },
  {
    title: "WORKSPACE",
    items: [
      ["reports", "Reports", ChartNoAxesCombined],
      ["settings", "Settings", Settings],
    ],
  },
];
export function WorkspaceShell({ children }: { children: ReactNode }) {
  const { data, scope, error, refresh } = useWorkspace();
  const { signOut, setMode } = useSession();
  const path = usePathname();
  const router = useRouter();
  const [mobile, setMobile] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const base = `/org/${scope.organizationId}`;
  const org = data.organizations.find((o) => o.id === scope.organizationId)!;
  return (
    <div className="workspace">
      <a className="skip" href="#main">
        Skip to content
      </a>
      <aside className={`sidebar ${mobile ? "open" : ""}`}>
        <Link className="brand" href={`${base}/overview`}>
          <Image src="/brand/fieldops-mark.svg" width={26} height={32} alt="" />
          <span>
            FieldOps<span className="brand-sub">FIELD SERVICE OPERATIONS</span>
          </span>
        </Link>
        <Link
          className="org-switch"
          href="/organizations"
          onClick={() => setMobile(false)}
        >
          <span className="org-monogram">
            {org.name
              .split(" ")
              .map((n) => n[0])
              .slice(0, 2)
              .join("")}
          </span>
          <span>
            {org.name}
            <small>Organization workspace</small>
          </span>
          <ChevronDown size={14} />
        </Link>
        <nav aria-label="Main navigation">
          {groups.map((g) => (
            <div className="nav-group" key={g.title}>
              <div className="nav-heading">{g.title}</div>
              {g.items
                .filter(
                  ([id]) =>
                    id !== "reports" || scope.session.role === "manager",
                )
                .map(([id, label, Icon]) => (
                  <Link
                    key={id}
                    href={`${base}/${id}`}
                    onClick={() => setMobile(false)}
                    className={`nav-item ${path.startsWith(`${base}/${id}`) ? "active" : ""}`}
                    aria-current={
                      path.startsWith(`${base}/${id}`) ? "page" : undefined
                    }
                  >
                    <Icon size={18} />
                    <span>{label}</span>
                    {id === "exceptions" &&
                      data.workOrders.some((w) => attention(w).length) && (
                        <span className="nav-count">
                          {
                            data.workOrders.filter((w) => attention(w).length)
                              .length
                          }
                        </span>
                      )}
                  </Link>
                ))}
            </div>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="demo-tag">
            <span />
            FRONTEND PROTOTYPE
          </div>
          <p>
            Connected workflows.
            <br />
            Simulated services.
          </p>
          <div className="identity">
            <span className="avatar">
              {scope.session.name
                .split(" ")
                .map((n) => n[0])
                .join("")}
            </span>
            <Link href={`${base}/settings`}>
              <strong>{scope.session.name}</strong>
              <small>{scope.session.role}</small>
            </Link>
            <button
              className="icon-button"
              aria-label="Sign out"
              onClick={() => setConfirm(true)}
            >
              <LogOut size={17} />
            </button>
          </div>
        </div>
      </aside>
      <div className="workspace-body">
        <header className="topbar">
          <div className="flex items-center gap-3">
            <button
              className="icon-button mobile-menu"
              aria-label="Toggle navigation"
              aria-expanded={mobile}
              onClick={() => setMobile(!mobile)}
            >
              <Menu size={20} />
            </button>
            <span className="topbar-breadcrumb">
              Workspace <span>/</span>{" "}
              <strong>
                {groups
                  .flatMap((g) => g.items)
                  .find(([id]) => path.includes(`/${id}`))?.[1] ?? "Record"}
              </strong>
            </span>
          </div>
          <div className="topbar-right">
            <span className="connection-dot" />
            Demo workspace <span className="vertical-rule" />
            <span>Sun, 11 Oct 2026</span>
            <span className="timezone">WAT</span>
          </div>
        </header>
        <div className="demo-strip">
          <span>
            <strong>DEMO</strong> Linked sample data · changes last until
            refresh or sign-out.
          </span>
          <Link href={`${base}/settings`}>
            Preview controls <ArrowUpRight size={12} />
          </Link>
        </div>
        {error && (
          <div className="error-banner" role="alert">
            {error} Showing the last in-memory snapshot.{" "}
            <button
              onClick={() => {
                setMode("normal");
                refresh();
              }}
            >
              Restore normal mode
            </button>
          </div>
        )}
        <main id="main" className="main-content">
          {children}
        </main>
        <footer className="workspace-footer">
          <span>
            FIELDOPS <span> / </span> FIELD OPERATIONS, SIMPLIFIED.
          </span>
          <span>Sample clock · Africa/Lagos · No live device connection</span>
        </footer>
      </div>
      {confirm && (
        <Dialog title="Sign out of demo?" onClose={() => setConfirm(false)}>
          <p>
            Created work orders and assignments will be cleared. No real
            operational data is affected.
          </p>
          <div className="dialog-actions">
            <button onClick={() => setConfirm(false)}>Stay signed in</button>
            <button
              className="primary"
              onClick={() => {
                signOut();
                router.push("/sign-in");
              }}
            >
              Sign out
            </button>
          </div>
        </Dialog>
      )}
    </div>
  );
}
