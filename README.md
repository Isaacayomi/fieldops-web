# FieldOps operations desk

Independent Next.js App Router / strict TypeScript / Tailwind CSS frontend prototype. This workspace is the application root; there is no nested `web/` directory. The sibling Expo application is untouched.

## Run

```sh
npm ci
npm run dev
```

Open http://127.0.0.1:3000. Use `dispatcher@fieldops.example` or `manager@fieldops.example` with password `fieldops-demo`. Select Delta Plant Services for linked records or Coast Facilities for an empty workspace. All identities and operational records are fictional.

## Working prototype

- Workspace-aware sign-in and navigation; manager read-only capabilities and report access.
- Operational overview, searched/filtered/paginated work-order list and full linked details.
- Validated Draft creation, review, and single-technician Draft → Assigned demo command.
- Lifecycle dispatch board, technician filtering, and deadline-based schedule view.
- Technician/workload, customer, site, and asset directories with linked details.
- Attention queue with overdue, unassigned, acknowledgement, contextual blocked reports, and media exceptions.
- Manager lifecycle/workload charts, site filtering, and downloadable sample CSV.
- Workspace/account settings, confirmed reset/sign-out, offline/failure previews, responsive layouts, and keyboard-accessible dialogs.

State is in memory per browser provider. Refresh, reset, and sign-out discard changes. Organization switching preserves independent scoped demo records. Due indicators use a fixed **11 October 2026, 08:00 Africa/Lagos** sample clock; scheduling displays due dates, not appointment bookings. Availability is sample roster context, not live capacity.

## Architecture

Routes compose feature views. `src/domain` owns web-only models and presentation/query predicates. `src/services/contracts` defines transport-independent async operations. `src/services/mock` owns relational fixtures, detached reads, scoped validation, atomic/versioned/idempotent commands, and per-session state. `src/services/index.ts` selects the adapter. Session/workspace providers coordinate read snapshots and subscriptions. No service data is held in a mutable server singleton.

Future Express adapters will require approved OpenAPI DTOs, boundary validation, real authentication and server authorization. Client mock capability checks are not production security.

## Intentionally deferred

Backend authentication, invitations, production permissions, live mobile data, uploads, durable storage/sync, notification delivery, lifecycle overrides/reassignment, exception recovery, SLA rules, priority values, signature policy, and complete audit history. Customer acknowledgement remains a technician-device workflow. Illustrative evidence is labeled and is not real proof of work.

## Validation

```sh
npm run typecheck
npm run lint
npm run format:check
npm test
npm run build
npm run test:e2e
```

Browser tests use Playwright Chromium (`npx playwright install chromium` if absent) and start the local dev server when needed. Tests cover scoped fixtures, detached reads, invalid relationships/dates, role boundaries, duplicate/stale commands, atomic assignment, filters, reset, and representative dispatcher/manager/tablet flows.

Fonts are bundled IBM Plex Sans and Sans Condensed; OFL notices are in `licenses/`. The approved logo source was copied read-only from the sibling mobile project. See `docs/WEB_IMPLEMENTATION_PLAN.md` and `docs/WEB_IMPLEMENTATION_NOTES.md` for scope and verification.

## Backend API (`fieldops-api`)

`fieldops-web` is designed to connect to the standalone `fieldops-api` Express/PostgreSQL service:
- **Local API URL**: `http://localhost:4000` (Swagger UI at `http://localhost:4000/docs`)
- **Production (Vercel)**: Set `NEXT_PUBLIC_API_URL` in Vercel Project Settings to your deployed `fieldops-api` URL (e.g., Render or Railway). Do **not** add `JWT_ACCESS_SECRET` or `JWT_REFRESH_SECRET` to `fieldops-web`—only `fieldops-api` signs and verifies JWTs.
