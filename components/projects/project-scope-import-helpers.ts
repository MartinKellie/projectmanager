import type { FieldOrigin, PlanningProfile, Project } from '@/types/database'
import type { ExtractedProjectDraft } from '@/types/scope-project-import'
import type { ScopeImportFormValues } from '@/components/projects/project-scope-import-fields'

export function planningProfileFromType(t: string): PlanningProfile {
  if (t === 'software') return 'software'
  if (t === 'writing') return 'writing'
  return 'generic'
}

export function emptyScopeImportForm(): ScopeImportFormValues {
  return {
    title: '',
    summary: '',
    projectType: 'software',
    desiredOutcome: '',
    currentPhase: 'scoping',
    description: '',
    constraints: '',
    clientName: '',
    businessId: '',
    candidateWorkstreams: [],
  }
}

export function draftToScopeImportForm(d: ExtractedProjectDraft): ScopeImportFormValues {
  return {
    title: d.title?.trim() || '',
    summary: d.summary?.trim() || '',
    projectType: d.projectType || 'software',
    desiredOutcome: d.desiredOutcome?.trim() || '',
    currentPhase: d.currentPhase || 'scoping',
    description: d.description?.trim() || '',
    constraints: d.constraints?.trim() || '',
    clientName: '',
    businessId: '',
    candidateWorkstreams: [...(d.candidateWorkstreams ?? [])],
  }
}

/** First substantive paragraph from scope text (for fallbacks when extraction leaves fields empty). */
export function firstParagraphFromMarkdown(raw: string): string {
  const paras = raw
    .split(/\n\s*\n/)
    .map((p) => p.replace(/^#{1,6}\s+/gm, '').replace(/^[-*]\s+/gm, '').trim())
    .filter((p) => p.length > 0)
  const pick = paras.find((p) => p.length >= 12)
  const fallback = raw.replace(/^#{1,6}\s+[^\n]*(\n|$)/, '').trim()
  return (pick ?? fallback).slice(0, 2000)
}

/**
 * When importing scope into an existing project (e.g. brief-first), merge extraction with the
 * project record so required review fields stay filled if the markdown is minimal or heuristic-only.
 */
export function mergeExtractedScopeFormWithProject(
  d: ExtractedProjectDraft,
  rawScope: string,
  existing: Project | null
): ScopeImportFormValues {
  const base = draftToScopeImportForm(d)
  const fromScope = firstParagraphFromMarkdown(rawScope)
  const summary =
    base.summary ||
    (existing?.summary?.trim() ?? '') ||
    fromScope
  const desiredOutcome =
    base.desiredOutcome.trim() ||
    (existing?.desiredOutcome?.trim() ?? '') ||
    summary
  return {
    ...base,
    title: base.title || existing?.name?.trim() || '',
    summary,
    desiredOutcome,
    projectType: d.projectType || existing?.projectType || base.projectType,
    currentPhase: d.currentPhase || existing?.currentPhase || base.currentPhase,
    description: base.description || (existing?.description?.trim() ?? '') || '',
    constraints: base.constraints || (existing?.constraints?.trim() ?? '') || '',
    clientName: base.clientName || existing?.clientName || '',
    businessId: base.businessId || existing?.businessId || '',
    candidateWorkstreams: [...(d.candidateWorkstreams ?? [])],
  }
}

export function initialFieldOrigins(d: ExtractedProjectDraft): Record<string, FieldOrigin> {
  const o: Record<string, FieldOrigin> = {}
  const keys = [
    'title',
    'summary',
    'projectType',
    'desiredOutcome',
    'currentPhase',
    'description',
    'constraints',
  ] as const
  for (const k of keys) {
    const v = d[k as keyof ExtractedProjectDraft]
    const has =
      typeof v === 'string'
        ? v.trim().length > 0
        : v != null && typeof v === 'object'
    o[k] = has ? 'extracted' : 'defaulted'
  }
  return o
}
