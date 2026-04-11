# Cursor Fix Brief — Plan My Day Output (Actionable Task Enforcement)

## Problem

The current **Plan My Day output is not usable**.

### Issues observed:
- Plan items are **not actionable tasks**
- Items are derived from **scope fragments / metadata**
- Overuse of **"Quick win" label**
- Weak or meaningless **anchor task**
- Missing **project/workstream context**

This results in a plan that does **not answer**:
> "What am I actually working on today?"

---

## Expected Behaviour

Each plan item MUST:

- Represent a **real, actionable task**
- Be tied to a:
  - project
  - optional workstream
- Have:
  - a clear **action-oriented title**
  - exactly **one reason label**

---

## Required Fixes

### 1. Restrict Candidate Pool

Only allow **actionable tasks**.

Reject:
- headings
- notes
- metadata
- folder names
- system descriptions
- structural text (e.g. contains `/` or `=`)

Add helper:
```ts
function isActionableTask(candidate): boolean
```

Criteria:
- contains an action verb
- represents something that can be completed
- is not descriptive-only

---

### 2. Normalise Task Titles

Ensure all tasks follow:

> Verb + Outcome

Examples:
- ❌ "Diagnostics thresholds"
- ✅ "Validate diagnostics thresholds against sample scopes"

If source data is weak:
- transform it
- or discard it

Do NOT pass raw scope bullets directly.

---

### 3. Attach Project Context

Each task must include:

- `projectName`
- optional `workstreamName`

UI must display:
> Project — Workstream  
> Task

---

### 4. Fix Label Assignment

Correct priority:

1. Overdue  
2. Due  
3. Blocker  
4. Focus  
5. Quick win  

Rules:
- Only assign **Quick win** if no higher-priority condition applies
- Do NOT use as default

Validation:
- If majority = Quick win → fail and re-evaluate

---

### 5. Strengthen Anchor

Anchor must:
- be actionable
- be the most important task
- not be vague or structural

Reject anchor if:
- no verb
- unclear outcome
- looks like metadata

Fallback:
- best Focus or Due task

---

### 6. Pre-Render Validation

Before returning plan:

Validate:
- all items actionable
- all items have project context
- labels are balanced
- anchor is valid

If fail:
- regenerate with stricter filtering

---

### 7. UI Requirements (Minimal Changes)

Ensure display shows:
- project name
- task title
- single label
- anchor visually distinct

No redesign required.

---

## Non-Goals

Do NOT implement:
- leftover-from-yesterday
- staleness detection
- scheduling
- multi-label logic
- LLM rewriting

---

## Acceptance Criteria

System is correct when:

- All tasks read like:
  > "Do X for Y"

- Each task shows:
  - project
  - action

- Labels are varied and meaningful

- Anchor is clearly:
  > "main task of the day"

---

## Example Correct Output

Project: Diagnostics  
Task: Run manual acceptance pass for import → structure flow  
Label: Focus (Anchor)

Project: Diagnostics  
Task: Fix failing integration test for hash stability  
Label: Blocker  

Project: UI System  
Task: Define Overview screen requirements  
Label: Focus  

Project: Diagnostics  
Task: Clean up naming inconsistencies  
Label: Quick win  

---

## Final Instruction

Fix the root issue:

👉 Planner must operate on **real tasks**, not scope fragments.

Do not patch UI only.
Fix:
- candidate filtering
- task normalisation
- label logic
