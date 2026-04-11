# Plan My Day — Technical Spec for Cursor

## Note on UI context

I do **not** have the live UI code or screen designs from the rest of the app in this chat. I only have the current project-state file (`where_we_are.md`) and this discussion. So this spec is designed to be:

- implementation-ready
- UI-agnostic where necessary
- aligned with the behaviour we defined
- easy for Cursor to map onto the existing codebase

Where I make structural assumptions, they are called out clearly.

---

## Goal

Implement **Plan My Day** as a daily planning engine that:

- takes **Today’s Intent** as user input at day start
- evaluates **active projects**, **outstanding work**, and **project stage**
- generates a **5-task ordered plan**
- behaves like a **trusted assistant**
- can **challenge user intent** when justified
- keeps the plan **stable during the day**
- allows **user override and manual reordering**

This feature should feel calm, intelligent, and explainable.

---

## Product Behaviour Summary

### Planning model
- The user starts the day by entering **Today’s Intent**
- The system evaluates available work
- The system generates:
  - **1 Anchor task**
  - **4 Supporting tasks**
- Each task gets **one short reason label**
- The output is **order-based**, not time-based

### During the day
- Completing a task removes it from the list
- The system does **not** auto-reshuffle the whole plan
- The system may add **at most one replacement task**, and only if justified
- The system should **wait for the user** to ask for the next step rather than interrupting automatically

---

# 1. Recommended implementation shape

For Cursor, the cleanest approach is to split this into:

1. **Domain types**
2. **Planning input normalization**
3. **Task candidate scoring / ranking**
4. **Plan generation**
5. **Plan mutation during the day**
6. **API endpoints / server actions**
7. **UI integration points**

This should be implemented as a **deterministic planning pipeline first**, with AI used only where explicitly desired later.

That matches the broader project direction already in place around deterministic behaviour and explainability.

---

# 2. Core domain model

## 2.1 Today’s Intent

Today’s Intent is a **focus steering signal**, not a direct task.

It represents the area of outstanding work the user wants to concentrate on today.

Examples:
- “Diagnostics”
- “Testing”
- “Shipping”
- “Client work”
- “Admin cleanup”

### Type

```ts
export type TodayIntent = {
  rawText: string;
  normalizedFocus?: string;
  createdAt: string; // ISO
};
```

### Notes
- `rawText` preserves user input
- `normalizedFocus` is optional and can be derived later using rules or AI mapping
- v1 can work with raw text + lightweight keyword matching

---

## 2.2 Project stage

The planner needs stage awareness because work should be interpreted differently depending on where a project is in its lifecycle.

Recommended stages:

```ts
export type ProjectStage =
  | "idea"
  | "planning"
  | "setup"
  | "implementation"
  | "testing"
  | "release"
  | "maintenance"
  | "paused";
```

If the app already has different naming, map to these conceptually rather than forcing a rename.

---

## 2.3 Planning task source shape

The planner needs a normalized task/work item shape independent of UI concerns.

```ts
export type PlanningTaskSource = {
  id: string;
  projectId: string;
  projectName: string;

  title: string;
  description?: string;

  status: "todo" | "in_progress" | "done" | "blocked" | "paused";

  stage?: ProjectStage;
  dueDate?: string | null;        // ISO
  lastTouchedAt?: string | null;  // ISO
  createdAt?: string | null;      // ISO

  isBlocking?: boolean;
  blocksTaskIds?: string[];

  effort?: "small" | "medium" | "heavy" | null;

  tags?: string[];
  workstreamId?: string | null;
  workstreamName?: string | null;

  // Optional future-facing fields
  priorityHint?: number | null;
  importanceHint?: number | null;
};
```

### Notes
- This is the **normalized planner input**, not necessarily the DB schema
- It is okay if some fields are missing in v1
- `lastTouchedAt` is future-useful even if not active in scoring yet

---

## 2.4 Daily plan types

