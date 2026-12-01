"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useSession } from "../context/SessionContext";

export interface ApiHealthState {
  connected: boolean;
  latencyMs: number | null;
  error?: string;
  lastChecked: string | null;
}

export interface SidebarProps {
  isCollapsed: boolean;
  onToggleCollapse: () => void;
  isMobileOpen: boolean;
  onCloseMobile: () => void;
  blockedCount: number;
  apiHealth: ApiHealthState;
  activeOrgId: string;
  onSelectOrg: (orgId: string) => void;
  searchQuery?: string;
  onSearchChange?: (query: string) => void;
  activeSubView?: "all" | "blocked" | "unassigned";
  onSelectSubView?: (view: "all" | "blocked" | "unassigned") => void;
}

const DEFAULT_ORGANIZATIONS = [
  { id: "org-delta", name: "Delta Plant Services", location: "Lagos, NG" },
  { id: "org-coast", name: "Coast Facilities", location: "Port Harcourt, NG" },
];

export default function Sidebar({
  isCollapsed,
  onToggleCollapse,
  isMobileOpen,
  onCloseMobile,
  blockedCount,
  apiHealth,
  activeOrgId,
  onSelectOrg,
  searchQuery = "",
  onSearchChange,
  activeSubView = "all",
  onSelectSubView,
}: SidebarProps) {
  const [showOrgDropdown, setShowOrgDropdown] = useState(false);
  const [isWorkOrdersOpen, setIsWorkOrdersOpen] = useState(true);
  const [focusedTooltip, setFocusedTooltip] = useState<string | null>(null);
  const [activeDropdownIndex, setActiveDropdownIndex] = useState(0);

  const searchParams = useSearchParams();
  const currentTriage = searchParams?.get("triage");
  const effectiveSubView =
    currentTriage === "blocked"
      ? "blocked"
      : currentTriage === "unassigned"
        ? "unassigned"
        : activeSubView || "all";

  const dropdownRef = useRef<HTMLDivElement>(null);
  const orgButtonRef = useRef<HTMLButtonElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const optionRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const { session } = useSession();
  const organizations =
    session?.memberships && session.memberships.length > 0
      ? session.memberships.map((m) => ({
          id: m.organizationId,
          name: m.organizationName,
          location: m.role.charAt(0).toUpperCase() + m.role.slice(1),
        }))
      : DEFAULT_ORGANIZATIONS;

  const currentOrg =
    organizations.find((o) => o.id === activeOrgId) || organizations[0]!;

  // Handle Escape key and outside click
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (showOrgDropdown) {
          setShowOrgDropdown(false);
          orgButtonRef.current?.focus();
        }
        if (focusedTooltip) {
          setFocusedTooltip(null);
        }
        if (isMobileOpen) {
          onCloseMobile();
        }
      }
    };

    const handleClickOutside = (e: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(e.target as Node)
      ) {
        setShowOrgDropdown(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [showOrgDropdown, focusedTooltip, isMobileOpen, onCloseMobile]);

  const handleDropdownKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      const nextIndex = (activeDropdownIndex + 1) % organizations.length;
      setActiveDropdownIndex(nextIndex);
      optionRefs.current[nextIndex]?.focus();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      const prevIndex =
        (activeDropdownIndex - 1 + organizations.length) % organizations.length;
      setActiveDropdownIndex(prevIndex);
      optionRefs.current[prevIndex]?.focus();
    }
  };

  const sidebarWidth = isCollapsed ? 68 : 256;

  return (
    <>
      {/* Backdrop for off-canvas drawer on viewports < 1024px */}
      {isMobileOpen && (
        <div
          onClick={onCloseMobile}
          aria-hidden="true"
          style={{
            position: "fixed",
            inset: 0,
            backgroundColor: "rgba(15, 23, 42, 0.4)",
            backdropFilter: "blur(2px)",
            zIndex: 40,
            display: "block",
          }}
        />
      )}

      {/* Inset Floating Card Sidebar (Behance Floating Card Architecture) */}
      <aside
        id="dashboard-sidebar"
        aria-label="Main Navigation"
        className={`sidebar-root ${isMobileOpen ? "mobile-open" : ""}`}
        style={{
          width: `${sidebarWidth}px`,
          minWidth: `${sidebarWidth}px`,
          backgroundColor: "#ffffff",
          borderRadius: "20px",
          border: "1px solid #e2e8f0",
          boxShadow:
            "0 4px 16px -2px rgba(15, 23, 42, 0.05), 0 2px 4px -1px rgba(15, 23, 42, 0.03)",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          height: "calc(100vh - 32px)",
          margin: "16px 0 16px 16px",
          position: "sticky",
          top: "16px",
          zIndex: 45,
          transition: "width 200ms cubic-bezier(0.2, 0, 0, 1)",
          overflowX: "hidden",
          padding: isCollapsed ? "16px 8px" : "18px 14px",
        }}
      >
        {/* Top: Header, Search, Navigation */}
        <div style={{ display: "flex", flexDirection: "column", gap: "14px" }}>
          {/* Header Row: Brand Avatar + Org Name + Chevrons Toggle */}
          <div
            ref={dropdownRef}
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: isCollapsed ? "center" : "space-between",
              position: "relative",
              paddingBottom: isCollapsed ? "12px" : "6px",
              borderBottom: isCollapsed ? "1px solid #f1f3f5" : "none",
            }}
          >
            {isCollapsed ? (
              // Collapsed Header: Brand Mark + Below: Expand Toggle
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: "12px",
                }}
              >
                <div
                  style={{
                    width: "36px",
                    height: "36px",
                    borderRadius: "10px",
                    backgroundColor: "var(--color-primary, #1d4ed8)",
                    color: "#ffffff",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    fontWeight: 700,
                    fontSize: "15px",
                    boxShadow: "0 2px 4px rgba(29, 78, 216, 0.25)",
                  }}
                  title={currentOrg.name}
                >
                  F
                </div>

                {/* Double Chevron Expand Toggle */}
                <button
                  type="button"
                  onClick={onToggleCollapse}
                  aria-label="Expand sidebar"
                  onFocus={() => setFocusedTooltip("toggle-expand")}
                  onBlur={() => setFocusedTooltip(null)}
                  onMouseEnter={() => setFocusedTooltip("toggle-expand")}
                  onMouseLeave={() => setFocusedTooltip(null)}
                  style={{
                    width: "36px",
                    height: "36px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    borderRadius: "8px",
                    color: "var(--color-text-secondary, #475569)",
                    backgroundColor: "#f8f9fa",
                    border: "1px solid #e2e8f0",
                    transition: "all 120ms ease",
                    position: "relative",
                  }}
                >
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <polyline points="13 17 18 12 13 7" />
                    <polyline points="6 17 11 12 6 7" />
                  </svg>

                  {focusedTooltip === "toggle-expand" && (
                    <div
                      role="tooltip"
                      style={{
                        position: "absolute",
                        left: "46px",
                        top: "4px",
                        backgroundColor: "#0f172a",
                        color: "#ffffff",
                        borderRadius: "6px",
                        padding: "4px 10px",
                        fontSize: "12px",
                        fontWeight: 600,
                        whiteSpace: "nowrap",
                        boxShadow: "0 4px 6px -1px rgba(0, 0, 0, 0.2)",
                        zIndex: 60,
                        pointerEvents: "none",
                      }}
                    >
                      Expand
                    </div>
                  )}
                </button>
              </div>
            ) : (
              // Expanded Header: Brand Mark + Org Title + Double Chevron Collapse Toggle
              <>
                <button
                  ref={orgButtonRef}
                  type="button"
                  onClick={() => setShowOrgDropdown(!showOrgDropdown)}
                  aria-expanded={showOrgDropdown}
                  aria-haspopup="listbox"
                  aria-label={`Switch organization. Current: ${currentOrg.name}`}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "10px",
                    textAlign: "left",
                    padding: "4px 6px",
                    borderRadius: "8px",
                    maxWidth: "180px",
                    backgroundColor: showOrgDropdown
                      ? "#f1f3f5"
                      : "transparent",
                    transition: "background-color 120ms ease",
                  }}
                >
                  <div
                    style={{
                      width: "32px",
                      height: "32px",
                      minWidth: "32px",
                      borderRadius: "8px",
                      backgroundColor: "var(--color-primary, #1d4ed8)",
                      color: "#ffffff",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontWeight: 700,
                      fontSize: "14px",
                      boxShadow: "0 2px 4px rgba(29, 78, 216, 0.25)",
                    }}
                  >
                    F
                  </div>
                  <div style={{ overflow: "hidden" }}>
                    <div
                      style={{
                        fontSize: "13px",
                        fontWeight: 700,
                        color: "var(--color-text-primary, #0f172a)",
                        whiteSpace: "nowrap",
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        letterSpacing: "-0.01em",
                      }}
                    >
                      {currentOrg.name}
                    </div>
                    <div
                      style={{
                        fontSize: "11px",
                        color: "var(--color-text-muted, #64748b)",
                        whiteSpace: "nowrap",
                      }}
                    >
                      {currentOrg.location}
                    </div>
                  </div>
                </button>

                {/* Double Chevron Collapse Toggle Button */}
                <button
                  type="button"
                  onClick={onToggleCollapse}
                  aria-label="Collapse sidebar"
                  title="Collapse sidebar"
                  style={{
                    width: "32px",
                    height: "32px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    borderRadius: "8px",
                    color: "var(--color-text-muted, #64748b)",
                    backgroundColor: "#f8f9fa",
                    border: "1px solid #e2e8f0",
                    transition: "all 120ms ease",
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.backgroundColor = "#f1f3f5";
                    e.currentTarget.style.color = "#0f172a";
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.backgroundColor = "#f8f9fa";
                    e.currentTarget.style.color = "#64748b";
                  }}
                >
                  <svg
                    width="15"
                    height="15"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <polyline points="11 17 6 12 11 7" />
                    <polyline points="18 17 13 12 18 7" />
                  </svg>
                </button>
              </>
            )}

            {/* Organization Switcher Dropdown */}
            {showOrgDropdown && !isCollapsed && (
              <div
                role="listbox"
                aria-label="Select organization"
                onKeyDown={handleDropdownKeyDown}
                style={{
                  position: "absolute",
                  top: "52px",
                  left: "0",
                  width: "228px",
                  backgroundColor: "#ffffff",
                  borderRadius: "10px",
                  border: "1px solid #cbd5e1",
                  boxShadow:
                    "0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05)",
                  zIndex: 50,
                  padding: "6px",
                }}
              >
                <div
                  style={{
                    fontSize: "11px",
                    fontWeight: 700,
                    textTransform: "uppercase",
                    color: "#64748b",
                    padding: "4px 8px 6px 8px",
                    letterSpacing: "0.05em",
                  }}
                >
                  Switch Workspace
                </div>
                {organizations.map((org, index) => {
                  const isSelected = org.id === activeOrgId;
                  return (
                    <button
                      key={org.id}
                      ref={(el) => {
                        optionRefs.current[index] = el;
                      }}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onClick={() => {
                        onSelectOrg(org.id);
                        setShowOrgDropdown(false);
                        orgButtonRef.current?.focus();
                      }}
                      style={{
                        width: "100%",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        padding: "8px 10px",
                        borderRadius: "6px",
                        fontSize: "13px",
                        fontWeight: isSelected ? 600 : 500,
                        color: isSelected ? "#1d4ed8" : "#0f172a",
                        backgroundColor: isSelected ? "#eff6ff" : "transparent",
                        textAlign: "left",
                        cursor: "pointer",
                        transition: "background-color 100ms ease",
                      }}
                      onMouseEnter={(e) => {
                        if (!isSelected) {
                          e.currentTarget.style.backgroundColor = "#f1f3f5";
                        }
                      }}
                      onMouseLeave={(e) => {
                        if (!isSelected) {
                          e.currentTarget.style.backgroundColor = "transparent";
                        }
                      }}
                    >
                      <div>
                        <div>{org.name}</div>
                        <div style={{ fontSize: "11px", color: "#64748b" }}>
                          {org.location}
                        </div>
                      </div>
                      {isSelected && (
                        <svg
                          width="16"
                          height="16"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <polyline points="20 6 9 17 4 12" />
                        </svg>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Integrated Search Bar (Behance Reference Feature) */}
          {isCollapsed ? (
            // Collapsed Search Trigger Button
            <div
              style={{
                position: "relative",
                display: "flex",
                justifyContent: "center",
              }}
            >
              <button
                type="button"
                onClick={onToggleCollapse}
                aria-label="Search work orders (Click to expand)"
                onFocus={() => setFocusedTooltip("nav-search")}
                onBlur={() => setFocusedTooltip(null)}
                onMouseEnter={() => setFocusedTooltip("nav-search")}
                onMouseLeave={() => setFocusedTooltip(null)}
                style={{
                  width: "40px",
                  height: "40px",
                  borderRadius: "10px",
                  border: "1px solid #e2e8f0",
                  backgroundColor: "#f8f9fa",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  color: "#64748b",
                  transition: "all 120ms ease",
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
                  <circle cx="11" cy="11" r="8" />
                  <line x1="21" y1="21" x2="16.65" y2="16.65" />
                </svg>

                {focusedTooltip === "nav-search" && (
                  <div
                    role="tooltip"
                    style={{
                      position: "absolute",
                      left: "50px",
                      top: "6px",
                      backgroundColor: "#0f172a",
                      color: "#ffffff",
                      borderRadius: "6px",
                      padding: "4px 10px",
                      fontSize: "12px",
                      fontWeight: 600,
                      whiteSpace: "nowrap",
                      boxShadow: "0 4px 6px -1px rgba(0, 0, 0, 0.2)",
                      zIndex: 60,
                      pointerEvents: "none",
                    }}
                  >
                    Search
                  </div>
                )}
              </button>
            </div>
          ) : (
            // Expanded Search Input Field
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: "8px",
                padding: "6px 10px",
                backgroundColor: "#f8f9fa",
                border: "1px solid #e2e8f0",
                borderRadius: "8px",
                transition: "border-color 150ms ease, box-shadow 150ms ease",
              }}
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="#64748b"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => onSearchChange?.(e.target.value)}
                placeholder="Search..."
                aria-label="Search work orders"
                style={{
                  border: "none",
                  background: "transparent",
                  outline: "none",
                  fontSize: "13px",
                  color: "#0f172a",
                  width: "100%",
                }}
              />
            </div>
          )}

          {/* Navigation Items (Strict Progressive Disclosure: Confirmed MVP Destinations) */}
          <nav
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "6px",
              paddingTop: isCollapsed ? "8px" : "4px",
            }}
          >
            {/* Main Menu Eyebrow */}
            {!isCollapsed && (
              <div
                style={{
                  fontSize: "11px",
                  fontWeight: 700,
                  textTransform: "uppercase",
                  color: "#94a3b8",
                  padding: "4px 6px",
                  letterSpacing: "0.06em",
                }}
              >
                Main Menu
              </div>
            )}

            {/* Parent Item: Work Orders (Accordion Parent) */}
            <div style={{ position: "relative" }}>
              {isCollapsed ? (
                // Collapsed Rail Item: Centered 44x44px Button with Tooltip
                <div style={{ display: "flex", justifyContent: "center" }}>
                  <Link
                    href="/dashboard"
                    aria-current="page"
                    aria-label={
                      blockedCount > 0
                        ? `Work Orders, ${blockedCount} operational exceptions`
                        : "Work Orders"
                    }
                    onFocus={() => setFocusedTooltip("nav-work-orders")}
                    onBlur={() => setFocusedTooltip(null)}
                    onMouseEnter={() => setFocusedTooltip("nav-work-orders")}
                    onMouseLeave={() => setFocusedTooltip(null)}
                    style={{
                      width: "44px",
                      height: "44px",
                      borderRadius: "10px",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      backgroundColor: "#eff6ff",
                      color: "#1d4ed8",
                      position: "relative",
                      outline: "none",
                      transition: "all 120ms ease",
                    }}
                  >
                    <svg
                      width="20"
                      height="20"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <rect width="8" height="4" x="8" y="2" rx="1" ry="1" />
                      <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
                      <path d="M12 11h4" />
                      <path d="M12 16h4" />
                      <path d="M8 11h.01" />
                      <path d="M8 16h.01" />
                    </svg>

                    {/* Operational amber dot: ONLY when blockedCount > 0 */}
                    {blockedCount > 0 && (
                      <span
                        aria-hidden="true"
                        style={{
                          position: "absolute",
                          top: "6px",
                          right: "6px",
                          width: "8px",
                          height: "8px",
                          borderRadius: "50%",
                          backgroundColor: "#d97706",
                          border: "1.5px solid #ffffff",
                        }}
                      />
                    )}
                  </Link>

                  {/* Dark Floating Tooltip (Behance Style) */}
                  {focusedTooltip === "nav-work-orders" && (
                    <div
                      role="tooltip"
                      style={{
                        position: "absolute",
                        left: "56px",
                        top: "8px",
                        backgroundColor: "#0f172a",
                        color: "#ffffff",
                        borderRadius: "6px",
                        padding: "5px 10px",
                        fontSize: "12px",
                        fontWeight: 600,
                        whiteSpace: "nowrap",
                        boxShadow: "0 4px 10px rgba(0, 0, 0, 0.25)",
                        zIndex: 60,
                        pointerEvents: "none",
                        display: "flex",
                        alignItems: "center",
                        gap: "6px",
                      }}
                    >
                      <span>Work Orders</span>
                      {blockedCount > 0 && (
                        <span
                          style={{
                            padding: "1px 5px",
                            borderRadius: "9999px",
                            fontSize: "10px",
                            backgroundColor: "#d97706",
                            color: "#ffffff",
                          }}
                        >
                          {blockedCount}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                // Expanded Parent Row: Work Orders with Accordion Toggle & Tree Lines
                <>
                  <button
                    type="button"
                    onClick={() => setIsWorkOrdersOpen(!isWorkOrdersOpen)}
                    aria-expanded={isWorkOrdersOpen}
                    aria-label={`Work Orders${blockedCount > 0 ? `, ${blockedCount} operational exceptions` : ""}`}
                    style={{
                      width: "100%",
                      minHeight: "44px",
                      height: "44px",
                      padding: "0 10px",
                      borderRadius: "8px",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      backgroundColor: "transparent",
                      color: "#0f172a",
                      fontSize: "14px",
                      fontWeight: 600,
                      cursor: "pointer",
                      transition: "background-color 120ms ease",
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.backgroundColor = "#f8f9fa";
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.backgroundColor = "transparent";
                    }}
                  >
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "10px",
                      }}
                    >
                      <svg
                        width="18"
                        height="18"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="#1d4ed8"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <rect width="8" height="4" x="8" y="2" rx="1" ry="1" />
                        <path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2" />
                        <path d="M12 11h4" />
                        <path d="M12 16h4" />
                        <path d="M8 11h.01" />
                        <path d="M8 16h.01" />
                      </svg>
                      <span>Work Orders</span>
                    </div>

                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "6px",
                      }}
                    >
                      {blockedCount > 0 && (
                        <span
                          style={{
                            height: "18px",
                            minWidth: "18px",
                            padding: "0 5px",
                            borderRadius: "9999px",
                            fontSize: "11px",
                            fontWeight: 700,
                            backgroundColor: "#fffbeb",
                            color: "#92400e",
                            border: "1px solid #fde68a",
                          }}
                        >
                          {blockedCount}
                        </span>
                      )}
                      <svg
                        width="14"
                        height="14"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="#64748b"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        style={{
                          transform: isWorkOrdersOpen
                            ? "rotate(180deg)"
                            : "none",
                          transition: "transform 150ms ease",
                        }}
                      >
                        <polyline points="6 9 12 15 18 9" />
                      </svg>
                    </div>
                  </button>

                  {/* Hierarchical Tree Branch Sub-Navigation (Behance Reference Style) */}
                  {isWorkOrdersOpen && (
                    <div
                      style={{
                        position: "relative",
                        marginLeft: "19px", // Aligns vertically under the parent icon
                        paddingLeft: "14px",
                        borderLeft: "1.5px solid #e2e8f0", // Continuous vertical trunk line
                        display: "flex",
                        flexDirection: "column",
                        gap: "2px",
                        marginTop: "2px",
                        marginBottom: "4px",
                      }}
                    >
                      {/* Sub-item: Active Board / Overview */}
                      <div style={{ position: "relative" }}>
                        {/* Horizontal branch tick line */}
                        <span
                          style={{
                            position: "absolute",
                            left: "-14px",
                            top: "18px",
                            width: "10px",
                            height: "1.5px",
                            backgroundColor: "#e2e8f0",
                          }}
                        />
                        <Link
                          href="/dashboard?triage=all"
                          onClick={() => onSelectSubView?.("all")}
                          style={{
                            width: "100%",
                            minHeight: "36px",
                            height: "36px",
                            padding: "0 10px",
                            borderRadius: "8px",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            fontSize: "13px",
                            fontWeight: effectiveSubView === "all" ? 600 : 500,
                            backgroundColor:
                              effectiveSubView === "all"
                                ? "#eff6ff"
                                : "transparent",
                            color:
                              effectiveSubView === "all"
                                ? "#1d4ed8"
                                : "#475569",
                            textAlign: "left",
                            textDecoration: "none",
                            transition: "all 120ms ease",
                          }}
                          onMouseEnter={(e) => {
                            if (effectiveSubView !== "all") {
                              e.currentTarget.style.backgroundColor = "#f8f9fa";
                              e.currentTarget.style.color = "#0f172a";
                            }
                          }}
                          onMouseLeave={(e) => {
                            if (effectiveSubView !== "all") {
                              e.currentTarget.style.backgroundColor =
                                "transparent";
                              e.currentTarget.style.color = "#475569";
                            }
                          }}
                        >
                          <span>Active Board</span>
                        </Link>
                      </div>

                      {/* Sub-item: Blocked Exceptions */}
                      <div style={{ position: "relative" }}>
                        <span
                          style={{
                            position: "absolute",
                            left: "-14px",
                            top: "18px",
                            width: "10px",
                            height: "1.5px",
                            backgroundColor: "#e2e8f0",
                          }}
                        />
                        <Link
                          href="/dashboard?triage=blocked"
                          onClick={() => onSelectSubView?.("blocked")}
                          style={{
                            width: "100%",
                            minHeight: "36px",
                            height: "36px",
                            padding: "0 10px",
                            borderRadius: "8px",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            fontSize: "13px",
                            fontWeight:
                              effectiveSubView === "blocked" ? 600 : 500,
                            backgroundColor:
                              effectiveSubView === "blocked"
                                ? "#eff6ff"
                                : "transparent",
                            color:
                              effectiveSubView === "blocked"
                                ? "#1d4ed8"
                                : "#475569",
                            textAlign: "left",
                            textDecoration: "none",
                            transition: "all 120ms ease",
                          }}
                          onMouseEnter={(e) => {
                            if (effectiveSubView !== "blocked") {
                              e.currentTarget.style.backgroundColor = "#f8f9fa";
                              e.currentTarget.style.color = "#0f172a";
                            }
                          }}
                          onMouseLeave={(e) => {
                            if (effectiveSubView !== "blocked") {
                              e.currentTarget.style.backgroundColor =
                                "transparent";
                              e.currentTarget.style.color = "#475569";
                            }
                          }}
                        >
                          <span>Blocked Exceptions</span>
                          {blockedCount > 0 && (
                            <span
                              style={{
                                height: "18px",
                                minWidth: "18px",
                                padding: "0 6px",
                                borderRadius: "9999px",
                                fontSize: "11px",
                                fontWeight: 700,
                                backgroundColor: "#fffbeb",
                                color: "#92400e",
                                border: "1px solid #fde68a",
                              }}
                            >
                              {blockedCount}
                            </span>
                          )}
                        </Link>
                      </div>

                      {/* Sub-item: Unassigned Backlog */}
                      <div style={{ position: "relative" }}>
                        <span
                          style={{
                            position: "absolute",
                            left: "-14px",
                            top: "18px",
                            width: "10px",
                            height: "1.5px",
                            backgroundColor: "#e2e8f0",
                          }}
                        />
                        <Link
                          href="/dashboard?triage=unassigned"
                          onClick={() => onSelectSubView?.("unassigned")}
                          style={{
                            width: "100%",
                            minHeight: "36px",
                            height: "36px",
                            padding: "0 10px",
                            borderRadius: "8px",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "space-between",
                            fontSize: "13px",
                            fontWeight:
                              effectiveSubView === "unassigned" ? 600 : 500,
                            backgroundColor:
                              effectiveSubView === "unassigned"
                                ? "#eff6ff"
                                : "transparent",
                            color:
                              effectiveSubView === "unassigned"
                                ? "#1d4ed8"
                                : "#475569",
                            textAlign: "left",
                            textDecoration: "none",
                            transition: "all 120ms ease",
                          }}
                          onMouseEnter={(e) => {
                            if (effectiveSubView !== "unassigned") {
                              e.currentTarget.style.backgroundColor = "#f8f9fa";
                              e.currentTarget.style.color = "#0f172a";
                            }
                          }}
                          onMouseLeave={(e) => {
                            if (effectiveSubView !== "unassigned") {
                              e.currentTarget.style.backgroundColor =
                                "transparent";
                              e.currentTarget.style.color = "#475569";
                            }
                          }}
                        >
                          <span>Unassigned Backlog</span>
                        </Link>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Additional Sections with Honest Status */}
            {!isCollapsed && (
              <>
                <div
                  style={{
                    fontSize: "11px",
                    fontWeight: 700,
                    textTransform: "uppercase",
                    color: "#94a3b8",
                    padding: "12px 6px 4px 6px",
                    letterSpacing: "0.06em",
                  }}
                >
                  Facilities & Assets
                </div>
                <div
                  style={{
                    padding: "8px 10px",
                    borderRadius: "8px",
                    fontSize: "13px",
                    color: "#94a3b8",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                  }}
                  title="Facilities & asset directory is managed in mobile or work order inspector"
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "10px",
                    }}
                  >
                    <svg
                      width="18"
                      height="18"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="#94a3b8"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <rect width="16" height="20" x="4" y="2" rx="2" ry="2" />
                      <path d="M9 22v-4h6v4" />
                      <path d="M8 6h.01" />
                      <path d="M16 6h.01" />
                      <path d="M12 6h.01" />
                      <path d="M12 10h.01" />
                      <path d="M12 14h.01" />
                      <path d="M16 10h.01" />
                      <path d="M16 14h.01" />
                      <path d="M8 10h.01" />
                      <path d="M8 14h.01" />
                    </svg>
                    <span>Facilities</span>
                  </div>
                  <span
                    style={{
                      fontSize: "10px",
                      fontWeight: 600,
                      color: "#64748b",
                      backgroundColor: "#f1f5f9",
                      padding: "2px 6px",
                      borderRadius: "4px",
                    }}
                  >
                    Planned
                  </span>
                </div>
              </>
            )}
          </nav>
        </div>

        {/* Bottom Region: Real Mock API Health Status Card */}
        <div
          style={{
            paddingTop: "12px",
            borderTop: "1px solid #f1f3f5",
          }}
        >
          {isCollapsed ? (
            // Collapsed Health Pill with Tooltip
            <div
              style={{
                position: "relative",
                display: "flex",
                justifyContent: "center",
              }}
            >
              <div
                tabIndex={0}
                role="status"
                aria-label={`API Status: ${apiHealth.connected ? "Connected" : "Disconnected"}${apiHealth.latencyMs !== null ? `, ${apiHealth.latencyMs}ms latency` : ""}`}
                onFocus={() => setFocusedTooltip("api-health-collapsed")}
                onBlur={() => setFocusedTooltip(null)}
                onMouseEnter={() => setFocusedTooltip("api-health-collapsed")}
                onMouseLeave={() => setFocusedTooltip(null)}
                style={{
                  width: "40px",
                  height: "40px",
                  borderRadius: "10px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  backgroundColor: apiHealth.connected ? "#ecfdf5" : "#fef2f2",
                  border: `1px solid ${apiHealth.connected ? "#a7f3d0" : "#fecaca"}`,
                  cursor: "help",
                  outline: "none",
                }}
              >
                <span
                  style={{
                    width: "8px",
                    height: "8px",
                    borderRadius: "50%",
                    backgroundColor: apiHealth.connected
                      ? "#10b981"
                      : "#ef4444",
                  }}
                />

                {focusedTooltip === "api-health-collapsed" && (
                  <div
                    role="tooltip"
                    style={{
                      position: "absolute",
                      left: "50px",
                      bottom: "4px",
                      backgroundColor: "#0f172a",
                      color: "#ffffff",
                      borderRadius: "6px",
                      padding: "4px 10px",
                      fontSize: "12px",
                      fontWeight: 600,
                      whiteSpace: "nowrap",
                      boxShadow: "0 4px 6px -1px rgba(0, 0, 0, 0.2)",
                      zIndex: 60,
                      pointerEvents: "none",
                    }}
                  >
                    {apiHealth.connected
                      ? `API Live (${apiHealth.latencyMs !== null ? `${apiHealth.latencyMs}ms` : "ok"})`
                      : "API Disconnected"}
                  </div>
                )}
              </div>
            </div>
          ) : (
            // Expanded Health Status Card
            <div
              role="status"
              aria-label={`Mock API Status: ${apiHealth.connected ? "Connected" : "Disconnected"}, latency: ${apiHealth.latencyMs !== null ? `${apiHealth.latencyMs}ms` : "unknown"}`}
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "8px 10px",
                borderRadius: "8px",
                backgroundColor: apiHealth.connected ? "#ecfdf5" : "#fef2f2",
                color: apiHealth.connected ? "#065f46" : "#991b1b",
                border: `1px solid ${apiHealth.connected ? "#a7f3d0" : "#fecaca"}`,
                fontSize: "12px",
                fontWeight: 500,
              }}
            >
              <div
                style={{ display: "flex", alignItems: "center", gap: "8px" }}
              >
                <span
                  style={{
                    width: "6px",
                    height: "6px",
                    borderRadius: "50%",
                    backgroundColor: apiHealth.connected
                      ? "#10b981"
                      : "#ef4444",
                  }}
                />
                <span>
                  {apiHealth.connected ? "Mock API Live" : "API Offline"}
                </span>
              </div>
              {apiHealth.latencyMs !== null && (
                <span
                  style={{
                    fontSize: "11px",
                    color: apiHealth.connected ? "#047857" : "#b91c1c",
                    fontVariantNumeric: "tabular-nums",
                    fontWeight: 600,
                  }}
                >
                  {apiHealth.latencyMs}ms
                </span>
              )}
            </div>
          )}
        </div>
      </aside>
    </>
  );
}
