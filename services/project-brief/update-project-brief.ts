import type { BriefSectionId } from './brief-sections'
import { getSectionHeading, mergeFrontmatter, parseProjectBrief } from './parse-project-brief'
import { getTodayDateString } from '@/lib/utils/date'

function escapeReg(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function stripLeadingFrontmatter(md: string): string {
  const m = md.match(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/)
  return m ? md.slice(m[0].length) : md
}

/**
 * Replace one `## Section` body; preserves frontmatter and all other sections.
 * Updates `updated` in frontmatter to today (local).
 */
export function updateProjectBriefSection(
  fullMarkdown: string,
  sectionId: BriefSectionId,
  newSectionBody: string
): string {
  const heading = getSectionHeading(sectionId)
  const today = getTodayDateString()
  let withFm = mergeFrontmatter(fullMarkdown, { updated: today })

  const fmBlock = withFm.match(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/)
  const front = fmBlock ? fmBlock[0] : ''
  const body = fmBlock ? withFm.slice(fmBlock[0].length) : withFm

  const h = escapeReg(heading)
  const re = new RegExp(
    `(\\n|^)(##\\s+${h}\\s*\\n)([\\s\\S]*?)(?=\\n##\\s|$)`,
    'm'
  )

  const replacementBody = `${newSectionBody.trim()}\n`
  if (re.test(body)) {
    const nextBody = body.replace(re, (_m, lead, hh) => `${lead}${hh}${replacementBody}`)
    return front + nextBody
  }

  const appended = `${body.trimEnd()}\n\n## ${heading}\n${replacementBody}`
  return front + appended
}

/** Bump `updated` only. */
export function touchProjectBriefFrontmatter(fullMarkdown: string): string {
  return mergeFrontmatter(fullMarkdown, { updated: getTodayDateString() })
}

/** Read current body for a section (trimmed). */
export function getSectionBody(
  fullMarkdown: string,
  sectionId: BriefSectionId
): string | null {
  const p = parseProjectBrief(fullMarkdown)
  const v = p.sections[sectionId]
  return v !== undefined ? v.trim() : null
}
