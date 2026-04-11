/**
 * Gemini extraction for informal project notes → brief section bodies.
 * Falls back to callers using {@link extractBriefSectionsFromNotes} when unavailable.
 */

import { callGemini } from '@/lib/ai/gemini'
import { extractJsonObjectFromModelText } from '@/services/scope-import/parse-scope-extraction-json'
import type { BriefSectionId } from './brief-sections'
import { BRIEF_NOTES_EXTRACTION_IDS, buildBriefNotesExtractionPrompt } from './extract-brief-from-notes-prompt'

const ALLOWED = new Set<string>(BRIEF_NOTES_EXTRACTION_IDS)

function normaliseGeminiPayload(raw: unknown): Partial<Record<BriefSectionId, string>> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {}
  const out: Partial<Record<BriefSectionId, string>> = {}
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (!ALLOWED.has(k)) continue
    if (typeof v !== 'string') continue
    const t = v.trim()
    if (t) out[k as BriefSectionId] = t
  }
  return out
}

export async function runGeminiBriefNotesExtraction(
  notes: string
): Promise<{ ok: true; sections: Partial<Record<BriefSectionId, string>> } | { ok: false; error: string }> {
  const trimmed = notes.trim()
  if (!trimmed) {
    return { ok: false, error: 'Notes are empty' }
  }

  try {
    const prompt = buildBriefNotesExtractionPrompt(trimmed)
    const text = await callGemini([{ role: 'user', parts: [{ text: prompt }] }], {
      temperature: 0.2,
      maxTokens: 4096,
    })
    const jsonStr = extractJsonObjectFromModelText(text)
    const parsed = JSON.parse(jsonStr) as unknown
    const sections = normaliseGeminiPayload(parsed)
    if (Object.keys(sections).length === 0) {
      return { ok: false, error: 'Model returned no usable sections' }
    }
    return { ok: true, sections }
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Gemini extraction failed'
    return { ok: false, error: msg }
  }
}
