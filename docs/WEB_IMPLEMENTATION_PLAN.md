# FieldOps web implementation plan

Date: 12 October 2026. Status: approved for implementation, with the location clarification below.

> **Status update (December 2026):** This file records the original prototype plan. The web app has since been connected to `fieldops-api`; the mobile app also has live API services. The web app defaults to the deployed API and accepts `NEXT_PUBLIC_API_URL` for another backend. Mobile uses live services when `EXPO_PUBLIC_API_URL` is set and fixtures when unset. Keep this plan as historical design rationale; current integration details belong in each app README.

## 1. Scope, sources, and repository boundary

Approved location clarification (12 October 2026): implement directly in `/home/prime/Documents/projects/fieldops-web` as an independent application. Do not create a nested `web/` directory or modify the sibling Expo repository. References below to a `web/` application root describe this workspace root. Implementation and the requested validation checks are authorized. Due-date scheduling views and sample roster availability are permitted; exception reports remain contextual, with no new lifecycle rules.

Build a polished, functional dispatcher/manager frontend prototype using Next.js App Router, strict TypeScript, and Tailwind CSS. The independent application lives directly in this workspace, with its own package manifest, lockfile, configuration, assets, and scripts. Do not change Expo routes, dependencies, services, native configuration, or tooling in the sibling repository.

Location is resolved: `/home/prime/Documents/projects/fieldops-web` is the web application root; `/home/prime/Documents/projects/fieldops` remains the read-only mobile reference. There is no nested `web/` directory. This environment currently exposes empty Git metadata, so validation uses source and application checks rather than a Git diff.

Reviewed sources in that mobile repository:

- `AGENTS.md`, `docs/FieldOps_PRD.md`, `docs/DESIGN_SYSTEM.md`, `docs/SCREEN_SPECIFICATIONS.md`.
- `docs/IMPLEMENTATION_NOTES.md`, `docs/BRANDING.md`, and `README.md`.
- Work-order/auth models, service contracts and composition boundary, mock service implementation, operational/auth/support fixtures, and theme tokens.

The user has approved this plan and authorized the complete frontend prototype, overriding older mobile guidance excluding web work. Written specifications and current implementation notes take precedence over visual examples and the stale README description of Notifications as a placeholder.

Prototype success means a dispatcher can find work, create a demo draft, assign it, and inspect the result; a manager can identify work needing attention and inspect its execution record. All views must agree after a demo change. This does not meet the PRD's production acceptance criteria for persisted backend data, authorization, or offline completion.

## 2. Current product understanding

### Mobile workflow and boundaries

Sign In → Organization Selection → Today / Work Orders / Notifications / Profile. Job details link to checklist, evidence, completion, site, and asset screens. Settings and Offline / sync status are protected supporting routes. The technician sees assigned work, records typed checklist responses and notes, captures temporary before/after photos, and draws a signature preview.

The canonical lifecycle is:

`Draft → Assigned → Accepted → En route → On site → Work completed → Customer confirmed → Closed`

Lifecycle and synchronization are separate. Current mobile read services do not mutate lifecycle. Completion and confirmation remain disabled because transition permissions and requirements are unresolved. A signature drawing is not customer confirmation, and confirmation is not closure. Blocked/cancelled/recovery controls remain deferred even though the PRD calls for eventual exception handling.

Mobile drafts are scoped to organization, technician, and job, retained only in memory, and cleared on sign-out/restart. Camera files are temporary references. Offline/failure controls simulate read availability; sample sync operations are separate from actual drafts. Web must not claim it can read live mobile drafts, synchronize devices, upload evidence, or resolve real conflicts.

### Organizations, records, and contracts

Roles are owner, manager, dispatcher, and technician; detailed permissions are not approved. Users may have multiple organization memberships. The demo technician Amina has Delta Plant Services and Coast Facilities memberships; Coast intentionally has no jobs. Delta links Meridian Cold Storage and Harbour Packaging to North depot and East packaging plant, three assets, Amina and Chidi, configurable checklists, and WO-1048 through WO-1052.

Fixtures use `2026-10-11T08:00:00+01:00` in `Africa/Lagos`. This is a sample clock, not today's real date or an SLA policy. Existing jobs include Assigned, Accepted, and On site, dated and undated work. Due dates are not appointment windows.

