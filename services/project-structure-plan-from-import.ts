/**
 * Build deterministic starter tasks from fixed workstream titles and scope text.
 */

import type { GeneratedStructurePlan } from '@/services/project-structure-plan-types'
import { STRUCTURE_MAX_WORKSTREAMS } from '@/services/project-structure-plan-types'

const MAX_MILESTONES = 8

interface PlanFromImportWorkstreamsArgs {
  titles: string[]
  scopeMarkdown: string
  projectName: string
  taskQuotas: number[]
}

interface SectionBlock {
  title: string
  body: string
}

function normaliseForMatch(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
}

function parseSections(scopeMarkdown: string): SectionBlock[] {
  const sections: SectionBlock[] = []
  const lines = scopeMarkdown.split(/\r?\n/)
  let currentTitle = ''
  let body: string[] = []

  for (const line of lines) {
    const heading = line.match(/^##\s+(.+)$/)
    if (heading?.[1]) {
      if (currentTitle) {
        sections.push({ title: currentTitle, body: body.join('\n') })
      }
      currentTitle = heading[1].trim()
      body = []
      continue
    }
    if (currentTitle) body.push(line)
  }

  if (currentTitle) {
    sections.push({ title: currentTitle, body: body.join('\n') })
  }

  return sections
}

function findBestMatchingSection(title: string, sections: SectionBlock[]): { section: SectionBlock | null; score: number } {
  const titleNorm = normaliseForMatch(title)
  const titleTokens = titleNorm.split(/\s+/).filter((t) => t.length > 2)
  let best: SectionBlock | null = null
  let bestScore = 0

  for (const section of sections) {
    const headNorm = normaliseForMatch(section.title)
    let score = 0
    if (headNorm.includes(titleNorm) || titleNorm.includes(headNorm)) score += 10
    for (const tok of titleTokens) {
      if (headNorm.includes(tok)) score += 2
    }
    if (score > bestScore) {
      best = section
      bestScore = score
      continue
    }
    if (score === bestScore && best) {
      const tieBreak = section.title.localeCompare(best.title, 'en', { sensitivity: 'base' })
      if (tieBreak < 0) best = section
    }
  }

  if (bestScore <= 0) return { section: null, score: 0 }
  return { section: best, score: bestScore }
}

function extractEligibleBullets(body: string): string[] {
  const bullet = /^[\s]*[-*]\s+(.+)$/
  const out: string[] = []
  for (const line of body.split(/\r?\n/)) {
    const match = line.match(bullet)
    if (!match?.[1]) continue
    const cleaned = match[1].trim().replace(/\s+/g, ' ').slice(0, 500)
    if (!cleaned) continue
    out.push(cleaned)
  }
  return out
}

function fallbackTasksForWorkstream(title: string): string[] {
  const t = title.slice(0, 120)
  return [
    `Define ${t} requirements`,
    `Draft ${t} implementation plan`,
    `Review ${t} dependencies`,
  ]
}

function stableUnique(items: string[]): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const item of items) {
    const key = normaliseForMatch(item)
    if (!key || seen.has(key)) continue
    seen.add(key)
    out.push(item)
  }
  return out
}

export function planFromImportWorkstreams({
  titles,
  scopeMarkdown,
  projectName,
  taskQuotas,
}: PlanFromImportWorkstreamsArgs): GeneratedStructurePlan {
  const resolvedTitles = titles.slice(0, STRUCTURE_MAX_WORKSTREAMS)
  const sections = parseSections(scopeMarkdown)
  const workstreams: { title: string; tasks: string[] }[] = []
  const sectionMatchMap: Record<string, string | null> = {}
  const matchScores: Record<string, number> = {}
  const selectedBullets: Record<string, string[]> = {}
  const fallbackUsedPerWorkstream: Record<string, boolean> = {}

  for (const [index, rawTitle] of resolvedTitles.entries()) {
    const title = rawTitle.slice(0, 200)
    const quota = Math.max(0, Math.min(3, taskQuotas[index] ?? 0))
    if (quota === 0) {
      workstreams.push({ title, tasks: [] })
      continue
    }

    const sectionResult = findBestMatchingSection(title, sections)
    const section = sectionResult.section
    const bullets = section ? extractEligibleBullets(section.body) : []
    const direct = bullets.map((t) => t.slice(0, 500))
    const fallback = fallbackTasksForWorkstream(title)
    const tasks = stableUnique([...direct, ...fallback]).slice(0, quota)
    const selectedDirectCount = Math.min(direct.length, quota)

    sectionMatchMap[title] = section?.title || null
    matchScores[title] = sectionResult.score
    selectedBullets[title] = direct.slice(0, selectedDirectCount)
    fallbackUsedPerWorkstream[title] = selectedDirectCount < quota
    workstreams.push({ title, tasks })
  }

  const milestones = resolvedTitles
    .slice(0, MAX_MILESTONES)
    .map((t) => `Reach: ${t.slice(0, 200)}`)

  return {
    workstreams,
    milestones,
    openQuestions: [
      'Are there dependencies outside this scope?',
      `What is the main risk for ${projectName}?`,
    ],
    structureConfidence: 0.7,
    deterministicTrace: {
      sectionMatchMap,
      matchScores,
      selectedBullets,
      fallbackUsedPerWorkstream,
    },
  }
}
