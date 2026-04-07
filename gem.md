# Gemini scope and starter tasks: what runs, and why counts drift

This note is for investigating **why the same scope file can produce different numbers of project tasks / different tasks per “section”** when you test repeatedly. It contrasts **what the code is designed to do** with **what actually happens** in each path.

---

## Two separate Gemini calls (important)

| Stage | Purpose | Tasks in output? | Typical files |
|--------|---------|------------------|---------------|
| **A. Scope import extraction** | Project metadata + **candidate workstream labels** only | **No** — the prompt forbids tasks, backlog, sequencing | [`services/scope-import/extract-project-from-scope.ts`](services/scope-import/extract-project-from-scope.ts), [`services/scope-import/extract-project-from-scope-prompt.ts`](services/scope-import/extract-project-from-scope-prompt.ts), [`services/scope-project-extract.ts`](services/scope-project-extract.ts) |
| **B. Post-save starter structure** | Workstreams **with tasks**, milestones, open questions | **Yes** — this is where backlog starter tasks are invented | [`services/project-structure-plan.ts`](services/project-structure-plan.ts), [`services/project-structure-plan-ai.ts`](services/project-structure-plan-ai.ts), [`services/project-structure-plan-from-import.ts`](services/project-structure-plan-from-import.ts), [`services/project-structure-generation.ts`](services/project-structure-generation.ts) |

Re-testing “the same scope” usually changes **stage B** far more than **stage A**, unless you also change saved candidate workstreams or toggle starter generation.

---

## End-to-end flow (actual behaviour)

```mermaid
flowchart TD
  upload[Upload scope file]
  extract[runGeminiScopeExtractionPipeline]
  review[Review UI edit fields and candidate workstreams]
  save[createProjectFromScopeImport]
  gen{generateStarterStructure?}
  plan[buildStructurePlan]
  anchored{importCandidateWorkstreams nonempty?}
  det[planFromImportWorkstreams deterministic heuristics]
  ai[generatePlanWithAi Gemini temp 0.25]
  heur[heuristicPlan from markdown sections]
  cap[capPlan caps tasks and workstreams]
  persist[Create backlog actions max 15]

  upload --> extract --> review --> save --> gen
  gen -->|no| done1[No tasks from structure]
  gen -->|yes| plan --> anchored
  anchored -->|yes| det --> cap --> persist
  anchored -->|no| ai
  ai -->|null or throw| heur
  ai --> cap
  heur --> cap --> persist
```

### A. Extraction (on file pick)

1. [`runGeminiScopeExtractionPipeline`](services/scope-import/extract-project-from-scope.ts) calls Gemini with **temperature `0.2`** (low but not zero).
2. Response is parsed JSON → validated → **candidate workstreams** passed through [`normalizeCandidateWorkstreams`](services/scope-import/normalize-candidate-workstreams.ts) (dedupe, banned labels, cap **7**).
3. **Intended:** stable metadata + stable *labels* for work areas after normalisation. **Reality:** Gemini can still vary wording slightly run-to-run; normalisation reduces junk buckets but does not freeze phrasing.

### B. Save project

[`createProjectFromScopeImport`](services/scope-import-create.ts) writes the project, including:

- `scopeMarkdown`
- `importCandidateWorkstreams` — taken from the review form (see below). If the array is **empty**, this is stored as **`null`**.

If **“Generate starter structure after save”** is checked, [`generateProjectStructureFromApprovedScope`](services/project-structure-generation.ts) runs **once** per project (it **bails out** if `initialStructureSnapshot` already exists).

### C. Building the starter plan (`buildStructurePlan`)

[`buildStructurePlan`](services/project-structure-plan.ts) branches on **`importCandidateWorkstreams`**:

