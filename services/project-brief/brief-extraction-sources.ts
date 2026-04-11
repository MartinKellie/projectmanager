/**
 * Builds the text corpus for brief section extraction: project notes, desired outcome,
 * and the composed brief body (excluding the verbatim composer block so we do not double-count).
 */

import { SECTION_HEADING } from '@/services/project-brief/brief-sections'
import { parseProjectBrief } from '@/services/project-brief/parse-project-brief'

function escapeReg(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/** Remove `## Composer source notes` … next `##` or EOF from a brief body (no frontmatter). */
export function stripComposerSourceSectionFromBody(bodyMarkdown: string): string {
  const h = escapeReg(SECTION_HEADING.composerSourceNotes)
  return bodyMarkdown
    .replace(
      new RegExp(
        `(^|\\r?\\n)##\\s+${h}\\s*\\r?\\n[\\s\\S]*?(?=\\r?\\n##\\s|$)`,
        'i'
      ),
      '$1'
    )
    .replace(/^\r?\n+/, '')
    .trim()
}

export interface BriefExtractionSourceParts {
  projectNotes?: string
  desiredOutcome?: string
  /** Full brief markdown including frontmatter */
  briefMarkdown?: string
}

/**
 * Single string passed to rule + Gemini extractors so budget/timescale in the large
 * composer textarea are picked up, not only the small "Project notes" field.
 */
export function combineComposerSourcesForBriefExtraction(
  parts: BriefExtractionSourceParts
): string {
  const chunks: string[] = []

  const notes = parts.projectNotes?.trim()
  if (notes) chunks.push(notes)

  const outcome = parts.desiredOutcome?.trim()
  if (outcome) chunks.push(`Desired outcome:\n${outcome}`)

  const rawMd = parts.briefMarkdown?.trim()
  if (rawMd) {
    const parsed = parseProjectBrief(rawMd)
    const body = stripComposerSourceSectionFromBody(parsed.bodyMarkdown)
    if (body.trim()) chunks.push(body)
  }

  return chunks.join('\n\n---\n\n')
}
