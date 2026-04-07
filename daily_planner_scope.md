# AI Focus Hub — Section 2 + DailyPlanRecord (Consolidated Scope)

## 2. Architecture & Runtime Model (Refined)

### 2.4 Consistency and Write Strategy

Hybrid model:
- Fast UI for non-critical interactions
- Strong consistency for ordered/state-critical data

#### Tier 1 (Protected Writes)
Includes:
- focusActionIds (ordered)
- queuedActionIds (ordered)
- action state & lifecycle
- carryover/suppression fields

Rules:
- stale-write protection required
- no silent overwrites
- atomic where possible
- no naive merging

#### Tier 2 (Fast Writes)
Includes:
- UI preferences
- draft edits
- visual state

Rules:
- local-first
- async sync OK
- last-write-wins acceptable

---

### 2.4.3 Stale Write Policy

Flow:
1. detect stale write
2. fetch latest state
3. attempt safe retry
4. fallback to user-visible resolution

Principle:
Retry quietly when safe. Interrupt only when needed.

---

### 2.4.4 Versioning

All Tier 1 docs must include:
- updatedAt
- version (incrementing)

---

## 2.5 DailyPlanRecord (Canonical Model)

### Definition

DailyPlanRecord = user-approved execution contract for a single day.

---

### Lifecycle

States:
- draft
- skipped
- approved

Transitions:
draft → skipped → approved (same record)

---

### Creation

Created lazily on meaningful interaction:
- intent entry
- draft generation
- skip
- approval

Not on app open.

---

### Execution Boundary

Approval activates execution.

Before approval:
- no active plan
- no focus/queue authority

---

### AI Constraint

AI may suggest but never modify without approval.

---

### Structure

#### Base Fields (all records)

- id
- userId
- date
- status
- createdAt
- updatedAt
- version
- intent (nullable)
- plannerContext (nullable)
- history []

---

#### Approved Fields (only when approved)

- approvedAt
- focusActionIds
- queuedActionIds
- addedTodayActionIds
- initialPlanSnapshot

---

### Snapshot Rule

initialPlanSnapshot stores:
- intent
- plannerContext
- focusActionIds
- queuedActionIds
- approvedAt

Immutable after approval.

---

### History

Stored inside record.

Rules:
- meaningful events only
- no noisy logging

---

### Planner Context

Purpose:
Explain why the day was shaped as it was.

Structure:
- summary (template-based)
- inputSignals
- planningFactors
- selectionBasis
- generationMeta

Rules:
- concise
- structured
- no raw AI reasoning

---

### Planner Context Updates

Update only on meaningful plan changes:
- major reorder
- significant additions/removals
- explicit amendment

Not on:
- completion
- auto queue movement
- minor tweaks

---

### Skipped Days

- explicit state
- reversible same day
- may retain intent

---

### No Record Days

No record = neutral absence, not failure.

---

## Principles

- One day, one record
- Approval creates reality
- Order is truth
- AI assists, never controls
- History explains, not overwhelms
- Context explains shape, not process
