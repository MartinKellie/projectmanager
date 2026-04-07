# Plan My Day: Current Logic and Reasoning

This document describes how `Plan My Day` currently works in the live codebase, including data inputs, scoring, AI planning, draft approval, and persistence.

## 1) What triggers planning

`Plan My Day` is currently manual-only.

- The user clicks `Plan My Day` in the Today Focus UI.
- If there is no daily intent (or the day is skipped), the UI falls back to a default `balanced` bias.
- There is no startup auto-run draft generation path at present.

Source:
- `components/focus/today-focus.tsx`

## 2) Inputs consumed by the planner

The planner gathers three top-level input groups:

1. Projects (`getUserProjects`)
2. Existing actions (`getUserActions`)
3. Today intent (`getTodayIntent`)

It then gathers additional signal data for each project:

- `deadlineRisk`
- `financialPain`
- `confidenceScore`
- `staleness`
- `actionsCompletedLast7Days`
- `timeLoggedLast7Days`

`deadlineRisk`, `financialPain`, and `staleness` are derived via `calculateProjectHealth`. Recent action/time metrics are computed from Firestore actions/time logs for the past 7 days.

Source:
- `services/planner.ts`
- `services/daily-intent.ts`

## 3) Heuristic scoring model

Before AI is called, every project gets a deterministic heuristic score based on the selected `planBias`.

## 3.1 Risk-first

Prioritises urgency and risk:

- `deadlineRisk * 0.5`
- `financialPain`: `risk => +40`, `watch => +20`, otherwise `+0`
- `staleness * 0.1`

## 3.2 Momentum-first

Prioritises movement and confidence recovery:

- `staleness * 0.4`
- `actionsCompletedLast7Days * 5`
- `timeLoggedLast7Days * 0.1`
- `confidenceScore * 0.2`

## 3.3 Balanced

Mixes risk, momentum, and confidence:

- `deadlineRisk * 0.3`
- `financialPain`: `risk => +30`, `watch => +15`, otherwise `+0`
- `staleness * 0.2`
- `actionsCompletedLast7Days * 3`
- `timeLoggedLast7Days * 0.05`
- `(100 - confidenceScore) * 0.15` (lower confidence increases priority)

Scores are rounded and projects are sorted descending before AI prompting.

Source:
- `services/planner.ts`

## 4) AI stage: prompt, response, and fallback

After heuristic ranking, the planner sends an AI prompt that includes:

- user intent text
- selected plan bias
- formatted project signals
- map of top project names to project IDs
- list of existing surfaced actions
- output constraints (3-5 actions, max focus cap, rationale per action)

The planner expects JSON output with:

- proposed actions (`text`, `projectId`, `rationale`)
- `tensionCallouts`
- `anchorProjectId`
- `anchorRationale`

If parsing fails, planner falls back to a deterministic plan:

- choose top scored projects (up to 5)
- generate generic actions (`Work on {project.name}`)
- set rationale to score-based explanation
- set anchor to top project

A hard cap is enforced: proposed actions are truncated to `FOCUS_ACTIONS_MAX`.

Source:
- `services/planner.ts`

## 5) Draft creation in UI

Planner output is turned into a reviewable draft in Today Focus:

- `proposedActions` and `tensionCallouts` are displayed
- `anchorProjectId` is retained
- `plannerContext` is built as structured metadata:
  - `summary`
  - `inputSignals`
  - `planningFactors`
  - `selectionBasis`
  - `generationMeta` (`source`, `generatedAt`)

The draft is editable before approval:

- reorder draft actions
- edit text
- remove actions
- regenerate draft

Source:
- `components/focus/today-focus.tsx`

## 6) Approval path and task creation

On `Approve and save plan`, the UI runs this flow:

1. Creates actions for each draft item (`createAction`)
2. Writes daily plan (`createOrUpdateDailyPlan`) with:
   - `planBias`
   - `anchorProjectId`
   - `proposedActionIds`
   - `finalActionIds`
3. Approves today plan record (`approveTodayPlanRecord`) with:
   - `intent`
   - structured `plannerContext`
   - approved action IDs
   - expected record version (stale-write guard)

`approveTodayPlanRecord` persists:

- status -> `approved`
- `approvedAt` (first approval)
- split ordered IDs into `focusActionIds` and `queuedActionIds`
- `addedTodayActionIds`
- immutable `initialPlanSnapshot` (set only if absent)
- history event (`approved`)
- incremented record `version`

Source:
- `components/focus/today-focus.tsx`
- `services/daily-plan-record.ts`

## 7) Post-approval execution semantics

## 7.1 Lifecycle boundary

`DailyPlanRecord` status is authoritative:

- `draft`
- `skipped`
- `approved`

Only `approved` records are treated as active execution contracts.

## 7.2 Focus/queue ordering authority

The UI only enforces persisted focus/queue ordering when status is `approved`. Otherwise, actions are shown by `orderIndex`.

## 7.3 Stale-write protection

Tier-1 plan mutations use optimistic concurrency via `version`:

- client sends `expectedVersion`
- service compares against current record version
- mismatch returns `stale_write_conflict`
- UI reloads latest state and shows sync warning

This is used for:

- approval
- move up/down
- reorder in-list
- move across focus/queue

Source:
- `services/daily-plan-record.ts`
- `components/focus/today-focus.tsx`

## 8) Relation to daily startup intent

Daily startup creates intent and updates `DailyPlanRecord` lifecycle:

- intent save -> upsert record to `draft`
- skip -> set record to `skipped`
- approval -> transitions to `approved`

This keeps planning state aligned with user intent and explicit approval.

Source:
- `components/focus/daily-startup-modal.tsx`
- `services/daily-intent.ts`
- `services/daily-plan-record.ts`

## 9) Known current limitations and gaps

1. Conversational refinement UI is still a placeholder (`TODO`) and does not re-compose plans yet.
2. In `services/planner.ts`, prompt JSON sample uses `actions`, but parser validation checks `result.proposedActions`; this can cause parse-path fragility depending on model output shape.
3. AI response quality/structure is model-dependent; fallback exists but is intentionally simple and generic.
4. Draft timer label still supports `'auto'` source text even though auto-plan generation path was removed.

Source:
- `components/focus/today-focus.tsx`
- `services/planner.ts`
