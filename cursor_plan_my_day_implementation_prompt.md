# Cursor Implementation Prompt — Plan My Day

Implement **Plan My Day** in the existing codebase using the attached technical spec as the source of truth.

## Objective

Build a **deterministic, testable daily planning engine** that:
- takes **Today’s Intent**
- examines active projects and outstanding work
- produces an **ordered 5-task daily plan**
- uses **1 anchor task + 4 supporting tasks**
- supports **light AI judgment** within strict rules
- remains **stable during the day**
- is **editable by the user**
- does **not** turn into a time-based scheduler

This must feel like a **trusted assistant**:
- respects user intent
- can challenge it when justified
- always leaves final control to the user

---

## Important implementation constraints

### Keep this aligned with the existing project philosophy
This codebase already has a strong bias toward:
- deterministic behaviour
- traceability
- explainable logic
- minimal magic
- stable outputs

Follow that pattern here.

Do **not** implement this as an opaque AI-only planner.
Do **not** hide core ranking decisions in prompts.
Do **not** make the system unpredictable between runs.

The main planning logic should be deterministic and auditable.

---

## Read first

Use the existing project structure and conventions.
Read and follow the attached technical spec first.

Primary source:
- `plan_my_day_technical_spec.md`

Also inspect existing planning-related code before writing anything:
- current planner / deterministic planning code
- types and domain models
- any existing task / project / workstream structures
- current state management and persistence patterns
- current UI component conventions

Do not invent a parallel architecture if suitable patterns already exist.

---

## Build scope

Implement **v1 only**.

### Include
- Today’s Intent input in planning flow
- Plan generation
- ranking / selection logic
- task reason labels
- anchor + 4 supporting tasks
- user reorder/edit support
- completion flow
- “What next?” / continuation flow
- optional insertion of at most one new task after completion
- persistence for current day plan
- test coverage

### Do not include yet
- leftover from yesterday logic
- staleness / untouched-for-X-days logic
- time scheduling
- auto-regeneration based on time passing
- calendar blocking
- advanced behavioural adaptation
- heavyweight analytics
- LLM-only ranking
- multi-day forecasting

If a future enhancement is tempting, leave a clean seam for it but do not build it now.

---

## Expected behaviour

### 1. Inputs
The planner must consider:
- Today’s Intent
- active projects
- outstanding tasks/work
- due dates
- dependencies / blockers
- project stage
- completion state

### 2. Planner role
The planner acts as a **trusted assistant**, not a passive sorter.

That means:
- default to respecting Today’s Intent
- allow justified intervention when needed
- surface the reason clearly
- let the user override

### 3. Intervention triggers
Implement these only:

#### Hard signals
- overdue / due soon
- blockers / unblockers

#### Soft signal
- quick win

#### Context signal
- stage misalignment

Do not add more ranking dimensions unless required for the above.

### 4. Priority order
Use this logic:

1. resolvable blockers
2. due / overdue work
3. intent-aligned work
4. quick wins

Important:
- blockers are only top priority if actionable today
- quick wins must never dominate the plan
- plan should be balanced, not all-heavy or all-trivial

### 5. Output
Generate:
- exactly **up to 5 tasks**
- ordered, not time-based
- first item is the **anchor**
- remaining items are supporting tasks

If fewer than 5 suitable tasks exist, return fewer.
Do not pad with junk.

### 6. Labels
Each task gets exactly one reason label from:
- `Blocker`
- `Due`
- `Overdue`
- `Focus`
- `Quick win`

No multiple labels.
No custom synonyms.
No label stacking.

### 7. Effort awareness
Internally support rough effort:
- small
- medium
- heavy

Use this only to avoid unrealistic daily plans.
Do not expose it in UI unless already supported by existing patterns.

### 8. During-day behaviour
When a task is completed:
- mark it complete
- remove it from active list presentation

Do **not** regenerate the whole day.

Allow at most:
- **one newly inserted task**
- only when clearly justified by the existing trigger rules

Otherwise let the list shrink naturally.

### 9. Continuation flow
After completion:
- system should wait
- no intrusive auto-prompting
- when user invokes “What next?” / “Continue”, return the next logical step
- optionally insert one new task if justified

### 10. Editing
User must be able to:
- reorder plan items
- override plan decisions

But the generated plan should be logical enough that edits are usually unnecessary.

---

## Architecture requirements

Implement this cleanly and modularly.

### Strong preference
Create a dedicated module/service for Plan My Day logic, for example something like:

- `services/plan-my-day/types.ts`
- `services/plan-my-day/planner.ts`
- `services/plan-my-day/ranking.ts`
- `services/plan-my-day/labels.ts`
- `services/plan-my-day/persistence.ts`

Use actual project conventions if different, but keep concerns separated.

