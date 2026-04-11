# Cursor Build Instruction: Add `project_brief.md` Workflow to Focus Hub

## Goal

Implement support in Focus Hub for creating, loading, analysing, questioning, and updating a `project_brief.md` file.

This is **not** the technical implementation plan.
This is the **project definition brief** used before planning.

Focus Hub should help the user define:

- who the project is for
- what outcome is wanted
- what is being delivered
- budget
- timescale
- constraints
- assumptions
- risks
- what is in scope / out of scope

Focus Hub should then decide whether the brief is complete enough to hand off to external planning tools.

---

## Persistence (Focus Hub implementation)

The logical path `/projects/<project-name>/project_brief.md` names the artefact for authors and any future export. **Canonical storage** in this app is the Firestore project document field **`projectBriefMarkdown`** (a single markdown string per project). The project’s `name` and `id` stand in for the folder segment; there is no separate filesystem or Cloud Storage object required for v1.

---

## Readiness and explicit TBD

**Missing** (gap analysis): the section is empty, contains only boilerplate from the template with no edits, or is only a bare placeholder token such as `TBD` / `null` / `N/A` **with no surrounding sentence**.

**Explicit TBD** (e.g. “Budget TBD — to be agreed with finance in April”): counts as **present** (not missing) so the author is not penalised for stating uncertainty. It is usually classified **weak** until replaced with concrete, actionable detail.

**Readiness tiers** (required sections are those listed in §8 “Minimum required for ready”):

- **`not_ready`**: at least one required section is **missing**.
- **`mostly_ready`**: no required section is **missing**, but at least one required section is **weak** (including explicit-TBD-only lines where concrete values are still needed for handoff).
- **`ready`**: every required section is **present**, **usable**, and **not weak** — suitable for handoff to external planning tools.

---

## Product Behaviour Required

### 1. Add a "New Project Brief" creation flow

Focus Hub needs a simple entry point for creating a new project brief.

#### Behaviour
- User creates or selects a project folder
- Focus Hub can create `/projects/<project-name>/project_brief.md`
- Use a standard template
- Pre-fill whatever is known
- Open the brief immediately after creation

#### Minimum inputs
- Project name
- Client / who it is for
- Desired outcome

Do not create a complex wizard.
Keep this lightweight.

---

### 2. Add ability to open an existing `project_brief.md`

Focus Hub must be able to open a specific brief file when the user asks.

Example request:
- Open `/projects/bookmark/project_brief.md`

#### Behaviour
- Read the markdown file
- Parse frontmatter
- Parse known sections
- Show a structured summary of what is understood
- Detect missing or weak sections

---

### 3. Parse the brief into a structured internal model

Parse the following frontmatter fields if present:

- id
- title
- status
- owner
- client
- created
- updated
- budget
- deadline
- priority

Parse the following sections by heading:

- Customer
- Outcome
- Deliverable
- Business Context
- Success Criteria
- Budget
- Timescale
- Constraints
- Assumptions
- In Scope
- Out of Scope
- Risks
- Dependencies
- Open Questions
- Next Decisions
- Planning Input for AI

Use heading-based parsing.
Do not rely on freeform inference if the heading exists.

---

### 4. Analyse the brief for gaps and weakness

Focus Hub must classify sections into:

- complete
- missing
- weak

#### Missing
Treat as missing if:
- section is empty
- section contains only placeholder text
- section contains `TBD`, `null`, or obvious filler

#### Weak
Treat as weak if:
- content is too vague
- outcome is not measurable
- deliverable is unclear
- budget or timescale is present but non-actionable
- in-scope exists but out-of-scope is empty
- success criteria are not testable or concrete

Use simple rules first.
Do not try to be too clever in v1.

---

### 5. Show an analysis summary in Focus Hub

When a brief is opened, Focus Hub should show:

#### Understood
What has been clearly captured.

#### Missing
Sections that are empty or undefined.

#### Weak
Sections that need tightening.

#### Suggested next question
Only one question at a time.

Example format:

- Understood: outcome, customer
- Missing: budget, timescale
- Weak: success criteria
- Next question: "What is the budget for this project?"

Keep this concise and practical.

---

### 6. Add guided completion flow

Focus Hub must help fill the brief interactively.

#### Rules
- Ask one question at a time
- Prioritise missing sections before weak ones
- Prefer this order:
  1. Customer
  2. Outcome
  3. Deliverable
  4. Business Context
  5. Success Criteria
  6. Budget
  7. Timescale
  8. Constraints
  9. In Scope
  10. Out of Scope
  11. Risks
  12. Dependencies
  13. Open Questions
  14. Next Decisions
  15. Planning Input for AI

#### Example questions
- Who is this for?
- What outcome does the customer want?
- What exactly are we delivering?
- Is there a defined budget?
- Is there a deadline or delivery window?
- What is explicitly out of scope?

Do not ask everything at once.

---

