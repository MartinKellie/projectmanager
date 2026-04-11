# Where We Are

## Current branch
- `layers`

## Implemented so far

### Deterministic scope import and planning foundation
- Single-source deterministic resolver is in place for scope-derived workstreams.
- Workstream chips remain read-only unless explicit custom mode is enabled.
- Default planning path is deterministic; AI mode is opt-in.
- Resolver trace/source metadata and scope hash persistence are already integrated.

### GEM 3-layer diagnostics implementation (this phase)
- Added typed diagnostics envelopes in `types/database.ts`:
  - `ProjectImportDiagnostics`
  - `ProjectStructureDiagnostics`
  - hash triplet + classification types
- Added diagnostics engine modules under `services/scope-import/`:
  - `diagnostics-hashing.ts`
  - `diagnostics-quality.ts`
  - `diagnostics-classification.ts`
  - `diagnostics-import.ts`
  - `diagnostics-thresholds.ts`
  - `diagnostics.ts` (barrel export)
- Enriched deterministic planner trace with:
  - section match map
  - match scores
  - selected bullets
  - fallback-used per workstream
- Added deterministic tie-break behaviour for equal score matches.
- Persisted diagnostics into import and structure-generation flows.
- Added stability drift detection logs (`STABILITY_FAILURE`) for hash drift scenarios.

### Tests and quality checks completed
- Extended deterministic tests for:
  - 500-run resolver stability with hash checks
  - 500-run task-hash stability
  - tie-case determinism
  - stability/correctness/quality classification behaviour
- Type-check and lint pass after changes.

### Operational fixes completed
- Fixed data reset permission path:
  - reset now handles `projectConfidenceHistory` by `projectId` ownership (rules-safe)
  - reset targets shared dataset ownership model consistently
- Added deployment/versioning guidance in `README.md` to avoid stale `out/` deploys.
- Added diagnostics tuning guide in `services/scope-import/README.md`.
- Linked diagnostics guide from `handoff.md`.

## What is left

### Diagnostics rollout hardening
- Add integration test coverage for persisted diagnostics envelopes in end-to-end create/generate flows.
- Add explicit regression test proving identical scope imports produce identical persisted hash triplets (unless custom mode is enabled).
- Review and tune diagnostics thresholds with production-like sample scopes.

### Optional structural improvements
- Consider separating persistence adapter logic for diagnostics into dedicated helper(s) if flows grow further.
- Add lightweight monitoring/reporting for classification distribution over time (healthy vs failure classes).

## Next on the agenda

1. **Run a full manual acceptance pass** on scope import → project create → structure generation:
   - confirm diagnostics are persisted correctly
   - confirm reset works cleanly in real environment
2. **Add integration tests** for persisted diagnostics and hash-triplet invariants.
3. **Threshold calibration pass**:
   - validate current correctness/quality thresholds on a fixture set
   - adjust `services/scope-import/diagnostics-thresholds.ts` if needed
4. **Prepare release handoff**:
   - summarise final diagnostics behaviour
   - note any threshold changes and rationale

## Useful reference docs
- `handoff.md`
- `gem_3_layer_model_v2.md`
- `services/scope-import/README.md`