### Keep separate
- domain types
- ranking/scoring logic
- plan generation orchestration
- persistence
- UI rendering / components

Do not bury ranking logic in UI components.
Do not bury business rules in hooks unless that is already the project standard and still keeps logic testable.

---

## Data model expectations

Define or extend types for:

### Planning inputs
- today intent
- candidate tasks
- project stage
- dependency/blocker relationships
- due status
- effort estimate

### Daily plan
- plan id
- date
- today intent snapshot
- ordered items
- anchor item id
- source metadata / rationale if useful
- created at / updated at

### Plan item
- task/work item id
- title
- project/workstream reference
- order index
- reason label
- effort bucket
- status (`planned`, `done`, maybe `inserted`)
- whether user modified order
- whether AI inserted mid-day

Keep this minimal but sufficient for testing and persistence.

---

## API / service behaviour

If the app uses API routes or server actions, implement whichever pattern the codebase already prefers.

Need endpoints / actions equivalent to:

### Generate daily plan
Input:
- date
- today intent
- optional active project scope

Output:
- generated daily plan

### Update plan order / edits
Input:
- plan id
- reordered item ids / edits

Output:
- updated plan

### Complete task in plan
Input:
- plan id
- item id

Output:
- updated plan state

### Continue / What next
Input:
- plan id

Output:
- next recommended task state
- optional single inserted task

Do not introduce unnecessary endpoint complexity.

---

## Ranking / selection guidance

Keep the ranking explainable.

You may use a simple internal scoring model, but it must be:
- deterministic
- bounded
- easy to inspect in code
- easy to test

For example, treat signals as weighted selectors, not fuzzy vibes.

Need explicit handling for:
- overdue work
- due soon work
- actionable blockers
- strong intent alignment
- quick wins
- stage alignment / misalignment
- effort balancing

Avoid hidden heuristics that cannot be explained.

---

## UI expectations

I do **not** want major UI invention here.
Fit this into the existing app patterns.

### Assumptions
Because exact UI may already exist or be partially present:
- reuse existing screen/layout conventions
- reuse current card/list styling where possible
- avoid a flashy redesign
- keep plan presentation clean and calm

### Behaviour to support in UI
- show Today’s Intent
- show anchor task first
- show supporting tasks in order
- show one label per task
- allow reorder/edit
- allow complete
- show “What next?” / “Continue” action
- do not show a time schedule

Do not over-design.
The core value is logic, not ornament.

---

## Persistence expectations

Persist the current day’s plan so it is stable across reloads.

Need to preserve:
- date
- today intent snapshot
- generated ordering
- completion state
- user reorder state
- inserted replacement task state if used

Do not silently rebuild the plan on every load if a plan already exists for that day.
It should feel stable and authoritative.

Only regenerate when explicitly requested or when no plan exists.

---

## Testing requirements

Add strong tests.

### Unit tests
Cover:
- reason label assignment
- priority ordering
- blocker vs due behaviour
- intent alignment behaviour
- effort balancing
- max 5 task selection
- fewer-than-5 valid tasks
- no multiple labels
- no time-based logic

### Integration tests
Cover:
- generate plan from realistic task/project inputs
- persist and reload same plan
- reorder plan
- complete a task
- continue flow
- optional single-task insertion
- no full regeneration after completion
- stable outputs for same inputs

### Determinism tests
Given identical inputs:
- plan output should be identical
- ordering should be identical
- labels should be identical

This part matters.

---

## Edge cases to handle

Implement explicitly for:
- no active projects
- no valid tasks
- fewer than 5 valid tasks
- all tasks heavy
- only quick wins available
- user intent does not map neatly to available work
- conflicting urgent tasks from outside stated intent
- completed anchor task with remaining support tasks
- plan already exists for the day
- user reorders then completes tasks

Make sensible choices and document them in code comments where needed.

---

## Output quality standard

The resulting implementation should:
- feel calm
- feel reliable
- feel explainable
- not nag
- not thrash
- not overcomplicate the day

The product should feel like:
“Here is the smartest way to spend effort today”
not
“Here is a fragile AI timetable”

---

## Deliverables

Implement the feature completely enough that I can:
1. enter Today’s Intent
2. generate a daily plan
3. see 1 anchor + up to 4 supporting tasks
4. understand why each task is there
5. reorder/edit if needed
6. complete tasks
7. use “What next?” without the whole plan being rebuilt
8. reload the app and keep the same plan for the day
9. run tests proving the logic is stable

---

## Final instruction

Be disciplined.

Do not widen scope.
Do not add speculative features.
Do not replace deterministic logic with opaque AI behaviour.
Do not redesign half the app.

Implement **Plan My Day v1** cleanly, modularly, and in a way that fits the existing architecture.
