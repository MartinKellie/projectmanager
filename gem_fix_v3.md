# gem_fix_v3.md

## Fix the remaining workstream drift: treat it as a code bug, not a prompting problem

You said the **same scope** is used each time, and the latest behaviour suggests the **total task count is now stable at 15**.

That changes the diagnosis.

This is no longer mainly a “Gemini is being creative” issue. If the input scope is byte-identical and the total task budget is stable, then **different workstreams between runs means one of the supposedly deterministic steps is still not actually deterministic in production**.

The most likely remaining causes are:

1. **The review/save path is still occasionally using model-authored or UI-mutated chips instead of pure scope-derived anchors.**
2. **The deterministic workstream derivation code has hidden nondeterminism** — for example:
   - iteration over an unordered `Set`/object-derived key list
   - unstable tie-breaking when two headings score equally
   - non-stable sort comparator
   - fallback selection depending on insertion order from a map/object
3. **The create flow is mixing two sources of truth**:
   - draft workstreams shown in UI
   - recomputed workstreams during save/planning
   If they do not come from the exact same resolver, you can get drift even with identical input.
4. **The planner is still resolving workstreams from persisted chips first**, and those chips may differ slightly across runs even when the underlying scope does not. That path is explicitly part of the current design. fileciteturn9file8 fileciteturn9file9

The important point is this:

**If identical `scopeMarkdown` can still produce different workstream titles, your “deterministic” workstream resolver is not yet the single source of truth.**

---

## What the current notes already prove

The current implementation note says:

- candidate workstreams are intended to be overridden with deterministic derivation from `scopeMarkdown` during extraction, not taken from Gemini wording anymore fileciteturn9file8turn9file9
- save resolves anchors via canonical saved chips first, then deterministic markdown-derived workstreams, then fixed defaults fileciteturn9file8turn9file9
- starter planning is intended to be deterministic by default, with stable quotas and stable fallback templates fileciteturn9file7turn9file9
- the known remaining weaknesses are deterministic parsing quality, canonical collapse, and section matching quality — not intentional randomness fileciteturn9file1turn9file7

So if you are still seeing **different workstream sets** for the same scope, the problem is one of two things:

### A. The implementation does not actually match the intended design in every path
or
### B. There is hidden nondeterminism inside the deterministic path

That is a software bug. Nice and boring. Which is good news, because boring bugs can be killed.

---

## Best fix: make workstream resolution single-source, save-time authoritative, and traceable

The mistake in the current shape is that there are still too many places where workstreams can be “decided”:

- extraction draft
- review chips
- save resolver
- planner resolver

That is one kitchen too many. Four cooks, burnt dinner.

### New rule

For imported projects, **workstream anchors must be resolved exactly once from `scopeMarkdown` by one pure function, and every later step must consume that exact resolved result**.

Not “resolve again.”
Not “prefer chips if present.”
Not “canonicalise whatever the UI sent back.”

One pure resolver. One output. Persist it. Reuse it.

---

## Required behaviour change

### Current behaviour to remove

Per the current design note, `resolveImportWorkstreams(...)` still prefers canonicalised saved chips before markdown-derived anchors. fileciteturn9file8turn9file9

That means the UI can still influence the final workstream set.

If the user is not intentionally editing workstream structure, that is the wrong default.

### New behaviour

Split workstreams into two concepts:

1. **systemResolvedWorkstreams**
   - derived from `scopeMarkdown` only
   - pure deterministic function
   - authoritative for planning

2. **displayWorkstreams**
   - optional editable UI labels
   - cosmetic unless the user explicitly selects “custom workstream structure”

#### Default import mode
- planner uses `systemResolvedWorkstreams`
- saved project persists `systemResolvedWorkstreams`
- review chips are display only unless the user explicitly toggles custom mode

#### Explicit custom mode
- user edits are allowed
- planner uses custom anchors
- project stores `workstreamSource = "custom"`

That removes accidental drift from the review panel.

---

## Concrete code changes

## 1) Create one authoritative resolver

### File
`services/scope-import/deterministic-workstreams.ts`

### Add / enforce
Create a single exported pure function:

```ts
export type ResolvedWorkstreamSet = {
  titles: string[];
  trace: {
    sourceHash: string;
    headings: Array<{ level: 2 | 3; raw: string; normalized: string }>;
    canonicalCandidates: string[];
    deduped: string[];
    normalizedCount: string[];
    fallbackUsed: boolean;
    resolverVersion: string;
  };
};

export function resolveDeterministicWorkstreamsFromScope(scopeMarkdown: string): ResolvedWorkstreamSet
```