`TechnicianService` provides assignment-scoped paginated reads and tenant-scoped site/asset/checklist context; `AuthService` manages mock sessions and membership selection; `LocalCommandService` owns session drafts; `MobileSupportService` owns supporting reads and explicit session-only preferences/notification/demo-queue commands. Responses are detached from fixtures; the composition boundary selects adapters. These are useful patterns, not web service contracts to reuse unchanged.

Current mobile `Membership` requires `technicianId`; current `WorkOrder` requires `assignedTechnicianId`, asset, and checklist IDs. Web administration needs non-technician memberships and unassigned Draft records. Model these explicitly in web-only types; do not alter mobile types or silently widen their contracts. Whether asset/checklist links can be omitted in real jobs remains unresolved.

## 3. Separate role workflows

| Persona    | Primary workflow                                                                                                                                                                                                            | Prototype boundary                                                                                                                                    |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| Dispatcher | Select organization → inspect queue/board → open job → create Draft with linked site/asset/checklist → review technician assignments → assign Draft → verify board and record updates                                       | Proposed demo creation/assignment only; no technician execution, arbitrary lifecycle changes, reassignment of active work, or scheduling optimization |
| Manager    | Select organization → inspect attention queue and status distribution → filter by due date/site/technician → inspect job, evidence, checklist, acknowledgement, and activity → review team workload and descriptive reports | Read-oriented oversight; no assumed closure, cancellation, signature waiver, or SLA adjudication powers                                               |
| Technician | Open assigned job → execute checklist/evidence → review completion and acknowledgement on device                                                                                                                            | Remains in Expo; no duplicate web execution UI or elevated access for technician demo accounts                                                        |

Proposed demo capabilities: dispatcher can view organization operational records, create Drafts, and assign eligible Drafts; manager can view operational records and reports. Both can inspect team/site/asset context. Owner administration remains deferred. These are reviewable demo choices, not approved production RBAC. A manager is not automatically a dispatcher, and the mobile technician demo account gains no new role.

Assignment demo semantics: one active technician from the current organization, only from Draft to Assigned, with one atomic mock update to the work order, assignment record, and demo activity event. Recheck membership, capability, record version, and linked tenant IDs at command execution. Reject stale or duplicate submissions without partial changes. Reassignment, assignment acceptance, capacity enforcement, qualifications, and assignment alerts need later rules. Plan approval authorizes these commands for the demo only.

## 4. Application architecture

### Isolation and structure

Use an independent npm application at this workspace root; run commands from `/home/prime/Documents/projects/fieldops-web`. Leave the mobile package manifest and lockfile unchanged. Do not introduce a monorepo migration or shared package extraction. At implementation time choose compatible stable Next.js/React/Tailwind versions from their official documentation and pin the resulting lockfile; version selection is not part of this planning deliverable.

```text
fieldops-web/
  package.json, package-lock.json, tsconfig.json, Next/Tailwind/lint config
  public/brand/                    approved SVG and licensed local fonts
  src/app/
    layout.tsx, globals.css        font/token setup and provider composition
    (auth)/sign-in/page.tsx
    organizations/page.tsx
    (workspace)/org/[organizationId]/
      layout.tsx                  session/scope gate and WorkspaceShell
      board/page.tsx
      work-orders/page.tsx
      work-orders/new/page.tsx
      work-orders/[workOrderId]/page.tsx
      technicians/page.tsx
      technicians/[technicianId]/page.tsx
      customers/page.tsx
      customers/[customerId]/page.tsx
      sites/page.tsx
      sites/[siteId]/page.tsx
      assets/page.tsx
      assets/[assetId]/page.tsx
      exceptions/page.tsx
      reports/page.tsx
      settings/page.tsx
  src/features/                   session, work-orders, dispatch, monitoring,
                                  team, facilities; add only as implemented
  src/domain/                     web models, lifecycle vocabulary, query types
  src/services/contracts/         typed use-case interfaces
  src/services/mock/              linked seeds, session store, adapters, clock
  src/services/index.ts           adapter/provider composition boundary
  src/shared/ui/                  accessible web primitives
  src/shared/layouts/             shell and list/detail/form layouts
  src/shared/theme/               source-aligned CSS tokens
  tests/                          focused integrity, command, and flow checks
```

