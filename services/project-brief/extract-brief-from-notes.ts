/**
 * Deterministic extraction of project brief section hints from free-form notes.
 * No external AI — regex and phrase patterns (UK currency, hours, relative dates).
 */

import type { BriefSectionId } from './brief-sections'
import { extractTimescaleFromNotes } from './extract-timescale-from-notes'
import { updateProjectBriefSection } from './update-project-brief'

export interface BriefExtractionResult {
  sections: Partial<Record<BriefSectionId, string>>
  /** Human-readable labels for UI toasts */
  filledLabels: string[]
}

/** £1,230 · GBP amounts */
function extractBudget(text: string): string | null {
  const lines: string[] = []
  const seen = new Set<string>()

  const pound = /£\s*([\d,]+(?:\.\d{1,2})?)/gi
  let m: RegExpExecArray | null
  while ((m = pound.exec(text)) !== null) {
    const key = m[0].replace(/\s/g, '')
    if (!seen.has(key)) {
      seen.add(key)
      lines.push(`Stated budget: ${key} (from notes).`)
    }
  }

  const gbpWord = /\bGBP\s*([\d,]+(?:\.\d{1,2})?)\b/gi
  while ((m = gbpWord.exec(text)) !== null) {
    const label = `GBP ${m[1]}`
    if (!seen.has(label)) {
      seen.add(label)
      lines.push(`Stated budget: ${label} (from notes).`)
    }
  }

  const poundsWord = /\b([\d,]+(?:\.\d{1,2})?)\s*pounds?\b/gi
  while ((m = poundsWord.exec(text)) !== null) {
    const lineKey = `£${m[1]}`.replace(/\s/g, '')
    if (!seen.has(lineKey)) {
      seen.add(lineKey)
      lines.push(`Stated budget: £${m[1]} (from notes).`)
    }
  }

  const budgetEquals = /\bbudget\s*[=:]\s*£?\s*([\d,]+(?:\.\d{1,2})?)/gi
  while ((m = budgetEquals.exec(text)) !== null) {
    const lineKey = `£${m[1]}`.replace(/\s/g, '')
    if (!seen.has(lineKey)) {
      seen.add(lineKey)
      lines.push(`Stated budget: ${lineKey} (from notes).`)
    }
  }

  if (lines.length === 0) return null
  return lines.join('\n')
}

function extractSuccessCriteria(text: string): string | null {
  const patterns: RegExp[] = [
    /success\s+criteria\s+(?:is|are|when)\s+(.+?)(?=\.|$)/is,
    /success\s*:\s*(.+?)(?=\n|$)/is,
    /\bdone\s+when\s+(.+?)(?=\.|$)/is,
    /definition\s+of\s+done\s*:\s*(.+?)(?=\.|$)/is,
  ]
  for (const re of patterns) {
    const hit = text.match(re)
    if (hit?.[1]?.trim()) return hit[1].trim()
  }
  return null
}

/** Effort hours → Planning Input for AI */
function extractEffortHours(text: string): string | null {
  const m = text.match(
    /\b(\d+(?:\.\d+)?)\s*(?:hours?|hrs?)\b(?:\s+of\s+(?:work|effort))?/i
  )
  if (m) return `Estimated effort from notes: ${m[1]} hours.`
  const m2 = text.match(/\b(?:effort|estimate)\s*(?:of|:)?\s*(\d+(?:\.\d+)?)\s*h\b/i)
  if (m2) return `Estimated effort from notes: ${m2[1]} hours.`
  return null
}

const LABEL: Record<BriefSectionId, string> = {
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

/**
 * Parse free-form notes into brief section bodies. Best-effort; may return empty object.
 */
export function extractBriefSectionsFromNotes(raw: string): BriefExtractionResult {
  const text = raw.trim()
  if (!text) {
    return { sections: {}, filledLabels: [] }
  }

  const sections: Partial<Record<BriefSectionId, string>> = {}
  const filledLabels: string[] = []

  const budget = extractBudget(text)
  if (budget) {
    sections.budget = budget
    filledLabels.push(LABEL.budget)
  }

  const timescale = extractTimescaleFromNotes(text)
  if (timescale) {
    sections.timescale = timescale
    filledLabels.push(LABEL.timescale)
  }

  const success = extractSuccessCriteria(text)
  if (success) {
    sections.successCriteria = success
    filledLabels.push(LABEL.successCriteria)
  }

  const effort = extractEffortHours(text)
  if (effort) {
    sections.planningInputForAi = effort
    filledLabels.push(LABEL.planningInputForAi)
  }

  return { sections, filledLabels }
}

/** Human-readable labels for any non-empty section map (e.g. after Gemini merge). */
export function labelsForBriefSectionMap(
  sections: Partial<Record<BriefSectionId, string>>
): string[] {
  return (Object.keys(sections) as BriefSectionId[]).map((id) => LABEL[id] ?? id)
}

/** Prefer AI-extracted body per section; use rules-based text only when AI omitted that section. */
export function mergeBriefExtractionsPreferAiThenRules(
  ai: Partial<Record<BriefSectionId, string>>,
  rules: Partial<Record<BriefSectionId, string>>
): Partial<Record<BriefSectionId, string>> {
  const out: Partial<Record<BriefSectionId, string>> = {}
  const ids = new Set([
    ...(Object.keys(ai) as BriefSectionId[]),
    ...(Object.keys(rules) as BriefSectionId[]),
  ])
  for (const id of ids) {
    const a = ai[id]?.trim()
    const r = rules[id]?.trim()
    const v = a || r
    if (v) out[id] = v
  }
  return out
}

/**
 * Merge extracted section bodies into an existing brief markdown document.
 */
export function applyBriefExtractionsToMarkdown(
  fullMarkdown: string,
  sections: Partial<Record<BriefSectionId, string>>
): string {
  let md = fullMarkdown
  const ids = Object.keys(sections) as BriefSectionId[]
  for (const id of ids) {
    const body = sections[id]?.trim()
    if (body) md = updateProjectBriefSection(md, id, body)
  }
  return md
}
