/** Internal keys map to `## Heading` titles in `project_brief.md`. */

export type BriefSectionId =
  | 'customer'
  | 'outcome'
  | 'deliverable'
  | 'businessContext'
  | 'successCriteria'
  | 'budget'
  | 'timescale'
  | 'constraints'
  | 'assumptions'
  | 'inScope'
  | 'outOfScope'
  | 'risks'
  | 'dependencies'
  | 'openQuestions'
  | 'nextDecisions'
  | 'planningInputForAi'
  /** Verbatim text from the brief composer; optional, not part of readiness. */
  | 'composerSourceNotes'

export const SECTION_HEADING: Record<BriefSectionId, string> = {
  customer: 'Customer',
  outcome: 'Outcome',
  deliverable: 'Deliverable',
  businessContext: 'Business Context',
  successCriteria: 'Success Criteria',
  budget: 'Budget',
  timescale: 'Timescale',
  constraints: 'Constraints',
  assumptions: 'Assumptions',
  inScope: 'In Scope',
  outOfScope: 'Out of Scope',
  risks: 'Risks',
  dependencies: 'Dependencies',
  openQuestions: 'Open Questions',
  nextDecisions: 'Next Decisions',
  planningInputForAi: 'Planning Input for AI',
  composerSourceNotes: 'Composer source notes',
}

export const HEADING_TO_ID: Map<string, BriefSectionId> = new Map(
  (Object.keys(SECTION_HEADING) as BriefSectionId[]).map((id) => [
    SECTION_HEADING[id].toLowerCase().trim(),
    id,
  ])
)

/** Guided question priority (§6 of brief). */
export const GUIDED_SECTION_ORDER: BriefSectionId[] = [
  'customer',
  'outcome',
  'deliverable',
  'businessContext',
  'successCriteria',
  'budget',
  'timescale',
  'constraints',
  'inScope',
  'outOfScope',
  'risks',
  'dependencies',
  'openQuestions',
  'nextDecisions',
  'planningInputForAi',
  'assumptions',
]

/** Minimum sections required for `ready` (§8). */
export const REQUIRED_FOR_READINESS: BriefSectionId[] = [
  'customer',
  'outcome',
  'deliverable',
  'businessContext',
  'successCriteria',
  'budget',
  'timescale',
  'constraints',
  'inScope',
  'outOfScope',
]

export type BriefReadinessLevel = 'not_ready' | 'mostly_ready' | 'ready'

export const ALL_BRIEF_SECTION_IDS = Object.keys(SECTION_HEADING) as BriefSectionId[]
