# gem_fix.md

# Fix the *actual* randomness: freeze workstreams before task generation

You were right to push back.

The earlier fix was incomplete because it mainly stabilised **task generation after save**, but your latest symptom is upstream of that: **the workstream titles themselves are changing between imports**.

That means the first Gemini pass is still being allowed to decide the workstream set on every run.

---

## The real root cause

There are **two separate sources of drift** in the current flow:

1. **Scope import extraction** uses Gemini to produce `candidateWorkstreams`.
   - `runGeminiScopeExtractionPipeline` calls Gemini at **temperature `0.2`**.
   - Output is normalised, deduped, and capped, but the labels are still model-authored.
   - So the same scope can come back as:
     - “Discovery / Research / Delivery”
     - or “Planning / Build / Launch”
     - or 4 streams one run and 6 the next.

2. **Starter structure generation** can also drift later.
   - If `importCandidateWorkstreams` is empty, `buildStructurePlan` falls back to AI task/workstream planning.
   - Then `capPlan` and the 15-task limit make the result look even more uneven.

So there are really **two fires**:
- **Fire A:** Gemini is inventing different workstreams on import.
- **Fire B:** Gemini may invent different tasks after save.

The first fix only attacked Fire B properly.
This fix attacks **both**.

---

## Non-negotiable design rule

For a given `scopeMarkdown`, the starter project structure must be:

- **deterministic**
- **repeatable**
- **independent of model phrasing drift**
- **stable in count and ordering**

In plain English:
**same scope in → same workstreams out → same tasks out**

Not “close enough.” Not “usually.” The exact same.

---

## Best fix: remove Gemini from workstream determination in the persisted path

## New rule

**Do not persist model-authored workstream titles as the source of truth.**

Instead:

1. Parse the scope markdown deterministically.
2. Extract candidate workstreams from headings / sections / anchored patterns.
3. Canonicalise them through fixed rules.
4. Persist those canonical workstreams.
5. Generate starter tasks only from those persisted canonical workstreams.

Gemini can still be used as a **UI suggestion helper** if you really want it, but not as the deciding authority for saved structure.

---

## What to change

## 1) Replace AI-authored candidate workstreams with deterministic extraction

### Current problem
`runGeminiScopeExtractionPipeline` produces `candidateWorkstreams`, and those labels are later saved into `importCandidateWorkstreams`. Because the model output varies, the saved workstreams vary too. fileciteturn5file0 fileciteturn6file0

### Fix
Add a deterministic extractor that derives workstreams from the scope text itself.

### Rule set
Use this order of precedence:

1. **Explicit section headings** from markdown:
   - `## Heading`
   - `### Heading`
2. **Known labelled sections** such as:
   - Objectives
   - Scope
   - Deliverables
   - Workstreams
   - Phases
   - Implementation
   - Rollout
   - Risks
   - Dependencies
3. **Bullet clusters** under major headings
4. **Fallback canonical buckets** if the document is too messy:
   - Planning
   - Delivery
   - Launch

### Deterministic extraction contract
For identical `scopeMarkdown`, this function must return identical output.

### Suggested new file
`services/scope-import/deterministic-workstreams.ts`

### Pseudocode
```ts
export function deriveDeterministicWorkstreams(scopeMarkdown: string): string[] {
  const sections = parseMarkdownSections(scopeMarkdown);

  const candidates = sections
    .filter(section => isWorkstreamCandidate(section.title, section.content))
    .map(section => canonicalizeWorkstreamTitle(section.title));

  const unique = stableUnique(candidates)
    .filter(Boolean)
    .filter(notBannedGenericLabel);

  if (unique.length >= 3) return unique.slice(0, 7);

  return padCanonicalWorkstreams(unique, ["Planning", "Delivery", "Launch"]).slice(0, 7);
}
```

---

## 2) Canonicalise titles aggressively

### Current problem
Even if the same idea is found, Gemini may phrase it differently:
- Discovery vs Research
- Build vs Implementation
- Go-live vs Launch

That means matching and section allocation drift even when the document is basically the same. fileciteturn5file3

### Fix
Map synonyms onto a **fixed canonical vocabulary**.

### Example mapping
```ts
const WORKSTREAM_CANONICAL_MAP: Array<[RegExp, string]> = [
  [/(discover|research|analysis|assessment)/i, "Discovery"],
  [/(plan|planning|setup|mobili[sz]e|kickoff)/i, "Planning"],
  [/(build|implementation|delivery|development|execution)/i, "Delivery"],
  [/(test|qa|validation|verify)/i, "Validation"],
  [/(rollout|launch|go.?live|deployment|release)/i, "Launch"],
  [/(adoption|enablement|training|handover)/i, "Enablement"],
  [/(report|governance|tracking|comms)/i, "Governance"],
];
```

### Important rule
Canonicalisation must happen:
- on import
- on review form save
- before structure planning

Same input, same canonical names, every time.

---

## 3) Stop trusting the Gemini extraction output for saved workstreams

### Current problem
Even if Gemini still extracts metadata usefully, it should not be allowed to decide the durable workstream list.