```ts
export type PlanReasonLabel =
  | "Blocker"
  | "Due"
  | "Overdue"
  | "Focus"
  | "Quick win";

export type DailyPlanTask = {
  id: string; // daily-plan item id
  sourceTaskId: string;
  projectId: string;
  projectName: string;

  title: string;
  description?: string;

  label: PlanReasonLabel;
  position: number; // 1..5
  isAnchor: boolean;

  effort?: "small" | "medium" | "heavy" | null;

  rationale: {
    matchedIntent?: boolean;
    overdue?: boolean;
    dueSoon?: boolean;
    blocking?: boolean;
    quickWin?: boolean;
    stageMisaligned?: boolean;
  };

  createdAt: string; // ISO
  completedAt?: string | null;
};
```

### Why include both `label` and `rationale`?
- `label` is for UI
- `rationale` is for system transparency / debugging / analytics
- This avoids black-box behaviour without cluttering the front end

---

## 2.5 Daily plan record

```ts
export type DailyPlan = {
  id: string;
  date: string; // YYYY-MM-DD, local user date
  todayIntent: TodayIntent;

  tasks: DailyPlanTask[];

  status: "active" | "completed" | "archived";

  generationMeta: {
    generatedAt: string; // ISO
    version: string;
    totalCandidatesEvaluated: number;
    insertedTasksCount: number;
  };

  summary?: {
    anchorTaskId?: string;
    completedCount: number;
    anchorCompleted: boolean;
    anchorProgressed: boolean;
  };
};
```

---

# 3. Scoring and prioritisation model

## 3.1 Principles

The planner should be a **trusted assistant with bounded authority**.

That means:
- default to respecting Today’s Intent
- override only for meaningful reasons
- keep ranking explainable
- avoid over-complexity in v1

## 3.2 Signals to use in v1

### Primary signals
- overdue
- due soon
- blocks other work / unblocks work
- matches Today’s Intent

### Secondary signals
- quick win potential
- project stage alignment / misalignment

### Not active in v1 scoring
- untouched in X days
- leftover from yesterday
- advanced behavioral adaptation

---

## 3.3 Suggested ranking shape

Do **not** hardcode a giant opaque score and hope for the best.

Prefer a two-step model:

### Step 1 — classify candidate reasons
For each candidate, derive booleans like:

```ts
export type PlanningTaskSignals = {
  matchedIntent: boolean;
  overdue: boolean;
  dueSoon: boolean;
  blocking: boolean;
  quickWin: boolean;
  stageMisaligned: boolean;
  actionableToday: boolean;
};
```

### Step 2 — derive priority bucket + tie-break score

Recommended bucket order:

1. `blocking && actionableToday`
2. `overdue`
3. `dueSoon`
4. `matchedIntent`
5. `quickWin`
6. everything else

Then apply a small deterministic tie-break score inside each bucket.

Example:

```ts
export type PlanningCandidate = {
  source: PlanningTaskSource;
  signals: PlanningTaskSignals;
  priorityBucket: number; // lower = stronger
  tieBreakScore: number;
};
```

### Tie-break suggestions
Use deterministic tie-breakers such as:
- explicit priority hint
- due date proximity
- in-progress before untouched todo
- small before heavy only when otherwise equal
- stable lexical id fallback

This keeps output stable and testable.

---

# 4. Label assignment rules

Each chosen task must receive **one label only**.

## Label precedence
Use this precedence order:

1. `Blocker`
2. `Overdue`
3. `Due`
4. `Focus`
5. `Quick win`

So:
- if a task matches intent and is overdue, label = `Overdue`
- if a task is a blocker and due soon, label = `Blocker`

### Function shape

```ts
export function derivePlanReasonLabel(
  signals: PlanningTaskSignals
): PlanReasonLabel {
  if (signals.blocking && signals.actionableToday) return "Blocker";
  if (signals.overdue) return "Overdue";
  if (signals.dueSoon) return "Due";
  if (signals.matchedIntent) return "Focus";
  return "Quick win";
}
```

