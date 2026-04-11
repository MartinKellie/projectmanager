# Scope Import Diagnostics

This folder contains deterministic scope-import logic and run diagnostics helpers.

## Threshold tuning

Classification thresholds are centralised in:

- `services/scope-import/diagnostics-thresholds.ts`

Update that file to tune sensitivity without touching classification logic.

## Classification order

`classifyFailureLayer(...)` evaluates layers in this strict order:

1. `stability`
2. `correctness`
3. `quality`
4. `healthy`

This order enforces the GEM model: stability issues are always prioritised before downstream correctness/quality checks.

## Current signal inputs

- **Stability**
  - same `scopeHash` with changed `workstreamHash`
- **Correctness**
  - low section match scores
  - low average section match score
- **Quality**
  - high fallback task ratio
  - high vague verb ratio
  - low lexical overlap ratio

## Key modules

- `diagnostics-hashing.ts`: `buildWorkstreamHash`, `buildTaskHash`
- `diagnostics-quality.ts`: quality signal extraction
- `diagnostics-classification.ts`: layer classification
- `diagnostics-import.ts`: import diagnostics envelope builder
- `diagnostics.ts`: barrel export
