# Design Specification & Tokens — FieldOps Hero

## 1. Surfaces & Color Palette
```css
:root {
  --color-canvas: #f8fafc;
  --color-surface: #ffffff;
  --color-surface-subtle: #f1f5f9;
  --color-border-subtle: #e2e8f0;
  --color-border-strong: #cbd5e1;

  --color-text-primary: #0f172a;    /* 14.8:1 on #ffffff - Pass AAA */
  --color-text-secondary: #475569;  /* 6.3:1 on #ffffff - Pass AA */
  --color-text-muted: #64748b;      /* 4.54:1 on #ffffff - Pass AA */

  --color-brand-primary: #0f172a;
  --color-brand-hover: #1e293b;
  --color-accent-blue: #2563eb;
  --color-accent-cyan: #0284c7;
  --color-accent-teal: #10b981;
  --color-accent-amber: #f59e0b;
}
```

## 2. Typography Rules (better-typography)
- Display / Headline: `font-size: clamp(38px, 5vw, 60px)`, `line-height: 1.1`, `letter-spacing: -0.025em`, `text-wrap: balance`, `font-weight: 800`.
- Body / Subhead: `font-size: clamp(16px, 1.8vw, 18px)`, `line-height: 1.55`, `color: var(--color-text-secondary)`, `max-width: 680px`, `text-wrap: balance`.
- Badges: `font-size: 12.5px`, `font-weight: 600`, `letter-spacing: 0.02em`.
- Numbers / Timers: `font-variant-numeric: tabular-nums`.

## 3. Surface & Corner Geometry (better-ui)
- Outer container: `border-radius: 28px`, `padding: 40px 32px`.
- Floating glass cards: `border-radius: 16px`, `backdrop-filter: blur(12px)`.
- Buttons and pills: `border-radius: 9999px`.
- Outer-inner radius concentricity respected: `R_outer = R_inner + padding`.

## 4. Animation & Interaction Recipes (better-ui / animate)
- Press state: `transform: scale(0.96)`, `transition: transform 150ms ease-out`.
- Hover state: `@media (hover: hover)` only.
- Transitions: explicit property lists (`transition-property: transform, opacity, background-color, border-color`), never `all`.
- Reduced Motion: `@media (prefers-reduced-motion: reduce)` disables scale/transforms.

## 5. Accessibility Baseline (better-accessibility)
- Valid landmark semantics: `<header role="banner">`, `<main>`, `<nav aria-label="Primary navigation">`.
- Focus indicators: `2px solid var(--color-accent-blue)` with `2px offset`.
- Modal dialog: `role="dialog"`, `aria-modal="true"`, focus trapping, Escape key listener.