### Rules
- no AI
- no date/time dependence
- no locale-dependent compare without fixed locale
- no reliance on object key order for selection
- no random UUID/order salt
- stable tie-break order based on source index, then canonical title alphabetically
- final output must be frozen from source order plus explicit deterministic tie-breaks

### Extra guard
Hash the exact normalized scope string and store it in the trace.

---

## 2) Stop resolving workstreams in multiple places

### File
`services/scope-import/extract-project-from-scope.ts`

### Change
After metadata extraction, compute:

```ts
const resolved = resolveDeterministicWorkstreamsFromScope(scopeMarkdown)
```

Use:

- `draft.candidateWorkstreams = resolved.titles`
- `draft.resolvedWorkstreamTrace = resolved.trace`

Do **not** let any Gemini workstream field survive mapping into the draft.

This aligns with the intended design already described in the current note, but make it hard-enforced instead of “intended.” fileciteturn9file8turn9file9

---

## 3) Change save semantics: markdown-derived anchors first, not chips first

### File
`services/scope-import-create.ts`

### Current issue
The current flow says save chooses:

1. canonical saved chips
2. deterministic markdown-derived workstreams
3. fixed defaults fileciteturn9file8turn9file9

That is exactly the wrong priority if the user did not explicitly ask to customise structure.

### Replace with

```ts
function resolveImportWorkstreamsForCreate(input: {
  scopeMarkdown: string;
  reviewChips?: string[];
  customMode?: boolean;
}): {
  titles: string[];
  source: "scope" | "custom" | "default";
  trace: WorkstreamResolutionTrace;
} {
  if (input.customMode && hasNonEmptyTitles(input.reviewChips)) {
    return {
      titles: canonicalizeUserWorkstreams(input.reviewChips),
      source: "custom",
      trace: buildCustomTrace(...),
    }
  }

  const resolved = resolveDeterministicWorkstreamsFromScope(input.scopeMarkdown)
  if (resolved.titles.length > 0) {
    return { titles: resolved.titles, source: "scope", trace: resolved.trace }
  }

  return { titles: DEFAULT_WORKSTREAMS, source: "default", trace: buildDefaultTrace(...) }
}
```

### Persist these fields
- `importCandidateWorkstreams`
- `importWorkstreamSource`
- `importWorkstreamTrace`
- `scopeMarkdownHash`
- `deterministicResolverVersion`

Now you can tell exactly what happened on every run instead of playing detective with a blindfold.

---

## 4) Planner must never re-resolve anchors differently

### Files
- `services/project-structure-plan.ts`
- `services/project-structure-plan-from-import.ts`

### New rule
Planner takes persisted authoritative anchors only.

```ts
const planningWorkstreams = project.importCandidateWorkstreams
```

No recompute from chips.
No alternate resolver.
No silent fallback if anchors exist.

Only use markdown fallback if persisted anchors are genuinely absent and log that as a bug-level event.

### Add a hard assertion
For imported projects with `scopeMarkdownHash` present:
- if `importCandidateWorkstreams` is empty, throw/log an invariant violation

That should not happen in the normal path anymore.

---

## 5) Add stable tie-breaks everywhere workstreams are scored

### File
`services/scope-import/deterministic-workstreams.ts`

Anywhere you rank headings/candidates, use an explicit comparator like:

```ts
function compareCandidates(a: Candidate, b: Candidate): number {
  if (b.score !== a.score) return b.score - a.score
  if (a.sourceIndex !== b.sourceIndex) return a.sourceIndex - b.sourceIndex
  return a.canonicalTitle.localeCompare(b.canonicalTitle, "en", { sensitivity: "base" })
}
```

### Why this matters
Many “deterministic” systems are secretly nondeterministic because they do something like:

```ts
candidates.sort((a, b) => b.score - a.score)
```

If equal scores happen, you are now depending on prior insertion order. That can drift if earlier collection steps used sets, maps, object spreads, or asynchronous reductions.

This is classic bug-farm territory.

---

## 6) Eliminate unordered collection leakage

Audit for all of these in the resolver path:

- `new Set(...)` then later sort-less array conversion
- `Object.keys(...)` / `Object.entries(...)` used as ranked sources
- map accumulation where first-wins depends on traversal order
- comparator returning `0` too often
- dedupe based on hash/object without source index retention

### Safe pattern
Always carry:
- `sourceIndex`
- `rawTitle`
- `normalizedTitle`
- `canonicalTitle`
- `score`

Never dedupe without retaining the earliest source index explicitly.

---

## 7) Freeze the review UI so it cannot silently rewrite anchors

### Files
- `components/projects/project-scope-import-flow.tsx`
- `components/projects/project-scope-import-review-panel.tsx`

### Change
Default mode:
- show resolved workstreams as read-only chips
- add small “Customize workstreams” action
- only when user clicks it do chips become editable

