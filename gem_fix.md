# gem_fix.md

## Deterministic starter-task generation fix

### Goal
Make project starter-task generation **repeatable** for the same saved scope and the same saved workstream titles.

That means:
- same number of workstreams
- same number of starter tasks per workstream
- same ordering
- same output on repeated imports of the same content

No jazz hands. No roulette wheel. Same input, same structure.

---

## What is actually broken

The current flow has two instability points:

1. **The planner can still fall back to AI generation**
   - If `importCandidateWorkstreams` is empty or saved as `null`, `buildStructurePlan()` can route into `generatePlanWithAi(...)`.
   - That path is intentionally stochastic, so task counts and grouping drift.

2. **The global cap is applied in a way that starves later sections**
   - The system walks workstreams in order and keeps appending tasks until the total budget is spent.
   - Result: early sections can get 3 tasks while later sections get 1 or 0.

So even when the import looks good, the final structure is still unstable because the post-save generator is not locked down.

---

## The fix in one sentence

**Remove AI from starter-task shape generation and make the post-save planner fully deterministic, quota-driven, and anchored to saved workstream titles.**

---

## Recommended design

### 1) Never use `generatePlanWithAi()` for starter structure
For starter tasks, AI should not be deciding:
- how many sections exist
- how many tasks go in each section
- which section gets more than another

Keep Gemini for extraction if you want candidate workstream labels during import.

But once the project is saved, the starter-structure generator should be deterministic.

### 2) Always save a normalised workstream list
Do **not** persist `importCandidateWorkstreams` as `null` just because the review UI handed over an empty array.

Instead:
- normalise the submitted chips
- if empty, derive deterministic fallback workstreams from `scopeMarkdown` headings
- if still empty, use a fixed default set like:
  - Discovery
  - Delivery
  - Launch

That guarantees the planner always has anchors.

### 3) Use fixed task quotas per workstream
Do not let a global “first come, first served” cap decide distribution.

For example:
- if there are 3 workstreams → 3 tasks each = 9 tasks
- if there are 4 workstreams → 3 tasks each = 12 tasks
- if there are 5 workstreams → 3 tasks each = 15 tasks
- if there are 6 or 7 workstreams → 2 tasks each first, then round-robin a third task until the global max is reached

This keeps the structure looking intentional instead of half-finished.

### 4) Derive tasks from the scope text with deterministic rules only
For each workstream:
- match it to the best `##` section in `scopeMarkdown`
- extract bullet lines
- convert the first N eligible bullets into starter tasks
- if there are not enough bullets, use fixed fallback task templates

No model call needed.

### 5) Sort everything deterministically
Before persistence:
- sort workstreams by original saved order
- sort extracted bullets by source order
- dedupe tasks using stable slug keys
- trim using fixed quotas, not incidental iteration order

---

## Concrete implementation plan

## A. Fix project creation so workstreams never disappear

### File
`services/scope-import-create.ts`

### Change
Replace “save `null` when array empty” with a deterministic normalisation function.

### Proposed helper

```ts
function resolveImportWorkstreams(input: string[] | null | undefined, scopeMarkdown: string): string[] {
  const cleaned = normalizeCandidateWorkstreams(input ?? []);
  if (cleaned.length > 0) return cleaned;

  const derived = deriveWorkstreamsFromMarkdown(scopeMarkdown);
  if (derived.length > 0) return derived;

  return ["Discovery", "Delivery", "Launch"];
}
```

### Proposed save behaviour

```ts
const importCandidateWorkstreams = resolveImportWorkstreams(
  payload.importCandidateWorkstreams,
  payload.scopeMarkdown,
);
```

### Why
This removes the accidental branch where a cleared UI chip list silently turns deterministic planning into AI improvisation.

---

## B. Remove AI from `buildStructurePlan()` for starter generation

### File
`services/project-structure-plan.ts`

### Current bad shape

```ts
if (hasImportCandidateWorkstreams(project)) {
  return capPlan(planFromImportWorkstreams(project));
}

const aiPlan = await generatePlanWithAi(project);
if (aiPlan) return capPlan(aiPlan);

return capPlan(heuristicPlan(project.scopeMarkdown));
```

### Replace with

