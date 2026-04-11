import type { BriefReadinessLevel, BriefSectionId } from './brief-sections'
import {
  GUIDED_SECTION_ORDER,
  REQUIRED_FOR_READINESS,
} from './brief-sections'
import type { BriefAnalysis } from './analyse-project-brief'
import { sectionHeadingLabel } from './analyse-project-brief'

export interface BriefReadinessResult {
  level: BriefReadinessLevel
  reason: string
}

export function getBriefReadiness(analysis: BriefAnalysis): BriefReadinessResult {
  const missingReq = REQUIRED_FOR_READINESS.filter(
    (id) => analysis.sections[id].status === 'missing'
  )
  const weakReq = REQUIRED_FOR_READINESS.filter(
    (id) => analysis.sections[id].status === 'weak'
  )

  if (missingReq.length > 0) {
    return {
      level: 'not_ready',
      reason: `Missing required sections: ${missingReq.map(sectionHeadingLabel).join(', ')}.`,
    }
  }

  if (weakReq.length > 0) {
    return {
      level: 'mostly_ready',
      reason: `Present but needs tightening before handoff: ${weakReq.map(sectionHeadingLabel).join(', ')}.`,
    }
  }

  return {
    level: 'ready',
    reason:
      'This brief is ready for external planning tools — required sections are complete and usable.',
  }
}

const NEXT_QUESTIONS: Partial<Record<BriefSectionId, string>> = {
  customer: 'Who is this for (customer, audience, or internal team)?',
  outcome: 'What outcome does the customer want to achieve?',
  deliverable: 'What exactly are you creating or delivering?',
  businessContext: 'Why is this needed now? What problem does it solve?',
  successCriteria: 'How will you measure success (concrete signals)?',
  budget: 'What is the budget, or what is still to be agreed?',
  timescale: 'What is the timeline or deadline?',
  constraints: 'What limitations apply (budget, time, technical, people)?',
  inScope: 'What is explicitly included in this project?',
  outOfScope: 'What is explicitly out of scope?',
  risks: 'What could impact delivery — and how serious might it be?',
  dependencies: 'What does this work depend on?',
  assumptions: 'What are you assuming to be true?',
  openQuestions: 'What still needs clarification?',
  nextDecisions: 'What must be decided before planning execution?',
  planningInputForAi: 'Summarise this project for external planning tools in a few bullets.',
}

const REQUIRED_SET = new Set<BriefSectionId>(REQUIRED_FOR_READINESS)
const REQUIRED_ORDER = GUIDED_SECTION_ORDER.filter((id) => REQUIRED_SET.has(id))

/** Next section to address in guided flow: required missing first, then other missing, then weak. Stops when handoff-ready. */
export function getNextGuidedSectionId(analysis: BriefAnalysis): BriefSectionId | null {
  if (getBriefReadiness(analysis).level === 'ready') return null

  for (const id of REQUIRED_ORDER) {
    if (analysis.sections[id]?.status === 'missing') return id
  }
  for (const id of GUIDED_SECTION_ORDER) {
    if (analysis.sections[id]?.status === 'missing') return id
  }
  for (const id of GUIDED_SECTION_ORDER) {
    if (analysis.sections[id]?.status === 'weak') return id
  }
  return null
}

/**
 * One question at a time for the next guided section (missing first, then weak).
 */
export function getNextBriefQuestion(analysis: BriefAnalysis): string | null {
  const id = getNextGuidedSectionId(analysis)
  if (!id) return null
  const q = NEXT_QUESTIONS[id]
  if (q) return q
  return `Please add detail under “${sectionHeadingLabel(id)}”.`
}
