import type { BriefSectionId } from './brief-sections'
import { ALL_BRIEF_SECTION_IDS, SECTION_HEADING } from './brief-sections'
import { DEFAULT_PROJECT_BRIEF_MARKDOWN } from './template'
import { parseProjectBrief } from './parse-project-brief'

export type SectionStatus = 'complete' | 'missing' | 'weak'

export interface SectionAnalysis {
  status: SectionStatus
}

export interface BriefAnalysis {
  sections: Record<BriefSectionId, SectionAnalysis>
  understood: BriefSectionId[]
  missing: BriefSectionId[]
  weak: BriefSectionId[]
}

let defaultBodies: Partial<Record<BriefSectionId, string>> | null = null

function getDefaultBodies(): Partial<Record<BriefSectionId, string>> {
  if (!defaultBodies) {
    defaultBodies = parseProjectBrief(DEFAULT_PROJECT_BRIEF_MARKDOWN).sections
  }
  return defaultBodies
}

function normaliseWs(s: string): string {
  return s.trim().replace(/\s+/g, ' ')
}

function isBarePlaceholderToken(t: string): boolean {
  return /^(tbd|null|n\/a|todo:?|fixme|\.{3}|—|-)$/i.test(t.trim())
}

function isBareTbdOnly(t: string): boolean {
  const w = t.trim().split(/\s+/)
  return w.length === 1 && /^tbd\.?$/i.test(w[0])
}

function isMissingSection(id: BriefSectionId, body: string | undefined): boolean {
  const t = body?.trim() ?? ''
  if (t.length === 0) return true
  if (isBareTbdOnly(t)) return true
  if (isBarePlaceholderToken(t)) return true
  const def = getDefaultBodies()[id]
  if (def && normaliseWs(t) === normaliseWs(def)) return true
  return false
}

function isWeakSection(
  id: BriefSectionId,
  body: string | undefined,
  all: Partial<Record<BriefSectionId, string>>
): boolean {
  if (isMissingSection(id, body)) return false
  const t = body!.trim()

  const explicitUncertainty = /\bTBD\b|to be agreed|not yet (set|known|agreed)|unknown for now|n\/a for now/i.test(
    t
  )
  if ((id === 'budget' || id === 'timescale') && explicitUncertainty) return true

  if ((id === 'outcome' || id === 'deliverable' || id === 'businessContext') && t.length < 28) {
    return true
  }

  if (id === 'successCriteria' && t.length < 40) return true

  if (id === 'constraints' && t.length < 25) return true

  if (
    id === 'outOfScope' &&
    all.inScope &&
    !isMissingSection('inScope', all.inScope) &&
    !isMissingSection(id, body) &&
    t.length < 18
  ) {
    return true
  }

  return false
}

export function analyseProjectBrief(markdown: string): BriefAnalysis {
  const parsed = parseProjectBrief(markdown)
  const all = parsed.sections

  const sections = {} as Record<BriefSectionId, SectionAnalysis>
  const understood: BriefSectionId[] = []
  const missing: BriefSectionId[] = []
  const weak: BriefSectionId[] = []

  for (const id of ALL_BRIEF_SECTION_IDS) {
    if (id === 'composerSourceNotes') {
      sections[id] = { status: 'complete' }
      continue
    }
    const body = all[id]
    let status: SectionStatus
    if (isMissingSection(id, body)) {
      status = 'missing'
      missing.push(id)
    } else if (isWeakSection(id, body, all)) {
      status = 'weak'
      weak.push(id)
    } else {
      status = 'complete'
      understood.push(id)
    }
    sections[id] = { status }
  }

  return { sections, understood, missing, weak }
}

export function sectionHeadingLabel(id: BriefSectionId): string {
  return SECTION_HEADING[id]
}
