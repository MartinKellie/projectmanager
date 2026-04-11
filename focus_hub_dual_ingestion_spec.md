# Focus Hub: Dual Ingestion + Planning Integration Spec

## Purpose

Define how Focus Hub handles BOTH:

1. `project_brief.md` (business context)
2. `scope.md` (work definition)

WITHOUT overwriting, merging, or corrupting either.

This document defines how they are LINKED and used together for planning.

---

## Core Principle

DO NOT merge files.

- `project_brief.md` = WHY / CONSTRAINTS
- `scope.md` = WHAT / HOW

Focus Hub must interpret both together.

---

## File Rules (Critical)

### project_brief.md
- Created via Focus Hub form
- Lives at: /projects/<name>/project_brief.md
- NEVER overwritten wholesale
- Only updated via targeted section edits

### scope.md
- Already exists and is parsed
- Lives at: /projects/<name>/scope.md
- NEVER modified by brief logic

---

## Linking Mechanism

Files are linked by folder:

/projects/<project-name>/
    project_brief.md
    scope.md

No additional linking required.

If both exist → they are treated as one project.

---

## Ingestion Model

### Ingestion 1: Project Brief (NEW)

Trigger:
- "Create new proposal"

Flow:
1. Show structured form based on project_brief.md schema
2. User fills fields
3. Save to project_brief.md
4. Load into Focus Hub memory

---

### Ingestion 2: Scope (EXISTING)

Trigger:
- "Open scope.md"

Flow:
1. Parse scope.md
2. Extract features, requirements, tasks
3. Build internal task model

---

## Planning Engine (Plan My Day)

Plan My Day MUST combine both inputs.

---

## Decision Model

### Tasks come from:
- scope.md

### Priority comes from:
- project_brief.md

---

## Factors from project_brief.md

Extract:

- deadline → urgency score
- budget → constraint modifier
- customer → importance weight
- success criteria → validation target
- constraints → filtering rules

---

## Factors from scope.md

Extract:

- tasks
- dependencies
- logical sequence
- completion state

---

## Planning Logic (v1)

When generating "today":

1. Filter available tasks from scope.md
2. Score each task using:

   score = 
     urgency (deadline proximity)
     + importance (customer / outcome)
     + impact (linked to success criteria)
     - blockers / dependencies

3. Select top tasks for the day

---

## Critical Constraints

- NEVER generate tasks from project_brief.md
- NEVER ignore constraints from project_brief.md
- NEVER overwrite either file
- ALWAYS treat files as separate sources

---

## Output Behaviour

When running Plan My Day:

Focus Hub should say:

- "Based on deadline and priorities, these are today's tasks"
- "These tasks move the project toward defined success criteria"
- "Lower priority work has been deferred"

---

## Implementation Notes

- Keep parsing simple (heading-based)
- No AI guessing in v1
- Use explicit fields only
- Add scoring later if needed

---

## Definition of Done

This is complete when:

1. Focus Hub can create project_brief.md via form
2. Focus Hub can read BOTH files
3. Focus Hub links them by project folder
4. Plan My Day uses BOTH inputs
5. No file overwrites occur
6. Tasks are prioritised using business context

---

## Final Rule

Focus Hub is NOT a file editor.

It is a decision system that uses:
- Brief → context
- Scope → work

to decide:
- what matters today
