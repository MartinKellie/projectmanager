/** Default `project_brief.md` body (see cursor_project_brief_focus_hub.md). */
export const DEFAULT_PROJECT_BRIEF_MARKDOWN = `---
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
`

export interface NewBriefInputs {
  id: string
  title: string
  owner: string
  client: string
  createdYmd: string
  updatedYmd: string
}

export function buildProjectBriefFromTemplate(inputs: NewBriefInputs): string {
  const base = DEFAULT_PROJECT_BRIEF_MARKDOWN
    .replace(/^id: proj_example/m, `id: ${inputs.id}`)
    .replace(/^title: New Project/m, `title: ${escapeYamlScalar(inputs.title)}`)
    .replace(/^owner: Martin/m, `owner: ${escapeYamlScalar(inputs.owner)}`)
    .replace(/^client: TBD/m, `client: ${escapeYamlScalar(inputs.client)}`)
    .replace(/^created: [\d-]+/m, `created: ${inputs.createdYmd}`)
    .replace(/^updated: [\d-]+/m, `updated: ${inputs.updatedYmd}`)

  return base
}

function escapeYamlScalar(s: string): string {
  const t = s.trim()
  if (t === '' || /[:#\n]/.test(t) || t !== s) return JSON.stringify(s)
  return t
}