### 7. Update the markdown file safely

When the user answers a question:

- Update only the relevant section
- Preserve all other content
- Preserve markdown structure
- Preserve frontmatter formatting
- Update the `updated` field in frontmatter
- Do not rewrite the whole file unnecessarily

This is important.
Targeted edits only.

---

### 8. Add a brief readiness check

Focus Hub must decide if a brief is ready to hand off for planning.

#### Minimum required for "ready"
A brief is ready only if all of the following are present and usable:

- Customer
- Outcome
- Deliverable
- Business Context
- Success Criteria
- Budget
- Timescale
- Constraints
- In Scope
- Out of Scope

#### Readiness result
Return one of:

- not_ready
- mostly_ready
- ready

#### Guidance
- `not_ready`: too many missing fundamentals
- `mostly_ready`: enough defined to continue refining, but not ready for external planning
- `ready`: handoff quality

Also provide a short reason.

Example:
- `mostly_ready`: Missing concrete budget and out-of-scope definition
- `ready`: Brief includes customer, outcome, deliverable, constraints, success criteria, budget, and timescale

---

### 9. Add handoff recommendation

When the brief reaches `ready`, Focus Hub should say something like:

> This brief is ready for external planning tools.

Do not generate the project plan inside Focus Hub unless explicitly requested later.
For now, Focus Hub's job is to define and validate the brief.

---

## File Template to Use

Create new briefs with this structure:

```md
---
id: proj_example
title: New Project
status: definition
owner: Martin
client: TBD
created: 2026-04-10
updated: 2026-04-10
budget: null
deadline: null
priority: medium
---

# Project Brief

## Customer
Who is this for? (individual, company, internal team, etc.)

## Outcome
What does the customer ultimately want to achieve?

## Deliverable
What exactly are we creating or delivering?

## Business Context
Why is this needed now? What problem does it solve?

## Success Criteria
How will we measure success?

- [ ] Clear outcome achieved
- [ ] Deliverable meets expectations
- [ ] No critical issues

## Budget
What is the budget and any constraints around it?

## Timescale
What is the expected timeline or deadline?

## Constraints
What limitations apply?

- Budget constraints:
- Time constraints:
- Technical constraints:
- Resource constraints:
- Customer constraints:

## Assumptions
What are we assuming to be true right now?

- Assumption 1
- Assumption 2

## In Scope
What is included in this project?

- Item 1
- Item 2

## Out of Scope
What is explicitly NOT included?

- Item 1
- Item 2

## Risks
What could impact delivery or outcome?

| Risk | Impact | Likelihood | Mitigation |
|------|--------|------------|------------|
| Example risk | High | Medium | Mitigation |

## Dependencies
What external factors does this rely on?

- Dependency 1
- Dependency 2

## Open Questions
What still needs clarification?

- Question 1
- Question 2

## Next Decisions
What must be decided before moving to planning?

- Decision 1
- Decision 2

## Planning Input for AI
Summarise this project clearly for external AI tools.

- Goal:
- Deliverable:
- Key Features:
- Constraints:
- Success Criteria:
```

---

## Suggested Internal Functions

Implement the workflow with functions similar to:

- `createProjectBrief(projectPath, initialData?)`
- `loadProjectBrief(filePath)`
- `parseProjectBrief(markdown)`
- `analyseProjectBrief(brief)`
- `getNextBriefQuestion(analysis, brief)`
- `updateProjectBriefSection(filePath, sectionName, newContent)`
- `updateProjectBriefFrontmatter(filePath, updates)`
- `getBriefReadiness(brief, analysis)`

Use whatever naming fits the codebase, but keep the responsibilities clean.

---

## Suggested UI States

At minimum, the UI should support:

### Empty state
- No brief loaded

### Loaded brief state
Show:
- title
- status
- readiness
- understood sections
- missing sections
- weak sections
- next question

### Guided edit state
- current question
- answer input
- apply update action

### Ready state
- show that the brief is ready for handoff to external planning tools

Keep the UI simple.
This is a working assistant, not an enterprise workflow monster.

---

## Constraints for Implementation

- Do not build a large multi-step form
- Do not over-automate interpretation in v1
- Do not generate technical plans here
- Do not silently infer missing budget, timescale, or scope boundaries
- Do not overwrite the whole file when a single section changes

---

## Definition of Done

This feature is complete when Focus Hub can:

1. Create a `project_brief.md`
2. Open an existing `project_brief.md`
3. Parse the file into structured fields
4. Detect missing / weak sections
5. Ask one useful next question
6. Update the correct section safely
7. Recalculate readiness
8. Tell the user when the brief is ready for external planning

---

## Build Order

Implement in this order:

1. File creation from template
2. File loading
3. Markdown parsing
4. Gap analysis
5. Question selection
6. Safe write-back
7. Readiness scoring
8. UI polish

Ship the simple version first.
Make it reliable before making it clever.
