/**
 * Gemini-first extraction from informal notes, with rule-based fallback (same key as scope import).
 */

import {
  extractBriefSectionsFromNotes,
  labelsForBriefSectionMap,
  mergeBriefExtractionsPreferAiThenRules,
  type BriefExtractionResult,
} from './extract-brief-from-notes'
import { enrichTimescaleWithResolvedDates } from '@/services/project-brief/resolve-timescale-dates'
import type { BriefSectionId } from './brief-sections'
import { runGeminiBriefNotesExtraction } from './extract-brief-from-notes-gemini'

export type BriefNotesExtractionSource = 'gemini' | 'rules' | 'hybrid'

function hasGeminiConfigured(): boolean {
  const k = process.env.NEXT_PUBLIC_GEMINI_API_KEY
  return Boolean(k && k !== 'your_gemini_api_key_here')
}

/**
 * Try Gemini (Google AI API / same free-tier key as scope extraction); merge with deterministic rules for gaps.
 */
export async function extractBriefSectionsFromNotesAsync(
  raw: string
): Promise<BriefExtractionResult & { source: BriefNotesExtractionSource }> {
  const rulesResult = extractBriefSectionsFromNotes(raw)

  if (!hasGeminiConfigured()) {
    return { ...rulesResult, source: 'rules' }
  }

  const geminiOutcome = await runGeminiBriefNotesExtraction(raw)
  if (!geminiOutcome.ok) {
    return { ...rulesResult, source: 'rules' }
  }

  const { sections: geminiSections } = geminiOutcome
  const merged = mergeBriefExtractionsPreferAiThenRules(geminiSections, rulesResult.sections)

  if (merged.timescale?.trim()) {
    merged.timescale = enrichTimescaleWithResolvedDates(merged.timescale)
  }

  if (Object.keys(merged).length === 0) {
    return { ...rulesResult, source: 'rules' }
  }

  const filledLabels = labelsForBriefSectionMap(merged)

  const hybrid = (Object.keys(merged) as BriefSectionId[]).some(
    (id) =>
      Boolean(merged[id]?.trim()) &&
      !geminiSections[id]?.trim() &&
      Boolean(rulesResult.sections[id]?.trim())
  )

  const source: BriefNotesExtractionSource =
    Object.keys(geminiSections).length === 0 ? 'rules' : hybrid ? 'hybrid' : 'gemini'

  return {
    sections: merged,
    filledLabels,
    source,
  }
}