### Fix
Change the save flow so this happens:

```ts
const aiExtraction = await runGeminiScopeExtractionPipeline(file);
const deterministicWorkstreams = deriveDeterministicWorkstreams(aiExtraction.scopeMarkdown);

project.importCandidateWorkstreams = deterministicWorkstreams;
```

If the review form allows edits, canonicalise the edited values again before save:

```ts
project.importCandidateWorkstreams = canonicalizeWorkstreamList(
  userEditedWorkstreams?.length ? userEditedWorkstreams : deterministicWorkstreams
);
```

### Hard rule
If the user clears the list entirely, do **not** save `null`.
Rebuild deterministic workstreams from `scopeMarkdown` instead.

That closes the trapdoor into random AI planning. fileciteturn5file3 fileciteturn5file4

---

## 4) Remove AI from `buildStructurePlan` for normal project creation

### Current problem
When `importCandidateWorkstreams` is empty, `buildStructurePlan` calls `generatePlanWithAi` with temperature `0.25`, which is an explicit randomness source. fileciteturn5file3

### Fix
Change the planner order to:

1. `planFromImportWorkstreams` using canonical saved workstreams
2. deterministic markdown heuristic plan
3. fixed fallback plan

### New rule
`generatePlanWithAi` must **not** be part of automatic project creation.

Keep it only for an explicit admin/debug tool, if at all.

### Target shape
```ts
export async function buildStructurePlan(input: BuildStructurePlanInput) {
  const workstreams =
    canonicalizeWorkstreamList(input.importCandidateWorkstreams)?.length
      ? canonicalizeWorkstreamList(input.importCandidateWorkstreams)
      : deriveDeterministicWorkstreams(input.scopeMarkdown);

  if (workstreams.length > 0) {
    return capPlan(planFromImportWorkstreams({
      ...input,
      importCandidateWorkstreams: workstreams,
    }));
  }

  return capPlan(buildFixedFallbackPlan(input.scopeMarkdown));
}
```

That makes the path boring. Good. Boring is what you want here.

---

## 5) Make workstream count fixed, not emergent

### Current problem
A variable number of sections creates a variable-looking project even before tasks are added.

### Fix
Choose a deterministic count policy.

### Recommended policy
- Minimum: 3
- Default target: 4
- Maximum: 5 unless the document clearly provides more
- Never pad with random AI labels

### Example
```ts
function normalizeWorkstreamCount(titles: string[]): string[] {
  const canonical = stableUnique(titles).slice(0, 5);

  if (canonical.length >= 4) return canonical;

  return padCanonicalWorkstreams(canonical, [
    "Planning",
    "Delivery",
    "Validation",
    "Launch",
  ]).slice(0, 4);
}
```

For the same document, the count should not bounce between 3, 5, and 7 just because the model had a different mood.

---

## 6) Make task allocation fixed per workstream

This was already part of the prior fix, but it stays.

### Current problem
The global 15-task cap is greedy and order-sensitive, so later sections can get starved. fileciteturn5file3

### Fix
Assign quotas before persistence.

### Recommended quota
- 4 workstreams → 3 tasks each = 12 tasks
- 5 workstreams → 3 tasks each for first 5 = 15 tasks
- 3 workstreams → 4 tasks each or 3/3/3 depending on preference

### Better approach
Use a fixed per-stream quota table:

```ts
const TASK_QUOTA_BY_WORKSTREAM_COUNT: Record<number, number[]> = {
  3: [3, 3, 3],
  4: [3, 3, 3, 3],
  5: [3, 3, 3, 3, 3],
};
```

Persistence should write exactly that many tasks per stream, no greedy spillover.

---

## 7) Snapshot the deterministic plan before write

Before persistence, create a snapshot of the exact plan:
- canonical workstream titles
- chosen section matches
- task titles
- quotas

Then persist from that snapshot only.

That gives you:
- repeatability
- debuggability
- a dead simple diff when someone says “why did this import change?”

---

## Exact code changes I would make

## A. `services/scope-import/extract-project-from-scope.ts`
### Change
Keep Gemini for metadata extraction if needed, but **ignore its workstream list for persistence**.

### Before
```ts
return {
  ...parsed,
  candidateWorkstreams: normalizeCandidateWorkstreams(parsed.candidateWorkstreams),
};
```

### After
```ts
const deterministicWorkstreams = deriveDeterministicWorkstreams(scopeMarkdown);

return {
  ...parsed,
  candidateWorkstreams: deterministicWorkstreams,
};
```

Optional:
keep Gemini’s suggestion in a separate field for inspection only:
```ts
rawModelCandidateWorkstreams: normalizeCandidateWorkstreams(parsed.candidateWorkstreams),
candidateWorkstreams: deterministicWorkstreams,
```

---

## B. `services/scope-import-create.ts`
### Change
Never store `null` when workstreams are empty.
Always store a deterministic canonical list.

### Before
```ts
importCandidateWorkstreams =
  cleanedCandidateWorkstreams.length > 0 ? cleanedCandidateWorkstreams : null;
```

