import type { TenantEntity } from "./common";

export interface CustomerSignatureRecord extends TenantEntity {
  workOrderId: string;
  signerName: string; // Mandatory printed name
  signerRoleOrTitle: string; // Mandatory role or relationship to site
  signatureVectorSvg: string; // SVG path or polyline coordinates
  capturedAt: string;
}

export interface SignatureDraft {
  signerName: string;
  signerRoleOrTitle: string;
  paths: readonly string[];
}

/**
 * Deterministic parser for persisted signature vector data.
 * Supports:
 * 1. Complete SVG markup containing one or more <path ... d="..." /> elements.
 * 2. Raw SVG path command data beginning with 'M' or 'm'.
 * Returns an array of validated SVG path 'd' strings, or an empty array if malformed/unsupported.
 */
export function parseSignaturePaths(raw: string | null | undefined): string[] {
  if (!raw || typeof raw !== "string") return [];
  const trimmed = raw.trim();
  if (!trimmed) return [];

  // 1. Complete SVG markup or fragment containing <path ... d="..." .../>
  if (trimmed.includes("<path")) {
    const matches = Array.from(
      trimmed.matchAll(/\bd\s*=\s*["']([^"']+)["']/gi),
    );
    return matches.map((m) => m[1]!.trim()).filter(Boolean);
  }

  // 2. Raw SVG path command string (starts with M/m followed by coordinates)
  if (/^[Mm]\s*[-0-9.]/.test(trimmed)) {
    // Whitelist check: only standard SVG path command letters, numbers, signs, decimals, commas, spaces
    if (/^[MmLlHhVvCcSsQqTtAaZz0-9\s.,-]+$/.test(trimmed)) {
      return [trimmed];
    }
  }

  return [];
}
