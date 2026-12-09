# FieldOps Web Console

Independent Next.js 16 (App Router) / React 19 / strict TypeScript / Tailwind CSS web application for operations managers and dispatchers. Connects to the standalone [`fieldops-api`](https://github.com/Isaacayomi/fieldops-api) Express + PostgreSQL backend by default. Sign in with an API account to load organization data. The mock service is available for tests and explicit demo tooling.

---

## Run Locally

```sh
npm ci
npm run dev
```

Open `localhost:3000`:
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
- **`createLiveClientAdapter`** (`src/shared/api/liveClientAdapter.ts`): Adapts `BackendApiClient` to the dashboard's `FieldOpsApiClient` contract so `DashboardShell`, `Sidebar`, and `DispatcherDashboard` use live API data for the authenticated organization. Mock services are used by tests and explicit demo tooling, not as an automatic fallback for a failed API request.

### Environment Variables
- **Local development**: Set `NEXT_PUBLIC_API_URL=http://localhost:4000` for a local API. If unset, the app uses the deployed FieldOps API URL configured as its default.
- **Production (Vercel)**: Set `NEXT_PUBLIC_API_URL` to the deployed `fieldops-api` base URL. Do **not** add `JWT_ACCESS_SECRET` or `JWT_REFRESH_SECRET` to `fieldops-web`—only `fieldops-api` signs and verifies JWTs.

---

## Features & Architecture

- **Routes (`src/app/`)**: `/` (landing), `/sign-up`, `/sign-in`, `/dashboard` (with `icon.svg` favicon and `layout.tsx` metadata).
- **Contexts (`src/context/`)**:
  - `OrganizationContext`: Active organization ID (`fieldops_active_org_id`) and shared sidebar search state.
  - `SessionContext`: Hydrates authenticated user and memberships from `GET /auth/me`, synchronizes `X-Organization-Id`, and exposes `signOut()`. Fixture preview identity is separate from a live API session.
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