---

# 5. Plan generation rules

## 5.1 Task count
- Maximum 5 tasks
- Default target = 5
- If fewer than 5 meaningful candidates exist, it is acceptable to return fewer

Do **not** pad with junk just to reach 5.

## 5.2 Anchor selection
The first task is the **Anchor task**.

It should normally be the highest-priority task after ranking.

Typical anchor examples:
- actionable blocker
- most critical overdue item
- strongest intent-aligned item if no hard intervention is needed

## 5.3 Supporting tasks
Tasks 2–5 are supporting tasks.

The generator should try to:
- avoid 5 heavy tasks
- avoid 5 trivial tasks
- keep at least some connection to Today’s Intent unless strong override conditions dominate

---

## 5.4 Effort balancing

Effort is internal-only, but should influence selection.

### Recommended guardrails
- avoid selecting more than 2 heavy tasks where possible
- prefer at least 1 small or medium task in the 5
- quick wins should support momentum, not dominate the plan

This should be a balancing rule, not a hard stop if the real work is genuinely heavy.

---

## 5.5 Stage misalignment behavior

Stage misalignment should **not** usually force a task into the plan by itself.

Use it mainly to:
- reduce priority for tasks that don’t fit the project stage
- support intervention messaging if user intent strongly clashes with current stage

Example:
- user intent = “new features”
- project stage = `testing`
- planner may still include feature-related work, but should prefer testing-aligned tasks unless overridden

---

# 6. Trusted assistant behaviour

## 6.1 Intervention rule

The planner can challenge Today’s Intent when there is a stronger reason.

Examples:
- a blocker must be cleared first
- a task is overdue
- a due-soon item has real pressure

## 6.2 UX behaviour

When the system diverges from Today’s Intent, the UI should make that visible.

Example copy pattern:
- “You wanted to focus on Testing, but this blocker needs attention first.”

This is a UI concern, but the backend should support it by returning explanation metadata.

### Suggested API field

```ts
export type PlanInterventionSummary = {
  hasIntervention: boolean;
  reason?: "blocker" | "overdue" | "due_soon" | "stage_misalignment";
  message?: string;
};
```

---

# 7. During-day behaviour

## 7.1 Completion handling
When a task is completed:
- mark task complete
- remove or visually collapse it in the active plan
- do not regenerate the whole plan automatically

## 7.2 No automatic reshuffle
Do not:
- reorder the remaining tasks automatically
- replace multiple tasks at once
- regenerate because time has passed

Time-driven replanning is explicitly out of scope.

## 7.3 “What next?” flow
The user should be able to explicitly ask for the next step.

Only then may the system:
- suggest the next item already on the list, or
- insert **one** new task if justified

## 7.4 Replacement task rules
A replacement task may be inserted only when:
- there is a strong candidate not currently in the plan
- it materially deserves attention today
- insertion count remains controlled

### Guardrail
- max one insertion per completion event
- ideally cap insertions per day, for example `<= 2`

---

# 8. Success model

The system should not define success as “all 5 completed or failure”.

That creates the wrong pressure.

## Recommended success interpretation

### Strong day
- Anchor completed
- and additional meaningful progress happened

### Good day
- Anchor meaningfully progressed
- and at least one supporting task completed

### Weak day
- Anchor did not meaningfully move
- only minor work completed

This should affect end-of-day summaries later, but does not need to block v1 planning.

---

# 9. API design

This is the part most likely to help Cursor move quickly.

Assuming a typical app-router / server-action / REST-ish architecture, these are the useful service boundaries.

## 9.1 Generate daily plan

### Endpoint / action
`POST /api/plan-my-day/generate`

### Request
```ts
export type GenerateDailyPlanRequest = {
  date: string; // YYYY-MM-DD
  todayIntent: {
    rawText: string;
  };
  forceRegenerate?: boolean;
};
```