| Condition | Path | Task variability |
|-----------|------|--------------------|
| **At least one** non-empty trimmed title saved on the project | [`planFromImportWorkstreams`](services/project-structure-plan-from-import.ts) | **Mostly deterministic** for the same scope text + same titles: tasks come from bullet lines under the best-matching `##` section, or fixed fallback strings. Edge cases: different titles from extraction or manual edits change matching. |
| **None** saved (`null` / empty after trim) | First [`generatePlanWithAi`](services/project-structure-plan-ai.ts) (**temperature `0.25`**). If that fails, [`heuristicPlan`](services/project-structure-plan.ts) (markdown `##` sections). | **High variability** on the AI path: different workstream counts, different tasks per stream, different totals **each run**. Heuristic path is more stable given identical markdown. |

Then **[`capPlan`](services/project-structure-plan.ts)** applies global limits (see below).

### D. Persisting tasks

[`generateProjectStructureFromApprovedScope`](services/project-structure-generation.ts) walks `plan.workstreams` **in order**, and for each workstream appends tasks until **`STRUCTURE_MAX_TOTAL_TASKS` (15)** backlog actions are created. So:

- The **order** of workstreams and **per-stream task counts** before capping affect how many tasks appear “in each section”.
- **`capPlan`** already limits each stream to **at most 3** tasks and **15** total; later streams can get **zero** tasks if the budget is exhausted.

Constants live in [`services/project-structure-plan-types.ts`](services/project-structure-plan-types.ts):

- `STRUCTURE_MAX_WORKSTREAMS` = 7  
- `STRUCTURE_MIN_WORKSTREAMS` = 3 (padding if needed)  
- `STRUCTURE_MAX_TOTAL_TASKS` = 15  

---

## What it *should* do (design intent)

1. **Import extraction** should **not** generate executable tasks — only structured fields + **candidate** workstream **names** for the UI.
2. **Starter tasks** are intentionally a **second step** (post-save). Repeatability was improved by **anchoring** post-save planning to saved **`importCandidateWorkstreams`** so workstream **titles** are not re-generated by Gemini when that list is present.
3. **Full repeatability** of task *text* and *counts* across runs is **not** guaranteed if you use the **Gemini structure** path (`generatePlanWithAi`), because it is explicitly **stochastic** (`temperature 0.25`).

---

## Checklist when you see different task counts

1. **Did you save with at least one candidate workstream?**  
   If the chips list was cleared, `importCandidateWorkstreams` is `null` → **AI structure path** → expect drift.

2. **Is this a fresh project each time?**  
   Structure generation only runs when **`initialStructureSnapshot`** is missing. Re-importing into a **new** project each test is correct; opening an old project will not re-run full structure generation.

3. **Are you comparing the same stored scope text?**  
   The anchored path matches bullets to `##` sections using scoring; tiny differences in `scopeMarkdown` or titles change which bullets attach to which workstream.

4. **Are you hitting the 15-task global cap?**  
   Early workstreams consume the budget; later ones may have fewer or no tasks after `capPlan`.

---

## File map (quick reference)

| Concern | File |
|---------|------|
| Gemini transport | [`lib/ai/gemini.ts`](lib/ai/gemini.ts) |
| Scope JSON extraction + validation | [`services/scope-import/`](services/scope-import/) |
| Thin adapter + heuristic fallback | [`services/scope-project-extract.ts`](services/scope-project-extract.ts) |
| Create project + optional structure run | [`services/scope-import-create.ts`](services/scope-import-create.ts) |
| Structure plan + caps + heuristic fallback | [`services/project-structure-plan.ts`](services/project-structure-plan.ts) |
| Gemini **task** generation (structure only) | [`services/project-structure-plan-ai.ts`](services/project-structure-plan-ai.ts) |
| Anchored tasks from import titles | [`services/project-structure-plan-from-import.ts`](services/project-structure-plan-from-import.ts) |
| Write workstreams + backlog actions | [`services/project-structure-generation.ts`](services/project-structure-generation.ts) |

---

*Generated to support investigation of variability between scope imports. Update this file if pipeline constants or branching logic change.*
