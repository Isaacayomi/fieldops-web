# PRD — FieldOps Public Homepage Hero Section

## 1. Objective
Design and implement the public homepage Hero Section for FieldOps (`/`), taking inspiration from the high-conversion, clean SaaS visual reference (`media_1795212668939_bcf38f03.jpg`) while strictly aligning with authentic FieldOps capabilities, domain entities, and brand tokens.

## 2. Audience & Value Proposition
- **Audience:** Operations directors, fleet managers, and dispatch leads managing multi-technician field organizations.
- **Value Proposition:** Real-time Gantt scheduling matrix in the office, turn-by-turn routing with OSRM telemetry, and rugged offline execution on technician mobile devices with verified customer sign-offs.

## 3. Design Direction
- **Tone:** Technical, authoritative, calm, high-precision industrial software.
- **Corner Style:** Concentric rounded geometry (`R_outer = R_inner + padding`), pill buttons (`border-radius: 9999px`), rounded cards (`border-radius: 24px` to `28px`).
- **3 Reference Adjectives:** Precision, Luminous, Ethereal.

## 4. Color Tokens (OKLCH / Hex Mappings)
- Background Canvas: `#f8fafc` (slate-50)
- Surface White: `#ffffff`
- Surface Subtly Tinted: `#f1f5f9` (slate-100)
- Border Subtle: `#e2e8f0` (slate-200)
- Text Primary (Ink): `#0f172a` (slate-900)
- Text Secondary: `#475569` (slate-600)
- Brand Accent (Cobalt): `#1d4ed8` to `#2563eb` (blue-600 to blue-700)
- Glow Accents: Cyan `#38bdf8`, Azure `#0284c7`, Orange `#ea580c`
- Status Tokens:
  - En route: `#075985` on `#f0f9ff` (Passes WCAG AAA 7.09:1)
  - On site: `#1d4ed8` on `#eff6ff`
  - Customer confirmed: `#047857` on `#ecfdf5`

## 5. Functional Scope (Hero Section Only)
- Floating capsule navigation bar with logo, menu links, "Get Mobile App", and "Launch Console" CTA.
- Top pill badge: `✦ Precision Field Service & Fleet Dispatch`.
- 2-line memorable headline: `Turn Field Chaos into Predictable Operations`.
- Restrained 2-line supporting subhead.
- Primary CTA pill (`Launch Dispatch Console ➔`) and secondary CTA (`Get Technician App`).
- Interactive centerpiece visual: Curving container with ambient glow, incoming demand stream (left), vertical neon transformation beam (center), and real-time execution stream (right).
- Accessible modal for mobile app QR code & onboarding steps.