Route groups organize code without changing URLs. Organization-prefixed URLs make deep links unambiguous, but membership validation is still required. Thin route files assemble feature views; components never import seed arrays or call transport directly.

### Rendering and state

Use Server Components for static layout and composition; use explicit client boundaries for mock session gates, interactive forms, filters, board views, and data consumers. Session-scoped mutable mocks live in one browser provider per running application, never in a module-global server store shared between users. Workspace routes show a stable loading gate until session resolution; inaccessible direct URLs show an unavailable/access state without record data.

For this small mock prototype, use React context for session/service composition and a small resource hook plus store subscriptions for reads and post-command refresh. Keep form state local. Put applied filters, sort, pagination, and board/list selection in URL search parameters; retain list context on return from detail. Derive counts and reports from the same store/query predicates. Avoid Redux, Zustand, and TanStack Query until a concrete need justifies them; HTTP integration can introduce query caching behind feature hooks later.

Each request captures organization and membership context. Abort or ignore results when scope changes; clear organization caches and selections, and guard unsaved forms before switching. Sign-out clears session demo changes; invalidate pending writes so they cannot repopulate cleared stores. Browser refresh resets the in-memory demo, disclosed in the interface. No localStorage credential storage or durable offline claim.

The eventual Express backend remains the business authority. Future HTTP adapters implement approved OpenAPI/shared DTOs with runtime validation, tenant/RBAC enforcement, version/conflict handling, and secure media access. No Next API routes, database, JWT emulation, or backend proxy are needed for the initial prototype. Adapter replacement will still require real authentication and error/loading integration; it is not a promise of zero UI changes.

## 5. Navigation and screen inventory

Workspace chrome: compact FieldOps brand, active organization switcher, role/identity, demo indicator, and sign-out. Sidebar groups: **Operations** (Work board, Work orders, Attention); **People and places** (Technicians, Customers, Sites, Assets); **Management** (Reports, Workspace). Work orders are the canonical record hub. Default dispatcher landing is Work board; default manager landing is Attention. Hide Reports from the proposed dispatcher demo and enforce the same capability gate on direct navigation.

| Screen / route suffix               | Purpose and interactions                                                                                                                     | Delivery                        |
| ----------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------- |
| `/sign-in`, `/organizations`        | Fictional dispatcher/manager demo identities; membership selection; invalid credential/access states; no public registration                 | Phase 1                         |
| `/board`                            | Organization work grouped by canonical lifecycle; counts, date/site/technician filters, linked record summaries, list alternative            | Phase 2                         |
| `/work-orders`                      | Search reference/title/site, status/assignee/site/due filters, sort, pagination, create action for dispatcher                                | Phase 2                         |
| `/work-orders/[id]`                 | Reference/status/due/assignment; instructions; linked customer/site/asset; read-only checklist, evidence, acknowledgement, and demo activity | Phase 2                         |
| `/work-orders/new`                  | Linked record selectors, title/instructions, explicit due-date handling, review and save demo Draft                                          | Phase 3                         |
| Assignment dialog on job            | Eligible technician list with current assigned-job counts, confirm selection, inline errors and busy state                                   | Phase 3                         |
| `/technicians`, `/technicians/[id]` | Roster and linked assignments; counts are workload context, not availability or capacity                                                     | Phase 3                         |
| `/exceptions` (label: Attention)    | Unassigned Drafts, overdue open work, and work awaiting acknowledgement; inspect linked job and explain each predicate                       | Phase 4                         |
| `/reports`                          | Manager-only descriptive counts by lifecycle/technician/site with date/filter definitions and links to source records                        | Phase 4                         |
| `/customers`, `/customers/[id]`     | Customer directory, sites, linked work; read-only                                                                                            | Phase 4                         |
| `/sites`, `/sites/[id]`             | Customer/address/contact/access notes, equipment, linked work                                                                                | Phase 4                         |
| `/assets`, `/assets/[id]`           | Identification, site, limited labeled service history, linked work                                                                           | Phase 4                         |
| `/settings` (label: Workspace)      | Read-only organization/timezone and current membership; demo reset with consequences; sign-out                                               | Phase 1 minimal; Phase 4 finish |