### Response
```ts
export type GenerateDailyPlanResponse = {
  plan: DailyPlan;
  intervention?: PlanInterventionSummary;
};
```

### Behavior
- fetch active projects + candidate tasks
- normalize into planner input
- derive signals
- rank candidates
- build plan
- persist plan
- return plan + intervention summary

---

## 9.2 Get active daily plan

### Endpoint / action
`GET /api/plan-my-day?date=YYYY-MM-DD`

### Response
```ts
export type GetDailyPlanResponse = {
  plan: DailyPlan | null;
};
```

---

## 9.3 Complete plan task

### Endpoint / action
`POST /api/plan-my-day/complete-task`

### Request
```ts
export type CompletePlanTaskRequest = {
  planId: string;
  planTaskId: string;
  completedAt?: string;
};
```

### Response
```ts
export type CompletePlanTaskResponse = {
  plan: DailyPlan;
};
```

### Behavior
- mark the plan task complete
- optionally mark underlying source task complete if product logic says so
- return updated plan
- do not auto-insert replacement here unless explicitly desired by UX flow

---

## 9.4 Continue / What next?

### Endpoint / action
`POST /api/plan-my-day/continue`

### Request
```ts
export type ContinueDailyPlanRequest = {
  planId: string;
};
```

### Response
```ts
export type ContinueDailyPlanResponse = {
  plan: DailyPlan;
  insertedTask?: DailyPlanTask | null;
  message?: string;
};
```

### Behavior
- inspect current remaining plan
- if no insertion is justified, return current plan and optionally identify next recommended task
- if insertion is justified, add at most one task and return updated plan

---

## 9.5 Reorder tasks

### Endpoint / action
`POST /api/plan-my-day/reorder`

### Request
```ts
export type ReorderDailyPlanRequest = {
  planId: string;
  orderedPlanTaskIds: string[];
};
```

### Response
```ts
export type ReorderDailyPlanResponse = {
  plan: DailyPlan;
};
```

### Notes
- user reordering is allowed
- preserve that override
- do not immediately “correct” it with background planner logic

---

# 10. Suggested service-layer functions

Cursor will move faster if this is split cleanly.

## 10.1 Candidate normalization

```ts
export function normalizePlanningTaskSources(
  rawProjects: unknown,
  rawTasks: unknown
): PlanningTaskSource[] {}
```

## 10.2 Intent matching

```ts
export function taskMatchesTodayIntent(
  task: PlanningTaskSource,
  todayIntent: TodayIntent
): boolean {}
```

Start simple:
- match against task title
- description
- tags
- workstream name
- project name

Later this can be upgraded.

## 10.3 Signal derivation

```ts
export function derivePlanningTaskSignals(
  task: PlanningTaskSource,
  todayIntent: TodayIntent,
  nowIso: string
): PlanningTaskSignals {}
```

## 10.4 Candidate ranking

```ts
export function buildPlanningCandidates(
  tasks: PlanningTaskSource[],
  todayIntent: TodayIntent,
  nowIso: string
): PlanningCandidate[] {}

export function rankPlanningCandidates(
  candidates: PlanningCandidate[]
): PlanningCandidate[] {}
```

## 10.5 Plan creation

```ts
export function createDailyPlanFromCandidates(args: {
  date: string;
  todayIntent: TodayIntent;
  candidates: PlanningCandidate[];
  version: string;
}): {
  plan: DailyPlan;
  intervention?: PlanInterventionSummary;
} {}
```

## 10.6 Continue logic

```ts
export function continueDailyPlan(args: {
  plan: DailyPlan;
  allCandidates: PlanningCandidate[];
}): {
  updatedPlan: DailyPlan;
  insertedTask?: DailyPlanTask | null;
} {}
```

---

# 11. Persistence suggestions

If you already have project/task tables, do **not** overload them with day-plan state.

