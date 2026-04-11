# GEM SYSTEM MODEL v2: STABILITY → CORRECTNESS → QUALITY + DIAGNOSTICS

## Overview

This model defines the three layers of system maturity AND adds a built-in diagnostic + instrumentation framework.

Goal:
- Not just fix issues
- Detect and classify them automatically

---

# CORE LAYERS

## 1. STABILITY

### Definition
Same input → same output every time

### Acceptance
- Workstreams identical
- Task count identical (e.g. 15)
- Distribution identical

### Instrumentation
Store per run:
- scope_hash
- workstream_hash
- task_hash

### Detection Rule
If hashes differ across identical scope_hash → STABILITY FAILURE

---

## 2. CORRECTNESS

### Definition
System chooses the right structure

### Acceptance
- Workstreams match real project structure
- Sections mapped correctly

### Instrumentation
Persist:
- resolved_workstreams[]
- section_match_map {workstream → section}
- match_scores
- canonical_labels_before/after

### Detection Signals
- Low score gaps between top matches
- Heavy canonical collapsing
- Frequent fallback usage

---

## 3. QUALITY

### Definition
Output is useful to a human

### Acceptance
- Tasks are concrete and specific
- Minimal generic phrasing
- Reflect real scope content

### Instrumentation
Track:
- % tasks derived from scope vs fallback
- avg task length
- presence of vague verbs (define, plan, manage)

### Detection Signals
- High fallback %
- High vague verb %
- Low lexical overlap with source

---

# DIAGNOSTIC ENGINE

## Step 1: Compare Runs

IF scope_hash same AND workstream_hash different:
→ STABILITY ISSUE

---

## Step 2: Validate Structure

IF workstreams stable BUT:
- low match scores OR
- poor section alignment

→ CORRECTNESS ISSUE

---

## Step 3: Evaluate Output Quality

IF structure correct BUT:
- tasks generic
- high fallback usage

→ QUALITY ISSUE

---

# TRACE OBJECT (REQUIRED)

Persist this per run:

{
  scope_hash,
  workstreams: [],
  canonical_workstreams: [],
  section_matches: {},
  match_scores: {},
  quotas: [],
  selected_bullets: {},
  fallback_used: {},
  final_tasks: []
}

This is the single source of truth for debugging.

---

# HARD RULES

1. NEVER re-derive workstreams after save
2. NEVER allow null workstreams
3. ONE resolver only
4. Deterministic tie-breakers only
5. Planner consumes resolved workstreams ONLY

---

# FAILURE CLASSIFICATION TABLE

| Symptom | Layer |
|--------|------|
| Different output each run | Stability |
| Same wrong structure | Correctness |
| Correct but weak output | Quality |

---

# FINAL SUMMARY

Stability → Correctness → Quality

Then:

Instrumentation → Detection → Iteration

A system that cannot explain its output cannot be improved.