All organization routes have `/org/[organizationId]` prefix. Detail sections may use accessible tabs and URL section parameters if needed; do not create a route for each small panel. Evidence preview is a labeled dialog with full-image/error states. Activity stays on the job detail initially; it identifies sample user/system events and never presents itself as a production immutable audit log.

No drag-and-drop status changes: board columns communicate state. Assignment uses an explicit dialog. No calendar schedule, map, live location, inbox, billing, inventory, invitation wizard, organization creation, or template builder in the first prototype. Use a compact stage selector/list alternative to eight columns at ordinary laptop widths rather than forcing every stage into cramped lanes.

## 6. Shared components and reusable layouts

| Layer                  | Reusable pieces                                                                                                                                                                                     |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Layouts                | EntryLayout; WorkspaceShell with sidebar/header; RecordListLayout with toolbar/count/pagination; RecordDetailLayout with main record and context rail; FormLayout with review/actions               |
| Operational components | WorkOrderRow, WorkOrderSummary, LifecycleLabel, DueLabel, AssigneeCell, OrganizationSwitcher, RecordLink, ChecklistReadout, EvidenceGallery, AcknowledgementSummary, ActivityTimeline, AttentionRow |
| Web primitives         | Button, labeled Field/Select/Textarea, FilterBar, semantic DataTable, Dialog, Tabs, Breadcrumbs, pagination, confirmation dialog, inline feedback, skeleton/empty/error/access panels               |

Primitives receive props and callbacks, not business policy or services. Feature hooks own loading and commands; domain helpers own date/lifecycle presentation predicates. Avoid a universal dashboard widget system or configurable form engine. Reuse layouts and semantics, not React Native components.

Every list/detail supports initial loading, empty data, empty filtered results, unavailable record, initial/partial read failure, retry, and denied access. Refresh retains available content. Forms preserve input on failure, prevent duplicate submission, focus errors, and guard unsaved exits. Simulated offline makes commands unavailable and explains their limits; cached in-memory data is labeled as such.

## 7. Desktop FieldOps design adaptation

Preserve the approved operational character: chalk `#F5F3ED`, graphite `#20272B`, white working surfaces, safety orange `#C94B16` with pressed `#A83C10`; supporting ink `#56616A`, separators `#CDD2D4`, control borders `#78838A`, active/focus `#245B82`, success `#216447`, warning `#855600`, danger `#A52E36`. Map these once into CSS variables and Tailwind semantic utilities; do not scatter raw values through components.

Use IBM Plex Sans regular/medium/semibold for content and IBM Plex Sans Condensed semibold for headings. Bundle licensed font files locally and preserve OFL notices; use system fallbacks. Reuse the approved `assets/brand/fieldops-mark.svg`, maintaining its 37:45 proportions, with the FieldOps wordmark. Do not regenerate the logo or add a generic dashboard mark.

Use ruled operational tables, aligned references and dates, rectangular status labels, readable job titles, and restrained orange primary actions. No hero charts, ornamental gradients, repeated floating metric cards, faux industrial textures, or pervasive pill badges. Counts belong to work groups and filters. Board items carry reference, title, site, technician, status, and due context rather than decorative avatars.

Adapt the 4/8/12/16/24/32 spacing scale and 4/8/12 label/control/container radii. Start with approximately 224px sidebar, 24–32px content gutters, 24/30 page headings, 20/26 section headings, and 14–16px operational text; verify these in rendered review. Dense tables retain natural row growth and readable long content. At wide widths use a main record plus context rail; at narrower widths stack sections. Collapse navigation below laptop width, provide list alternatives to boards, and keep key actions reachable at 200% zoom. Do not copy the technician tab bar onto desktop.

Use semantic tables, visible keyboard focus, a skip link, labeled icon controls, keyboard-operable dialogs with focus restoration, and textual status/due indicators. Retain 44px practical action targets, particularly for touch use. Check rendered WCAG AA contrast, reduced-motion behavior, screen-reader announcements, long titles/addresses, and full keyboard workflows. Horizontal table scrolling must not be the only way to understand a job on small screens.

