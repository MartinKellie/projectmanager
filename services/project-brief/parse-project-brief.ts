import type { BriefSectionId } from './brief-sections'
import { HEADING_TO_ID, SECTION_HEADING } from './brief-sections'

export interface ParsedProjectBrief {
  frontmatter: Record<string, string>
  sections: Partial<Record<BriefSectionId, string>>
  bodyMarkdown: string
  raw: string
}

function parseFrontmatterBlock(raw: string): {
  frontmatter: Record<string, string>
  rest: string
} {
  const m = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/)
  if (!m) {
    return { frontmatter: {}, rest: raw }
  }
  const fm: Record<string, string> = {}
  for (const line of m[1].split(/\r?\n/)) {
    const kv = line.match(/^([a-zA-Z0-9_]+)\s*:\s*(.*)$/)
    if (!kv) continue
    const key = kv[1].trim()
    let val = kv[2].trim()
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1)
    }
    fm[key] = val
  }
  return { frontmatter: fm, rest: raw.slice(m[0].length) }
}

function normaliseHeading(h: string): string {
  return h.trim().toLowerCase()
}

/**
 * Heading-based parsing: captures `## Section` bodies until the next `##` or EOF.
 */
export function parseProjectBrief(markdown: string): ParsedProjectBrief {
  const raw = markdown.trim().length ? markdown : ''
  const { frontmatter, rest } = parseFrontmatterBlock(raw)
  const bodyMarkdown = rest.trim()

  const sections: Partial<Record<BriefSectionId, string>> = {}
  const headingRegex = /^##\s+(.+?)\s*$/gm
  const matches = [...bodyMarkdown.matchAll(headingRegex)]

  for (let i = 0; i < matches.length; i++) {
    const title = matches[i][1].trim()
    const id = HEADING_TO_ID.get(normaliseHeading(title))
    if (!id) continue
    const start = matches[i].index! + matches[i][0].length
    const next = matches[i + 1]
    const end = next ? next.index! : bodyMarkdown.length
    const chunk = bodyMarkdown.slice(start, end).trim()
    sections[id] = chunk
  }

  return { frontmatter, sections, bodyMarkdown, raw }
}


export function serializeFrontmatter(fm: Record<string, string>): string {
  const lines = Object.entries(fm).map(([k, v]) => {
    const needsQuote = /[:#\n]/.test(v) || v === ''
    const out = needsQuote ? JSON.stringify(v) : v
    return `${k}: ${out}`
  })
  return `---\n${lines.join('\n')}\n---\n\n`
}

/** Replace or insert frontmatter keys; preserves other keys. */
export function mergeFrontmatter(
  markdown: string,
  updates: Record<string, string>
): string {
  const parsed = parseProjectBrief(markdown)
  const next = { ...parsed.frontmatter, ...updates }
  const body = stripLeadingFrontmatter(markdown)
  return serializeFrontmatter(next) + body.trimStart()
}

function stripLeadingFrontmatter(md: string): string {
  const m = md.match(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/)
  return m ? md.slice(m[0].length) : md
}

export function getSectionHeading(id: BriefSectionId): string {
  return SECTION_HEADING[id]
}