```ts
export function buildStructurePlan(project: ProjectForStructure): StructurePlan {
  const workstreams = resolvePlanningWorkstreams(project);

  const plan = planDeterministicallyFromScope({
    scopeMarkdown: project.scopeMarkdown,
    workstreams,
    maxTotalTasks: STRUCTURE_MAX_TOTAL_TASKS,
  });

  return capPlanDeterministically(plan);
}
```

### Add helper

```ts
function resolvePlanningWorkstreams(project: ProjectForStructure): string[] {
  const saved = normalizeCandidateWorkstreams(project.importCandidateWorkstreams ?? []);
  if (saved.length > 0) return saved;

  const derived = deriveWorkstreamsFromMarkdown(project.scopeMarkdown);
  if (derived.length > 0) return derived;

  return ["Discovery", "Delivery", "Launch"];
}
```

### Why
Starter structure should be infrastructure, not entertainment.

---

## C. Add deterministic workstream derivation from markdown headings

### New file
`services/project-structure-workstreams.ts`

### Behaviour
Parse `scopeMarkdown` and extract candidate workstream titles from headings such as:
- `##`
- maybe `###` if needed, but prefer `##` only for stability

### Example

```ts
export function deriveWorkstreamsFromMarkdown(scopeMarkdown: string): string[] {
  const titles = Array.from(scopeMarkdown.matchAll(/^##\s+(.+)$/gm))
    .map((m) => m[1].trim())
    .filter(Boolean);

  return normalizeCandidateWorkstreams(titles).slice(0, STRUCTURE_MAX_WORKSTREAMS);
}
```

### Why
It gives you a deterministic backup without invoking Gemini again.

---

## D. Replace `capPlan()` with quota-based distribution

### File
`services/project-structure-plan.ts`

### Problem with current behaviour
Current capping behaves like a buffet line:
first section gets a plate, second gets a plate, last section gets crumbs.

### New approach
Compute task quotas first.

### Proposed algorithm

```ts
function computeTaskQuota(workstreamCount: number, maxTotalTasks: number): number[] {
  if (workstreamCount <= 0) return [];

  const base = Math.min(3, Math.floor(maxTotalTasks / workstreamCount));
  const quotas = Array.from({ length: workstreamCount }, () => base);
  let used = quotas.reduce((a, b) => a + b, 0);

  let i = 0;
  while (used < maxTotalTasks) {
    if (quotas[i] < 3) {
      quotas[i] += 1;
      used += 1;
    }
    i = (i + 1) % workstreamCount;
    if (quotas.every((q) => q >= 3)) break;
  }

  return quotas;
}
```

### Examples
- 3 workstreams → `[3,3,3]`
- 4 workstreams → `[3,3,3,3]`
- 5 workstreams → `[3,3,3,3,3]`
- 6 workstreams → `[3,3,3,2,2,2]`
- 7 workstreams → `[3,2,2,2,2,2,2]`

This is predictable and fair.

---

## E. Make task extraction deterministic per workstream

### File
`services/project-structure-plan-from-import.ts`

### Behaviour
For each workstream title:
1. find the best matching `##` section using a stable scoring function
2. extract bullets in source order
3. clean bullet text deterministically
4. convert to task titles using fixed templates
5. fill shortfalls with fallback tasks from a static list
6. trim to the quota for that workstream

### Proposed skeleton

```ts
export function buildWorkstreamTasks(args: {
  workstreamTitle: string;
  scopeMarkdown: string;
  quota: number;
}): string[] {
  const section = findBestMatchingSection(args.workstreamTitle, args.scopeMarkdown);
  const bullets = section ? extractEligibleBullets(section.body) : [];

  const direct = bullets
    .map(toStarterTaskTitle)
    .filter(isGoodTaskTitle);

  const fallback = fallbackTasksForWorkstream(args.workstreamTitle);

  return stableUnique([...direct, ...fallback]).slice(0, args.quota);
}
```

### Rules for `toStarterTaskTitle()`
Keep them boring and consistent:
- “Define X”
- “Draft X plan”
- “Confirm X requirements”
- “Set up X workflow”
- “Review X dependencies”

Do not let style drift based on model mood.

---

## F. Make persistence honour plan quotas exactly

### File
`services/project-structure-generation.ts`

### Problem
The persistence layer currently acts as a second cap.
That means the generator and persister can disagree.

### Fix
Persist exactly the tasks already selected in the plan.
Do not re-apply a rolling total cutoff unless the plan is malformed.

### Rule
- planner owns quotas
- persister just writes what planner produced

### Guard

