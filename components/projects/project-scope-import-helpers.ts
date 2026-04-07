import type { FieldOrigin, PlanningProfile } from '@/types/database'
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