### Also persist
`didUserCustomizeWorkstreams: boolean`

That kills accidental drift from:
- chip auto-trim
- blur handlers
- duplicate cleanup in UI only
- reorder on render
- input normalisation applied inconsistently

Right now the design still allows user-edited chips to matter on save. That is too loose for a supposedly deterministic import pipeline. fileciteturn9file8turn9file9

---

## 8) Add a debug artefact for every import

The current note already recommends a structured debug artefact as the next step. fileciteturn9file1turn9file7

Do it now.

### Persist
`importWorkstreamTrace` JSON:

```ts
{
  sourceHash: string,
  resolverVersion: string,
  headings: [{ level, raw, normalized, sourceIndex }],
  canonicalCandidates: [{ title, sourceIndex, reason }],
  deduped: [{ title, keptSourceIndex, dropped: string[] }],
  normalizedCount: string[],
  finalTitles: string[],
  fallbackUsed: boolean,
  source: "scope" | "custom" | "default"
}
```

### Why
When the next weird result appears, you compare two traces.
If traces differ for the same scope hash, the resolver is not deterministic.
Case closed.

---

## 9) Add a hash-based determinism assertion test

### File
`services/project-structure-deterministic.test.ts`

Add tests stronger than “same input once or twice seems okay.”

### Required tests

#### A. Resolver repeatability stress test
```ts
it("returns identical workstreams for the same scope over 500 runs", () => {
  const scope = loadFixture("complex-scope.md")
  const outputs = Array.from({ length: 500 }, () =>
    resolveDeterministicWorkstreamsFromScope(scope)
  )

  const first = JSON.stringify(outputs[0])
  for (const output of outputs) {
    expect(JSON.stringify(output)).toBe(first)
  }
})
```

#### B. Planner repeatability with persisted anchors
```ts
it("builds identical plan for same scope and same persisted anchors", () => {
  ...
})
```

#### C. Equal-score tie case
Two headings with same lexical score should still resolve identically every time.

#### D. UI-custom mode gate
If `customMode === false`, edited chips must not affect persisted anchors.

#### E. Trace stability
The trace hash and final titles must be identical across repeated runs.

This is where nondeterminism stops being a debate and becomes a failing test.

---

## 10) Instrument production with a duplicate-run detector

For a period, add temporary logging:

- `scopeMarkdownHash`
- `importCandidateWorkstreams`
- `importWorkstreamSource`
- `resolverVersion`
- `projectId`

Then if two imports share the same `scopeMarkdownHash` but produce different `importCandidateWorkstreams`, emit a warning:

```ts
logger.error("NON_DETERMINISTIC_WORKSTREAM_RESOLUTION", {
  scopeMarkdownHash,
  resolverVersion,
  currentTitles,
  previousTitles,
})
```

That gives you live proof instead of guesswork.

---

## Minimal patch plan

If you want the fastest route to a real fix, do these in order:

### Patch 1 — authority
- make `resolveDeterministicWorkstreamsFromScope(scopeMarkdown)` the only normal resolver
- save its output directly
- planner uses saved output only

### Patch 2 — isolation
- chips are read-only unless explicit custom mode is enabled
- remove “chips first” priority from save

### Patch 3 — determinism hardening
- add explicit tie-breakers
- remove unordered collection leakage
- add 500-run repeatability test

### Patch 4 — observability
- persist trace + scope hash
- log same-hash/different-output violations

That should fix the real disease, not just powder the symptoms.

---

## Recommended code-level acceptance criteria

The fix is done only when all of these are true:

1. Importing the exact same `scopeMarkdown` into fresh projects 20 times yields identical persisted `importCandidateWorkstreams` every time.
2. The persisted `importWorkstreamSource` is `"scope"` unless the user explicitly enabled custom mode.
3. Planner input workstreams exactly equal persisted workstreams.
4. Two imports with the same `scopeMarkdownHash` and same `resolverVersion` cannot produce different workstream traces.
5. Tests cover equal-score ties, sparse headings, duplicate headings, and fallback mode.

If any one of those is false, the pipeline is still leaky.

---

## Final diagnosis

Because the scope is the same each time and the total task count has stabilised at 15, the remaining issue is most likely **not stochastic generation anymore**.

It is almost certainly one of these:

- hidden nondeterminism inside the “deterministic” resolver
- UI chips still acting as an unintended source of truth
- planner and save path using different resolution logic

So the next fix should not be “tune Gemini harder.”
It should be:

**make workstream resolution single-source, persisted, traceable, and impossible for the UI to silently mutate.**

That is the right fix.
The old-school fix, really: pick one source of truth, make it pure, and stop letting the rest of the stack improvise.