```ts
const totalPlannedTasks = plan.workstreams.reduce((sum, ws) => sum + ws.tasks.length, 0);
if (totalPlannedTasks > STRUCTURE_MAX_TOTAL_TASKS) {
  throw new Error("Deterministic structure plan exceeded max task budget");
}
```

---

## G. Keep AI only as an explicit opt-in enhancement

If you still want the AI planner around, fine — but move it behind a different flag.

Example:
- `generateStarterStructureMode: "deterministic" | "ai"`
- default = `"deterministic"`

That gives you:
- stable default behaviour for production
- optional AI playground mode for experimentation

Right now the bug exists partly because AI is being used as a fallback in what should be a predictable system path.

---

## Recommended patch shape by file

## 1. `services/scope-import-create.ts`
- add `resolveImportWorkstreams(...)`
- never persist `null` for starter-planning anchors unless the project truly has no scope text

## 2. `services/project-structure-plan.ts`
- remove call to `generatePlanWithAi(...)` from default path
- replace with deterministic planner
- replace greedy `capPlan(...)` with quota-based capping

## 3. `services/project-structure-plan-from-import.ts`
- accept per-workstream quota
- return exactly `quota` or fewer deterministic tasks
- use stable fallback task templates

## 4. `services/project-structure-workstreams.ts`
- new helper for deriving workstreams from markdown headings

## 5. `services/project-structure-generation.ts`
- persist exact planned tasks
- assert planner stays within total budget

## 6. `services/project-structure-plan-ai.ts`
- keep only if used by explicit non-default mode
- otherwise stop importing it into the production starter pipeline

---

## Acceptance criteria

The fix is done when all of these are true:

1. Importing the same scope file into 10 fresh projects produces the same:
   - workstream count
   - workstream titles
   - task count per workstream
   - task order

2. Clearing the chips in the review UI does **not** reintroduce randomness.

3. No workstream receives 0 tasks unless:
   - the total task budget mathematically requires it, or
   - the workstream has truly no extractable content and no fallback applies

4. The final task total never exceeds `STRUCTURE_MAX_TOTAL_TASKS`.

5. For 3 to 5 workstreams, every workstream gets exactly 3 tasks.

6. For 6 or 7 workstreams, distribution is deterministic and documented.

---

## Suggested tests

## Unit tests

### `resolveImportWorkstreams()`
- returns cleaned saved chips when provided
- falls back to markdown headings when chips empty
- falls back to default titles when no headings exist

### `computeTaskQuota()`
- 3 → `[3,3,3]`
- 4 → `[3,3,3,3]`
- 5 → `[3,3,3,3,3]`
- 6 → `[3,3,3,2,2,2]`
- 7 → `[3,2,2,2,2,2,2]`

### `buildWorkstreamTasks()`
- preserves source bullet order
- dedupes repeated bullets
- fills missing quota with fallback tasks
- does not exceed quota

## Integration tests

### Repeated import determinism
Run the same saved scope 10 times and assert deep equality on:
- `plan.workstreams[].title`
- `plan.workstreams[].tasks[]`

### Empty chip list behaviour
Save with empty review chips and assert:
- no AI planner invoked
- derived workstreams used
- output remains stable across runs

### Budget fairness
Create scope with 7 workstreams and lots of bullets. Assert quotas come out exactly as documented.

---

## Migration / rollout notes

1. Ship the deterministic planner first.
2. Leave the AI planner in the codebase only if it is behind an explicit opt-in flag.
3. Add logs for one release cycle:
   - planner mode used
   - number of workstreams
   - quota distribution
   - fallback source used (`saved`, `markdown`, `default`)
4. After verifying stable behaviour, remove old fallback paths if they are dead code.

---

## The plain-English version

Your current setup still lets the task generator “be creative” after the project is saved.
That is the bug.

The fix is to stop asking the model to invent the starter-task structure and instead build that structure from:
- saved workstream titles
- scope headings
- scope bullets
- fixed quotas
- fixed fallback templates

Same source in, same scaffolding out. That is what a project bootstrapper should do.

---

## My recommended final decision

**Make starter-task generation deterministic by default and remove `generatePlanWithAi()` from the normal post-save path.**

That is the clean fix.
Not “turn temperature down a bit.”
Not “tweak the prompt.”
Not “hope Gemini behaves today.”

Take the steering wheel away from the stochastic branch and this problem goes away.