Create a dedicated daily plan persistence layer.

## Recommended tables / collections

### `daily_plans`
- `id`
- `date`
- `today_intent_raw_text`
- `today_intent_normalized_focus`
- `status`
- `generated_at`
- `generation_version`
- `intervention_reason`
- `intervention_message`

### `daily_plan_tasks`
- `id`
- `daily_plan_id`
- `source_task_id`
- `project_id`
- `title`
- `label`
- `position`
- `is_anchor`
- `effort`
- `rationale_json`
- `completed_at`

### Why separate plan persistence?
Because the plan is:
- a snapshot
- user-editable
- day-specific
- not identical to the underlying project/task model

That separation will save pain later.

---

# 12. UI assumptions and recommended contract

I do **not** know the exact UI, but this is the best backend/UI contract to support it.

## Assumed screen flow

### Start-of-day screen
- prompt: “What do you want to focus on today?”
- user submits Today’s Intent
- system generates plan

### Plan screen
- top area may optionally show intervention summary
- anchor task shown first, visually emphasized
- tasks 2–5 shown below
- each task shows:
  - title
  - project/context
  - short reason label

### Interaction
- complete task
- reorder tasks
- tap “What next?” or “Continue”

### Not assumed
- no time blocks
- no live schedule pressure
- no auto-refresh chaos

---

# 13. Edge cases

## 13.1 Fewer than 5 valid tasks
Return fewer than 5.

Do not invent filler work.

## 13.2 All high-priority work is heavy
Allow multiple heavy tasks if that is the true state of work.
Balancing should help, not distort reality.

## 13.3 User intent has no obvious match
Still generate a plan from objective priorities.
Set more tasks based on blockers / due work.
Optionally return a mild note that intent could not be strongly mapped.

## 13.4 No urgent work exists
Lean more heavily on Today’s Intent and project-stage-appropriate progress.

## 13.5 User reorders the plan
Respect it.
Do not silently “fix” it later.

---

# 14. Test plan

Given the rest of the project is already emphasizing deterministic, traceable behaviour, this feature should also be tested that way.

## Unit tests
- signal derivation
- label precedence
- ranking bucket order
- anchor selection
- effort balancing rules
- continue/insertion guardrails

## Integration tests
- generate plan from realistic project/task fixture
- intervention summary appears when blocker overrides intent
- completing task does not full-regenerate plan
- continue endpoint inserts at most one task
- manual reorder persists correctly

## Determinism tests
Given identical planner inputs:
- output task ids and order should be identical
- labels should be identical
- anchor selection should be identical

---

# 15. Suggested implementation order

This is the order I would give Cursor:

## Phase 1 — domain + planner core
1. add planner domain types
2. add candidate normalization
3. add signal derivation
4. add ranking
5. add plan creation

## Phase 2 — persistence + API
6. persist daily plans and daily plan tasks
7. implement generate/get/complete/reorder/continue endpoints

## Phase 3 — UI hookup
8. connect start-of-day intent prompt
9. render anchor + supporting tasks
10. add labels, completion, reorder, continue

## Phase 4 — hardening
11. add tests
12. add determinism tests
13. add analytics / instrumentation if desired

---

# 16. Non-goals for v1

These should be explicitly excluded unless already trivial:

- leftover-from-yesterday logic
- staleness scoring
- time-based replanning
- automatic midday reshuffling
- deep AI reasoning for every ranking step
- complex productivity scoring UI

---

# 17. Final implementation summary

Cursor should implement Plan My Day as:

- a **deterministic planning pipeline**
- producing a **5-task ordered daily plan**
- driven by **Today’s Intent + real work state**
- with **1 anchor + 4 supporting tasks**
- each with **one short reason label**
- allowing **manual reorder**
- remaining **stable during the day**
- only evolving when the user explicitly asks what comes next

That gets you a strong v1:
- intelligent
- calm
- explainable
- easy to extend later
