import { SECTION_HEADING, type BriefSectionId } from './brief-sections'

/** Sections we ask Gemini to populate from free-form notes (subset of the brief). */
export const BRIEF_NOTES_EXTRACTION_IDS: BriefSectionId[] = [
  'customer',
  'outcome',
  'deliverable',
  'businessContext',
  'successCriteria',
  'budget',
  'timescale',
  'constraints',
  'planningInputForAi',
]

export function buildBriefNotesExtractionPrompt(notes: string): string {
  const lines = BRIEF_NOTES_EXTRACTION_IDS.map(
    (id) => `- "${id}": body for "## ${SECTION_HEADING[id]}"`
  ).join('\n')

  return `You are helping fill a project brief (British English). The user pasted informal notes about a project.

Return ONLY a single JSON object (no markdown outside JSON). Use only these optional string keys; omit a key if the notes give nothing useful for it:
${lines}

Rules:
- Values are plain text for that section only (no "##" headings inside values).
- Preserve amounts, dates, and success criteria wording faithfully.
- For "timescale": always include at least one concrete calendar date as **YYYY-MM-DD** when any deadline is mentioned. Resolve relative phrases (e.g. "in a week", "one week", "next week") using **today** as the reference day and state that date explicitly — do not leave only vague wording like "one week from today" without the ISO date. British-style dates (e.g. 30/05/26) must be echoed and paired with the same day as YYYY-MM-DD.
- Estimated effort in hours belongs in "planningInputForAi".

User notes:
---
${notes.trim()}
---
`
}
