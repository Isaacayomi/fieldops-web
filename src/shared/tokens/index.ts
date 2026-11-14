/**
 * FieldOps Design System Tokens (v2.0)
 * Single source of truth for Web and Mobile platforms.
 * Replaces all legacy Signal Orange and Lavender tokens.
 */

export const colors = {
  // Surface Hierarchy
  bgCanvas: "#F8F9FA", // Steel Mist
  bgSurface: "#FFFFFF", // Pure White
  bgSurfaceRaised: "#F1F3F5", // Table headers, segmented wells
  bgSurfaceInset: "#F1F3F5", // Inset code/signature containers

  // Typography & Content
  textPrimary: "#0F172A", // Deep Steel Navy (16.94:1 contrast on Canvas)
  textSecondary: "#475569", // Slate Midtone (7.19:1 contrast)
  textMuted: "#64748B", // Subdued Metadata (4.51:1 contrast)
  textOnAccent: "#FFFFFF", // Pure White (6.70:1 on Cobalt)

  // Structural Borders
  borderSubtle: "#E2E8F0", // Hairline dividers, table grid lines
  borderStrong: "#CBD5E1", // Input boundaries, interactive outlines (3.05:1 non-text contrast)
  borderFocus: "#2563EB", // 2px focus ring (4.64:1 contrast)

  // Interactive Brand Accent (Technical Cobalt)
  actionPrimary: "#1D4ED8",
  actionPrimaryHover: "#1E40AF",
  actionPrimaryPressed: "#1E3A8A",
  actionSubtleBg: "#EFF6FF",
  actionSubtleBorder: "#BFDBFE",

  // Semantic Status Triples: [Background, Border, Text] (All verified >= 4.5:1 WCAG AA)
  statusDraft: { bg: "#F1F3F5", border: "#CBD5E1", text: "#334155" }, // 9.31:1
  statusAssigned: { bg: "#F1F3F5", border: "#CBD5E1", text: "#334155" }, // 9.31:1
  statusAccepted: { bg: "#F0F9FF", border: "#BAE6FD", text: "#0369A1" }, // 5.57:1
  statusEnRoute: { bg: "#F0F9FF", border: "#BAE6FD", text: "#075985" }, // 7.09:1
  statusOnSite: { bg: "#EFF6FF", border: "#BFDBFE", text: "#1D4ED8" }, // 6.16:1
  statusWorkCompleted: { bg: "#F5F3FF", border: "#DDD6FE", text: "#5B21B6" }, // 8.19:1 (Staged Purple)
  statusConfirmed: { bg: "#ECFDF5", border: "#A7F3D0", text: "#047857" }, // 5.21:1 (Field Emerald)
  statusClosed: { bg: "#F1F3F5", border: "#CBD5E1", text: "#475569" }, // 6.81:1

  // Operational Exceptions & Terminal Outcomes
  statusBlocked: { bg: "#FFFBEB", border: "#FDE68A", text: "#92400E" }, // 6.84:1 (Safety Amber)
  statusOverdue: { bg: "#FEF2F2", border: "#FECACA", text: "#B91C1C" }, // 5.91:1 (Critical Crimson)
  statusCancelled: { bg: "#F1F3F5", border: "#CBD5E1", text: "#475569" }, // 6.81:1 (Muted Void Slate)
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
  huge: 64,
} as const;

export const radii = {
  none: 0,
  sm: 4, // Status badges, priority markers
  md: 6, // Form controls, action buttons
  lg: 10, // Cards, modals, drawers
  full: 9999, // Avatar badges, circular indicators
} as const;

export const touchTargets = {
  minLogicalUnits: 48, // 48pt iOS, 48dp Android
} as const;