### After
```ts
const canonicalSavedWorkstreams = canonicalizeWorkstreamList(
  cleanedCandidateWorkstreams.length > 0
    ? cleanedCandidateWorkstreams
    : deriveDeterministicWorkstreams(scopeMarkdown)
);

importCandidateWorkstreams = canonicalSavedWorkstreams;
```

---

## C. `services/project-structure-plan.ts`
### Change
Remove `generatePlanWithAi` from the default path.

### Before
```ts
if (!importCandidateWorkstreams?.length) {
  const aiPlan = await generatePlanWithAi(...);
  if (aiPlan) return capPlan(aiPlan);
  return capPlan(heuristicPlan(...));
}
```

### After
```ts
const workstreams = canonicalizeWorkstreamList(
  importCandidateWorkstreams?.length
    ? importCandidateWorkstreams
    : deriveDeterministicWorkstreams(scopeMarkdown)
);

if (workstreams.length) {
  return buildQuotaCappedPlanFromWorkstreams(scopeMarkdown, workstreams);
}

return buildFixedFallbackPlan(scopeMarkdown);
```

---

## D. `services/project-structure-plan-from-import.ts`
### Change
Use fixed matching and fixed quotas.

### Requirements
- stable section scoring
- deterministic tie-breaks
- no random fallback phrases
- fixed task count per stream

### Tie-break rule
When two sections score equally:
1. prefer earlier section in the markdown
2. prefer exact normalized title match
3. prefer longer anchored bullet list

No coin flips. No model reruns. No funny business.

---

## E. `services/project-structure-generation.ts`
### Change
Persist exactly the plan snapshot, not “up to 15 while iterating”.

### Before
```ts
for (const workstream of plan.workstreams) {
  for (const task of workstream.tasks) {
    if (created >= STRUCTURE_MAX_TOTAL_TASKS) break;
    createTask(task);
  }
}
```

### After
```ts
for (const workstream of plan.workstreams) {
  for (const task of workstream.tasks.slice(0, workstream.taskQuota)) {
    createTask(task);
  }
}
```

Or better: have `plan.workstreams[].tasks` already fully final.

---

## 8) Add regression tests that prove determinism

Without tests, this thing will drift back the moment someone gets “helpful” with AI again.

### Must-have tests

#### Test 1: same scope, same workstreams
```ts
it("derives the same workstreams for identical scope markdown", () => {
  const a = deriveDeterministicWorkstreams(SCOPE_FIXTURE);
  const b = deriveDeterministicWorkstreams(SCOPE_FIXTURE);
  expect(a).toEqual(b);
});
```

#### Test 2: same scope, same persisted import workstreams
```ts
it("never saves null workstreams when scope exists", async () => {
  const project = await createProjectFromScopeImport({
    scopeMarkdown: SCOPE_FIXTURE,
    candidateWorkstreams: [],
  });

  expect(project.importCandidateWorkstreams).toEqual([
    "Planning",
    "Delivery",
    "Launch",
  ]); // or whatever the fixture deterministically produces
});
```

#### Test 3: same scope, same plan
```ts
it("builds identical structure plans for identical input", async () => {
  const a = await buildStructurePlan(INPUT_FIXTURE);
  const b = await buildStructurePlan(INPUT_FIXTURE);
  expect(a).toEqual(b);
});
```

#### Test 4: user-cleared chips still deterministic
```ts
it("rebuilds deterministic workstreams when review chips are cleared", async () => {
  const project = await createProjectFromScopeImport({
    scopeMarkdown: SCOPE_FIXTURE,
    candidateWorkstreams: [],
  });

  expect(project.importCandidateWorkstreams.length).toBeGreaterThan(0);
});
```

#### Test 5: no AI path in normal creation
```ts
it("does not call generatePlanWithAi during standard scope import", async () => {
  // mock and assert not called
});
```

That last test is the guard dog.

---

## What I would *not* do

- I would **not** just set Gemini temperature to 0 and hope.
  - Better, but still the wrong owner of truth.
- I would **not** try to “improve the prompt” until the model becomes more consistent.
  - That is polishing a roulette wheel.
- I would **not** keep `null` workstreams as a legal saved state during import-created projects.
  - That is a trapdoor into randomness.
- I would **not** let persistence decide counts greedily.
  - The plan should decide counts; persistence should just write them.

---

## Recommended implementation order

1. Add `deriveDeterministicWorkstreams`
2. Add canonical synonym mapping
3. Save canonical workstreams on every import
4. Remove AI from `buildStructurePlan`
5. Enforce fixed workstream count policy
6. Enforce fixed task quotas
7. Add determinism regression tests
8. Only then clean up prompts / optional UI hints

That sequence fixes the disease, not the rash.

---

## Bottom line

Yes — if the **workstreams themselves** are changing each run, the previous fix was incomplete.

The proper fix is:

- **deterministic workstream extraction from scope markdown**
- **canonical naming**
- **never save empty workstreams**
- **no AI planner in the normal creation path**
- **fixed task quotas per workstream**
- **snapshot then persist**

That will stop both kinds of randomness:
1. changing workstream sections
2. changing tasks inside them

And that is the version I’d ship.
