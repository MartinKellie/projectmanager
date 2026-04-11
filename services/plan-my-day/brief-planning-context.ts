/**
 * Derives deterministic planning hints from `project_brief.md` (stored as
 * `Project.projectBriefMarkdown`). No tasks are synthesised from brief text.
 *
 * Timescale dates: ISO `YYYY-MM-DD` or UK `DD/MM/YY` (first match wins ISO, else slash);
 * keyword overlap for Customer / Success Criteria (and Constraints for soft hints).
 */

import type { Project } from '@/types/database'
import { parseProjectBrief } from '@/services/project-brief/parse-project-brief'
import {
  extractFirstCalendarDateYmd,
} from '@/services/project-brief/resolve-timescale-dates'

const ISO_DATE = /\b(\d{4}-\d{2}-\d{2})\b/

/** Small stopword list so keyword boosts stay meaningful. */
const STOPWORDS = new Set([
  'the',
  'and',
  'for',
  'not',
  'but',
  'with',
  'from',
  'this',
  'that',
  'are',
  'was',
  'has',
  'have',
  'will',
  'can',
  'may',
  'must',
  'should',
  'could',
  'would',
  'into',
  'onto',
  'over',
  'per',
  'via',
  'our',
  'your',
  'their',
  'all',
  'any',
  'each',
  'use',
  'using',
  'used',
  'being',
  'been',
  'than',
  'then',
  'when',
  'what',
  'which',
  'such',
  'also',
  'only',
  'just',
  'both',
  'some',
  'able',
  'customer',
  'success',
  'criteria',
  'project',
  'delivery',
  'outcome',
  'scope',
  'tbd',
])

export interface BriefPlanningContext {
  /** First calendar date in Timescale (or whole brief if none there); used only if project has no due date */
  timescaleDueDayYmd: string | null
  /** Normalised tokens (length ≥ 3) from brief sections for title overlap */
  priorityKeywords: string[]
}

function tokenizeForKeywords(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 3 && !STOPWORDS.has(t))
}

/**
 * First ISO `YYYY-MM-DD` in text (Timescale or elsewhere in brief).
 * Exported for tests.
 */
export function extractFirstIsoDateYmd(text: string): string | null {
  const m = text.match(ISO_DATE)
  return m ? m[1] : null
}

function collectKeywordsFromSections(
  sections: Partial<Record<string, string>>
): string[] {
  const keys = ['customer', 'successCriteria', 'constraints'] as const
  const seen = new Set<string>()
  const out: string[] = []
  for (const k of keys) {
    const body = sections[k]?.trim() ?? ''
    if (!body) continue
    for (const w of tokenizeForKeywords(body)) {
      if (seen.has(w)) continue
      seen.add(w)
      out.push(w)
      if (out.length >= 40) return out
    }
  }
  return out
}

export function buildBriefPlanningContext(
  markdown: string | null | undefined
): BriefPlanningContext {
  const raw = markdown?.trim() ?? ''
  if (!raw) {
    return { timescaleDueDayYmd: null, priorityKeywords: [] }
  }

  const parsed = parseProjectBrief(raw)
  const timescale = parsed.sections.timescale?.trim() ?? ''
  const timescaleDueDayYmd =
    extractFirstCalendarDateYmd(timescale) ??
    extractFirstCalendarDateYmd(raw) ??
    null

  const priorityKeywords = collectKeywordsFromSections(parsed.sections)

  return { timescaleDueDayYmd, priorityKeywords }
}

export function buildBriefContextByProjectId(
  projects: Project[]
): Map<string, BriefPlanningContext> {
  const m = new Map<string, BriefPlanningContext>()
  for (const p of projects) {
    m.set(p.id, buildBriefPlanningContext(p.projectBriefMarkdown))
  }
  return m
}

/**
 * Tie-break: lower score is better. Returns a value to subtract from raw tie-break
 * (so stronger brief alignment ranks earlier).
 */
export function briefKeywordAlignmentPenaltyReduction(
  taskTitle: string,
  ctx: BriefPlanningContext | undefined
): number {
  if (!ctx || ctx.priorityKeywords.length === 0) return 0
  const hay = taskTitle.toLowerCase()
  let hits = 0
  for (const kw of ctx.priorityKeywords) {
    if (hay.includes(kw)) hits += 1
  }
  const capped = Math.min(hits, 8)
  return capped * 18
}

export { extractFirstCalendarDateYmd }
