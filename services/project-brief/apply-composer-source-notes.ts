/**
 * Persists verbatim text from the brief composer into the markdown brief,
 * alongside structured sections filled by extraction.
 */

import type { BriefSectionId } from './brief-sections'
import { updateProjectBriefSection } from './update-project-brief'

const SECTION_ID: BriefSectionId = 'composerSourceNotes'

function blockquoteBody(text: string): string {
  return text
    .split(/\r?\n/)
    .map((line) => (line.length ? `> ${line}` : '>'))
    .join('\n')
}

/**
 * Replaces the "Composer source notes" section with the given text (blockquote).
 * No-op if `rawNotes` is empty or whitespace-only.
 */
export function applyComposerSourceNotesToBrief(
  fullMarkdown: string,
  rawNotes: string
): string {
  const t = rawNotes.trim()
  if (!t) return fullMarkdown

  const body = [
    'Verbatim text from the brief composer (kept alongside structured sections extracted from it):',
    '',
    blockquoteBody(t),
  ].join('\n')

  return updateProjectBriefSection(fullMarkdown, SECTION_ID, body)
}