## 8. Centralized services and linked demo data

### Proposed service boundary

| Contract          | Responsibilities                                                                                   |
| ----------------- | -------------------------------------------------------------------------------------------------- |
| WebSessionService | Restore/sign in/out, validate memberships, select organization, resolve proposed demo capabilities |
| WorkOrderService  | Scoped filtered/sorted/paginated lists, detail sections, create demo Draft, assign eligible Draft  |
| DirectoryService  | Customers, sites, assets, technician roster and related records                                    |
| MonitoringService | Attention groups and descriptive report aggregates using the same records and filters              |

Service inputs include explicit organization/user/membership scope, query parameters, and optional abort signal. Mutations include expected record version and operation ID for duplicate protection. Use typed validation/access/not-found/conflict/unavailable errors. Return detached values and consistent page metadata; do not fetch every page in a screen then locally pretend to paginate a production list. Keep mock filtering/pagination inside the adapter.

All adapters share one normalized per-session store. Base seeds remain immutable; reset creates a fresh linked store. Save commands validate references and publish changes only after atomic success. A successful assignment updates queue, board, technician workload, attention results, detail, and activity from that same state. Deliberate latency/error previews are centralized, deterministic, and distinct from real connectivity.

### Fixture plan

Carry forward mobile entity IDs/names and the fixed sample clock in web seed data, with source provenance documented. Copy the small reviewed domain data into the independent web mock layer; do not import Expo modules or symlink across app boundaries. Eventual shared DTO extraction belongs to backend contract work. Cross-app identity consistency does not mean runtime synchronization.

- Retain Delta's existing five jobs with their original statuses, due values, assignees, site/asset/checklist links. Keep Coast as an empty organization and a tenant-isolation test case.
- Add separate fictional dispatcher and manager identities/memberships, without technician IDs; include a valid multi-organization membership to exercise switching.
- Add a modest set of explicitly web-only fictional Draft/unassigned, En route, Work completed, Customer confirmed, and Closed records. Keep references unique within organization. Include a technician with no assigned jobs and jobs with missing optional context.
- Model Customer → Site → Asset and WorkOrder → Site/Asset/ChecklistDefinition consistently. For the initial form, use existing linked site/asset/checklist choices; optionality and service-category-driven templates await review.
- Store Assignment as its own linked record; initial prototype has one active assignee. Web Draft has a null assignee. Do not manufacture scheduled windows, technician shifts, skill ratings, priority values, or capacity scores.
- Add versioned checklist responses, fictional before/after evidence with local licensed/sample assets, acknowledgement samples, and chronological user/system activity linked to later-stage sample jobs. Never use mobile temporary camera URIs as web images or infer an actual customer signature from a drawn placeholder.
- Evidence has explicit sample availability/transport labels, separate from lifecycle. Missing media has a per-file state. Checklist `false` and numeric `0` remain valid answers; required flags are sample definitions, not global completion rules.
- Use the same sample clock for all due indicators and reports, prominently labeled “Demo date: 11 October 2026 · Africa/Lagos.” A form accepting a date must preserve date-only semantics; timed input must disclose the organization timezone. Do not silently convert a date to a midnight deadline.

Prototype attention predicates: unassigned Draft; due timestamp before demo clock for open states excluding Work completed, Customer confirmed, and Closed; Work completed awaiting acknowledgement without an invented age threshold. Date-only due values become overdue only after the sample local date. These are labeled presentation proposals requiring review. Overdue is not an SLA breach. Reports show counts and declared scopes; acceptance time, on-time completion percentage, evidence-blocked jobs, and sync failure rate stay unavailable until definitions and source events exist. No seeded KPI percentages.

Prototype state lasts only within the running browser session. Display persistent mock-mode context, confirm reset/sign-out consequences, and explain refresh loss on editable flows. There is no polling or real-time mobile feed, file upload, production notification delivery, or durable outbox.

## 9. Implementation phases and review gates

