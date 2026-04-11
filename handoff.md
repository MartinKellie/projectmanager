# Handoff

## Current branch
- **`business_client`** — create from latest `plan_my_day` (or continue here after the wrap-up commit).

## Last closed work (`plan_my_day` → v0.2.8; tip matches `business_client`)
- **Plan My Day**: `services/plan-my-day/` — planner composition, ranking, brief planning context (ISO + UK dates in Timescale), signals, tests.
- **Project brief**: `services/project-brief/` — parse/update brief, Gemini + rules extraction, **combined extraction corpus** (project notes + desired outcome + composed brief body so budget/timescale are not missed), **Composer source notes** section for verbatim composer text, timescale date resolution (`resolve-timescale-dates.ts`, `extract-timescale-from-notes.ts`).
- **Brief create UI**: `components/projects/project-brief-create-flow.tsx` / modal — fill + create paths merge extractions from full composer context.
- **Scope import**: applies to **existing** projects only (`applyScopeImportToExistingProject`); modal requires a project; **detail scope** opens the same import modal with `initialProjectId`.
- **Scope helpers**: merge extracted fields with existing project; heuristic single-line scope; enrichment post-pass.
- **Focus Hub / Today**: dual-ingestion strip, partition tweaks, plan reason labels (see modified `components/focus/*`, `lib/today-focus-partition.ts`).
- **Scope diagnostics** (GEM direction): `services/scope-import/diagnostics*.ts`, README under `services/scope-import/`.

## Version
- **`package.json`**: `0.2.8` — keep footer (`NEXT_PUBLIC_APP_VERSION`) in sync via fresh build/deploy.

## Plan to execute next (this branch)
- **Business ↔ Client model and flows** per spec:
  - **`business-client-spec-v2.md`** — rules: Client requires Business; Business requires at least one Client; creation order and fields.
- Likely touch: businesses/clients services, types, Firestore shape, onboarding or settings UI, validation.

## Key files to read first (next session)
- `business-client-spec-v2.md`
- `types/database.ts` — `Business`, project `businessId` / `clientName` patterns today
- `services/businesses.ts` (or equivalent) — how businesses are loaded/saved

## Suggested new-chat opener
“Continue on branch **`business_client`** from `handoff.md`. Implement **`business-client-spec-v2.md`**: enforce Business/Client creation rules and data model, aligned with existing project linking.”
