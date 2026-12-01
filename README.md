# FieldOps Web Console

Independent Next.js 16 (App Router) / React 19 / strict TypeScript / Tailwind CSS web application for operations managers and dispatchers. Connects to the standalone [`fieldops-api`](https://github.com/Isaacayomi/fieldops-api) Express + PostgreSQL backend (with an automatic in-memory mock fallback for unauthenticated preview/test runs).

---

## Run Locally

```sh
npm ci
npm run dev
```

Open `http://127.0.0.1:3000`:
- **Landing page**: `/`
- **Sign up** (creates a real user, organization, and `OWNER` membership in `fieldops-api`): `/sign-up`
- **Sign in** (authenticates via JWT access + rotating refresh tokens): `/sign-in`
- **Operations dashboard**: `/dashboard` (triage views at `/dashboard?triage=all`, `/dashboard?triage=blocked`, `/dashboard?triage=unassigned`)

---

## Backend API (`fieldops-api`)

`fieldops-web` integrates with `fieldops-api` via:
- **`BackendApiClient`** (`src/shared/api/backendClient.ts`): Strongly typed client covering Auth (`/auth/register`, `/auth/login`, `/auth/refresh`, `/auth/logout`, `/auth/me`), Organizations (`/organizations/current`, `/organizations/members`), Directory (`/customers`, `/sites`, `/assets`), Work Orders & Field Execution (`/work-orders`, `/assign`, `/transition`, `/audit`, `/checklists`, `/evidence`, `/signature`), Health (`/health`, `/health/db`), and Notifications (`/notifications/devices`).
  - Automatically attaches `Authorization: Bearer <accessToken>` and `X-Organization-Id`.
  - Performs single-flight silent token refresh (`POST /auth/refresh`) on `401` and retries the failed request once.
  - Supports `Idempotency-Key` headers on work-order creation and state transitions.
- **`createLiveClientAdapter`** (`src/shared/api/liveClientAdapter.ts`): Adapts `BackendApiClient` to the dashboard's `FieldOpsApiClient` contract so `DashboardShell`, `Sidebar`, and `DispatcherDashboard` operate against live PostgreSQL data when signed in, while preserving `FieldOpsApiClient` mock support when no JWT is present.

### Environment Variables
- **Local development**: `NEXT_PUBLIC_API_URL=http://localhost:4000` (optional; defaults to `http://localhost:4000` for `BackendApiClient`)
- **Production (Vercel)**: Set `NEXT_PUBLIC_API_URL` in Vercel Project Settings to your deployed `fieldops-api` URL (e.g., Render or Railway). Do **not** add `JWT_ACCESS_SECRET` or `JWT_REFRESH_SECRET` to `fieldops-web`—only `fieldops-api` signs and verifies JWTs.

---

## Features & Architecture

- **Routes (`src/app/`)**: `/` (landing), `/sign-up`, `/sign-in`, `/dashboard` (with `icon.svg` favicon and `layout.tsx` metadata).
- **Contexts (`src/context/`)**:
  - `OrganizationContext`: Active organization ID (`fieldops_active_org_id`) and shared sidebar search state.
  - `SessionContext`: Hydrates authenticated user & memberships from `GET /auth/me` (or falls back to mock session), synchronizes `X-Organization-Id`, and exposes `signOut()`.
- **UI Components (`src/components/`)**:
  - `DashboardShell` & `Sidebar`: Dynamic workspace switcher from `session.memberships`, edge-hugging collapse/expand toggle, live search, triage links, and API health indicator.
  - `DispatcherDashboard`, `CreateWorkOrderModal`, `WorkOrderInspector`, `WorkOrdersMapView`: Triage ribbon, multi-column sorting, creation/dispatch, inspector drawer (overview, checklists, evidence, signature, audit stream), and map view.
  - `ToastProvider`: Shared accessible toast notifications for auth, session retry, dashboard, form, inspector, and map feedback.
- **Shared Layer (`src/shared/`)**: Domain models (`src/shared/domain/`), `BackendApiClient`, `createLiveClientAdapter`, `FieldOpsApiClient`, and mock store (`src/shared/mock-server/`).

---

## Validation

```sh
npm run typecheck
npm run lint
npm run format:check
npm test
npm run build
npm run test:e2e
```

- `npm test` runs the unit/integration suite (`tests/*.test.ts`, including `tests/backend-client.test.ts` and dispatcher/inspector suites).
- `npm run test:e2e` runs Playwright Chromium browser tests (`npx playwright install chromium` if absent).

Fonts are bundled IBM Plex Sans and Sans Condensed; OFL notices are in `licenses/`.