| Phase                              | Deliverable                                                                                               | Exit criteria                                                                                                                                                     |
| ---------------------------------- | --------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0 — Planning (this deliverable)    | Architecture, workflow distinction, inventory, domain gaps and demo proposals                             | Review target checkout, primary journey, demo capability/assignment/date proposals; implementation authorized by plan approval                                    |
| 1 — Isolated foundation            | Root application, fonts/brand/tokens, responsive shell, session and organization gates, linked seed store | Mobile files unchanged; independent web scripts; role/scope switching and empty Coast work; no cross-user server mock state                                       |
| 2 — Readable operational workspace | Work-order list/board/detail, linked context, read-only execution sections, loading/empty/error states    | Dispatcher and manager can inspect one consistent record graph; filters/back navigation/keyboard work; design review at laptop and wide desktop                   |
| 3 — Dispatcher demo loop           | Draft form, assignment dialog, team workload; atomic mock commands                                        | Create → assign → inspect updates all dependent views; validation/stale/failed/duplicate submissions do not partially mutate; reset/sign-out behavior is explicit |
| 4 — Manager and directories        | Attention queue, descriptive reports, customer/site/asset views, finished workspace screen                | Every count links to matching records; no SLA claims; manager and dispatcher direct-route gates match demo capabilities                                           |
| 5 — Prototype polish               | Responsive refinement, accessibility, failure previews, reproducible demo walkthrough and handoff notes   | End-to-end journeys pass, no inaccessible essential actions, consistent fixtures, documented limitations; web production build succeeds                           |

Implement one coherent read journey before expanding secondary screens. No backend, deployment, durable offline work, or mobile changes are hidden inside these phases. Review the workflows with at least two potential users before expanding scope, following the PRD's usability risk guidance.

Validation during implementation: web typecheck, lint, formatting, production build; focused fixture integrity/tenant isolation/command atomicity/version tests; a small browser flow suite for dispatcher create/assign and manager inspection, switch/sign-out, and denied direct links. Exercise empty/filtered-empty, unavailable records, read failure/retry, failed command with retained form, long data, keyboard/dialog behavior, and narrow/zoomed layouts. Verify the change set contains only authorized files in the independent web workspace. Planning alone does not require application test runs or establish UI QA.

## 10. Unresolved decisions and deferred rules

| Decision                                                                                                   | Safe prototype treatment                                                                                  | When needed                                                  |
| ---------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| Correct repository/worktree                                                                                | Plan saved here; mobile read-only in sibling repo                                                         | Resolved before implementation                               |
| Dispatcher/manager/owner permission matrix, membership lifecycle and historical access                     | Explicit proposed demo capabilities; technician denied console; no owner admin UI                         | Demo capabilities before Phase 1; production RBAC before API |
| Create/assign permissions, assignment cardinality, reassignment, qualifications/capacity, concurrent edits | Draft → single-assignee Assigned only, proposed mock rule with version guard                              | Before Phase 3; active-work reassignment deferred            |
| Required creation fields, optional asset/checklist, service categories, checklist selection                | Existing linked selections; no category policy or template editor                                         | Before form finalization                                     |
| Due-date granularity, timezone/date grouping, priority definitions and SLA calendars/thresholds            | Explicit sample clock/timezone; no priority enum or SLA metrics; attention predicates marked as proposals | Date behavior before Phase 3; SLA/priority later             |
| Transition actors, closure, blocked/cancelled/recovery, reopening                                          | Read-only lifecycle; no override/cancel/close buttons                                                     | Before lifecycle commands                                    |
| Evidence counts/types, note edits, completion prerequisites, signature timing/waivers/legal wording        | Read-only samples, no approval/waiver/capture commands                                                    | Before completion integration                                |
| Offline reassignment, idempotency, media ownership, conflict resolution and durable replay                 | Mock commands only; no real sync management or conflict resolution                                        | Backend/offline phase                                        |
| Report definitions, event provenance, audit completeness, retention and media access                       | Descriptive linked counts and explicitly sample activity/history                                          | Before real reports/media                                    |
| Invitations, organization onboarding, push delivery, account recovery                                      | Read-only workspace and fictional demo credentials; no invitation emails or reset flow                    | Separate approved administration scope                       |

Recommended initial review: approve the dispatcher create/assign journey and manager attention/inspection journey, the proposed screen ordering, the in-memory demo limits, and the restricted demo capability/date rules. The checkout location is resolved by the clarification above. Remaining business rules can stay deferred without blocking a polished frontend prototype.
