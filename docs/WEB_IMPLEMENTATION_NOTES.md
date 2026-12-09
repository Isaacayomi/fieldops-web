# FieldOps web prototype implementation notes

Date: 12 October 2026 (original prototype notes).

> **Current integration status (December 2026):** The web console and Expo mobile app both have live API service paths to `fieldops-api`. The web app defaults to the deployed API and can be pointed at a local backend with `NEXT_PUBLIC_API_URL`; mobile uses live services when `EXPO_PUBLIC_API_URL` is set and fixtures when it is unset. Web mock services are available in tests and explicit demo tooling. The recorded web walkthrough described below is an earlier mock-mode capture; it is not evidence of a live API session. Mobile device QA and the limits listed below remain separate from API connectivity.

## Delivered boundary

The application lives directly in `/home/prime/Documents/projects/fieldops-web`. No nested `web/` directory was created, and no sibling Expo source/configuration/dependency files were modified. The approved plan is annotated with this location clarification.

Implemented with Next.js 16.4 App Router, React 19.3, strict TypeScript 6, Tailwind 4, locally bundled IBM Plex fonts, and the approved FieldOps SVG mark. Dependencies are pinned in the manifest and lockfile. Development uses Next's default bundler; production uses the supported Webpack builder because Turbopack's production CSS-worker port binding failed under this environment's permissions, including an approved retry.

## Screen inventory and supported behavior

| Surface                 | Working interactions                                                                                                                                                                          |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Sign-in / organizations | Separate fictional dispatcher and manager accounts, invalid-credential feedback, scoped workspace selection                                                                                   |
| Shell / account         | Active organization, capability-aware navigation, account link, responsive navigation, confirmed sign-out                                                                                     |
| Overview                | Derived open/due/overdue/team workload counts, linked records, today's work, attention preview                                                                                                |
| Work orders             | Reference/title/site search, status/technician/site/due filters, sorting, pagination, clear filters, URL query state                                                                          |
| Work-order detail       | Linked technician/customer/site/asset, instructions, versioned read-only checklist, labeled sample evidence and preview, acknowledgement context, user/system activity                        |
| Creation                | Validated dependent site/asset selectors, checklist selection, title/instructions constraints, optional date-only due value, review step, retained input on failure, unsaved navigation guard |
| Assignment              | Draft-only dispatcher command, roster workload context, confirmation dialog, atomic work-order/assignment/activity update, version and duplicate checks                                       |
| Dispatch                | Lifecycle stage groups, technician filter, due-date schedule view, assignment from Draft columns, record navigation                                                                           |
| Directories             | Searchable technicians/customers/sites/assets, detail views and related work, sample availability, equipment and access context                                                               |
| Attention               | Overdue, unassigned, awaiting acknowledgement, reported blocked, and unavailable-evidence filters                                                                                             |
| Reports                 | Manager-only lifecycle/workload charts, site filter, record drill-down, downloadable sample CSV                                                                                               |
| Settings                | Read-only organization/account, organization switch, normal/offline/failure previews, confirmed demo reset and sign-out                                                                       |

Data is centralized and relationally linked; original mobile IDs WO-1048–WO-1052 and their status, assignee, due and equipment relationships are preserved. Additional demo jobs exercise every canonical lifecycle stage. Coast remains an empty workspace. Directory records include tenant and audit metadata. All reads return detached values; asynchronous service contracts and adapter composition are separate from presentation. Filtering predicates live in the domain, and the mock adapter supports paginated queries; the small prototype workspace snapshot is also used for consistent local projections. Production lists should move directly to remote query hooks rather than loading complete workspace snapshots.

Draft creation and assignment are the approved demo commands. Manager writes and cross-tenant reads/writes are rejected by mock contracts. These checks guide the prototype, not production authorization. The provider owns the service instance; there is no mutable server-global demo store. Switching workspaces keeps scoped session changes; refresh, reset, sign-out, or a new sign-in restores seed data. Current commands commit synchronously inside their asynchronous adapter calls; real transport will require cancellation/generation handling for pending writes in addition to the existing stale-read guards.

## Deliberate product limits

- Demo date is fixed at **11 October 2026, 08:00 Africa/Lagos**. Due-date views are not appointment scheduling. Date-only values are preserved without manufactured midnight deadlines.
- Open means Draft through On site. Overdue excludes Work completed, Customer confirmed, and Closed. It is a presentation predicate, not an SLA verdict.
- Blocked is a contextual sample technician report, not a ninth lifecycle state. No blocked/recovery/cancel/close/override controls exist.
- Availability and specialties are labeled sample roster context; they do not enforce shift, skill, capacity, or assignment eligibility rules.
- Evidence uses a local illustration labeled as sample media. It is not proof of real work or a mobile camera file. Missing media stays explicitly unavailable. No remote customer signature is fabricated.
- The prototype-era limitations below are historical. The current web client integrates API authentication, work-order, directory and execution endpoints; remaining gaps include durable drafts, mobile synchronization, push notifications, SLA scoring and conflict resolution. See the current repository README for live API configuration. The existing recorded walkthrough remains mock-backed.
- Checklist responses remain read-only, and false/zero values are displayed correctly. Completion, acknowledgement, evidence policies, and transition permissions remain deferred.

## Verification

Service tests cover fixture integrity, credential/role boundaries, tenant isolation, detached reads, pagination, invalid dates/relationships, idempotent draft creation, atomic/versioned assignment, rejected reassignment, reset, unavailable mode, and attention/filter consistency.

Browser flows cover dispatcher creation/assignment/search/workspace switching/reset; manager exception/report inspection and unauthenticated direct-route gates; tablet directories and schedule navigation; failed-save retention/retry, unsaved-exit cancellation, and keyboard dialog dismissal/focus restoration. Service tests independently enforce manager mutation denial. Desktop overview/report and tablet schedule screenshots were inspected. Keyboard behavior was checked in Chromium; full assistive-technology and cross-browser QA remain future verification.

Required checks are run through `npm run typecheck`, `npm run lint`, `npm run format:check`, `npm test`, `npm run test:e2e`, and `npm run build`. Completed validation: TypeScript, ESLint (no warnings), Prettier, all 6 service tests, all 4 Chromium browser flows, and the production Webpack build pass. The production dependency audit reports zero vulnerabilities.

The dependency audit reports five high-severity development-only advisories through the ESLint → Next lint plugin → fast-glob/micromatch/braces chain. The suggested automatic fix downgrades the Next lint configuration to an incompatible major and was not applied. Production dependency audit is checked separately. ESLint 9 is currently retained for compatibility with Next's installed lint configuration; its support status should be revisited with a compatible tooling update.
