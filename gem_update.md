# gem_update.md

## Scope import and starter structure: current implementation, logic, and rationale

This document explains:

1. what has been changed so far
2. why those changes were made
3. the exact flow used to analyse an incoming `scope.md` for a new project
4. where residual “weirdness” can still appear

The goal of the recent work has been deterministic bootstrap behaviour:

- same scope content in
- same saved workstream anchors
- same starter structure shape out

---

## 1) What has changed

### A. Workstream anchors are now deterministic and canonical

A new deterministic workstream module was introduced:

- `services/scope-import/deterministic-workstreams.ts`

It now:

- parses markdown headings (`##`, then `###`)
- canonicalises titles through fixed synonym rules
- deduplicates in stable order
- applies deterministic count normalisation (target 4, bounded set)
- falls back to fixed canonical defaults when content is weak

Examples of canonicalisation:

- Research -> Discovery
- Build / Implementation -> Delivery
- Go-live / Rollout / Release -> Launch

This removes model wording drift from persisted workstream anchors.

### B. Gemini extraction no longer owns persisted workstream labels

In:

- `services/scope-import/extract-project-from-scope.ts`

Gemini is still used for metadata extraction (summary, project type, etc.), but `candidateWorkstreams` for the UI/save path are now replaced with deterministic workstreams derived directly from `scopeMarkdown`.

### C. Save path always persists non-empty deterministic anchors

In:

- `services/scope-import-create.ts`

`resolveImportWorkstreams(...)` now follows:

1. canonicalised user-edited chips (if present)
2. deterministic derivation from `scopeMarkdown`
3. fixed canonical defaults

It no longer persists `null` anchors for normal imported scopes.

### D. Starter planner default path is deterministic

In:

- `services/project-structure-plan.ts`
- `services/project-structure-plan-from-import.ts`

Default behaviour is deterministic planning with quota allocation. AI mode exists only as explicit opt-in (`mode: "ai"`), not default.

### E. Persistence writes exactly the plan (with budget guard)

In:

- `services/project-structure-generation.ts`

The persister validates planned task total against max budget and writes planned tasks as-is, instead of applying a second greedy cut-off during writes.

### F. Regression guards were added

In:

- `services/project-structure-deterministic.test.ts`

Tests now cover:

- quota distribution
- canonical deterministic derivation
- fallback chain in save
- repeatability of `buildStructurePlan` for identical input
- deterministic default behaviour when chips are empty

---

## 2) Why these changes were made

Two separate randomness sources were identified:

1. **Import-time workstream drift**  
   Gemini-generated candidate workstream labels changed between runs.

2. **Post-save planning drift**  
   Non-deterministic planning branches and greedy capping produced uneven section/task distributions.

The fixes moved ownership of durable structure from stochastic output to deterministic parsing/canonicalisation.

In short:

- model can help read metadata
- model should not decide durable scaffold anchors in the normal path

---

## 3) Current flow for analysing an incoming `scope.md`

### Step 1: Upload and extraction

Entry path:

- `services/scope-project-extract.ts`
- `services/scope-import/extract-project-from-scope.ts`

Flow:

1. scope text is trimmed and validated non-empty
2. Gemini is prompted for structured metadata JSON
3. JSON is parsed and schema-validated
4. metadata is mapped to `ExtractedProjectDraft`
5. candidate workstreams in draft are overridden with deterministic derivation from the same scope text

Result:

- metadata can still come from Gemini
- workstream anchors are deterministic from markdown text

### Step 2: Review modal

UI path:

- `components/projects/project-scope-import-flow.tsx`
- `components/projects/project-scope-import-review-panel.tsx`

User can:

- edit required metadata fields
- edit workstream chips

On save, chip values are canonicalised and resolved again to deterministic anchors if emptied.

### Step 3: Project create

Service path:

- `services/scope-import-create.ts`

`resolveImportWorkstreams(...)` chooses anchors via:

1. canonical saved chips
2. deterministic markdown-derived workstreams
3. fixed defaults

Persisted field:

- `importCandidateWorkstreams`

### Step 4: Starter structure generation

Service path:

- `services/project-structure-generation.ts`
- `services/project-structure-plan.ts`
- `services/project-structure-plan-from-import.ts`

Default mode:

- deterministic

Planner behaviour:

1. resolve planning workstreams from persisted anchors (or deterministic fallback)
2. compute deterministic task quotas per workstream
3. build tasks by stable section matching and stable fallback templates
4. cap and validate within total budget
5. persist exactly planned tasks

---

## 4) Logic used to parse scope structure

### Workstream detection

Primary signals:

- markdown headings (`##`, then `###`)
- heading order from source file

Transformation:

- canonical synonym mapping -> fixed vocabulary
- stable dedupe
- count normalisation to predictable range

### Task derivation per workstream

For each resolved workstream:

1. locate best matching section in scope text
2. extract bullet lines in source order
3. clean and dedupe deterministically
4. fill any quota shortfall from fixed fallback templates

No randomness is introduced in this chain when using default mode.

---

## 5) Why behaviour may still look “weird”

If it still feels odd, the likely causes are no longer random generation but one of:

1. **Canonical collapse**
   - Different headings may intentionally map to the same canonical bucket (for consistency), making the output look “compressed”.

2. **Count normalisation**
   - The system targets a bounded number of workstreams and may pad with defaults, which can look generic for sparse scopes.

3. **Section matching heuristics**
   - If headings are vague, best-match selection can be deterministic but semantically imperfect.

4. **Scope formatting quality**
   - Poor heading hygiene in scope docs (flat text, inconsistent sections) reduces signal quality, leading to deterministic but less intuitive grouping.

5. **Existing project snapshots**
   - Previously created projects with existing snapshots do not re-run generation in the same way as fresh imports.

---

## 6) Practical debugging checklist

When a result looks wrong, inspect in order:

1. `scopeMarkdown` raw text used at save time
2. resolved `importCandidateWorkstreams` persisted on the project
3. planner mode used (`deterministic` vs explicit `ai`)
4. computed quotas
5. final planned tasks before persistence

If those five artefacts are stable and still undesirable, the issue is deterministic heuristic quality, not randomness.

---

## 7) Current design intent

The current intended contract is:

- deterministic anchors from scope text
- canonical naming for consistency
- deterministic quota-based starter tasks
- exact-plan persistence

If this contract is met but output quality still needs improving, the next iteration should tune deterministic parsing/scoring rules rather than reintroducing stochastic fallback into the normal creation path.

---

## 8) Known limitations and next tuning candidates

### Known limitations

1. **Heading-only bias**
   - Workstream derivation relies heavily on markdown headings.
   - Scopes with weak or inconsistent heading structure can produce generic buckets.

2. **Canonical map over-collapsing**
   - Synonym mapping intentionally compresses label variance.
   - Distinct concepts may collapse into one canonical workstream if wording is similar.

3. **Simple section matching**
   - Matching is deterministic but lexical.
   - It can mis-assign tasks when headings are broad or overlap semantically.

4. **Fallback template tone**
   - Fixed fallback tasks are stable but may feel repetitive or bland.

5. **No domain adaptation yet**
   - Current deterministic rules are generic.
   - Industry-specific scopes may need domain-specific canonical vocabularies.

### Next tuning candidates (deterministic only)

1. **Improve heading parser**
   - Support numbered headings (`2.`, `2.1`) and common aliases (`Work Packages`, `Streams`, `Tracks`).
   - Add deterministic pre-cleaning for decorative heading suffixes.

2. **Refine canonical taxonomy**
   - Split overloaded buckets (for example, separate `Delivery` into `Build` and `Integration` when both signals are strong).
   - Add project-type-specific canonical maps keyed by `projectType`.

3. **Better tie-break scoring**
   - Include weighted signals for:
     - exact title match
     - token overlap ratio
     - proximity to heading
     - bullet density
   - Keep fixed tie-break order for repeatability.

4. **Deterministic quality thresholds**
   - Require a minimum confidence score before assigning a section.
   - If below threshold, use explicit fallback tasks rather than weakly matched bullets.

5. **Richer deterministic fallback tasks**
   - Expand fallback template banks per canonical workstream.
   - Keep templates fixed and ordered to preserve repeatability.

6. **Add structured debug artefact**
   - Persist or log a compact planning trace:
     - canonical workstreams
     - matched section title per workstream
     - quota vector
     - selected bullets
     - fallback usage flags
   - This makes “why did this happen?” inspection much faster.

