/**
 * Map validated Gemini scope payload to UI draft + merged software profile.
 */

import type { ProjectSoftwareProfile } from '@/types/database'
import type { ExtractedProjectDraft, GeminiScopeExtractionValidated } from '@/types/scope-project-import'
import { normalizeCandidateWorkstreams } from '@/services/scope-import/normalize-candidate-workstreams'

function buildSoftwareProfile(v: GeminiScopeExtractionValidated): ProjectSoftwareProfile | null {
  const techStack = v.techStack.length ? v.techStack : undefined
  const deliveryPhases = v.deliveryPhases.length ? v.deliveryPhases : undefined
  const keyFeatureAreas = v.keyFeatureAreas.length ? v.keyFeatureAreas : undefined
  const productType = v.productType ?? undefined
  const architectureNotes = v.architectureNotes?.trim() || null

  if (
    !productType &&
    !techStack?.length &&
    !deliveryPhases?.length &&
    !keyFeatureAreas?.length &&
    !architectureNotes
  )
    return null

  return {
    ...(productType ? { productType } : {}),
    ...(techStack?.length ? { techStack } : {}),
    ...(architectureNotes != null ? { architectureNotes } : {}),
    ...(deliveryPhases?.length ? { deliveryPhases } : {}),
    ...(keyFeatureAreas?.length ? { keyFeatureAreas } : {}),
  }
}

function constraintsToString(lines: string[]): string | null {
  if (!lines.length) return null
  return lines.join('\n\n').slice(0, 8000)
}

export function mapValidatedScopeToExtractedDraft(
  v: GeminiScopeExtractionValidated
): ExtractedProjectDraft {
  const candidateWorkstreams = normalizeCandidateWorkstreams(v.candidateWorkstreams)

  return {
    title: v.title,
    summary: v.summary,
    projectType: v.projectType,
    desiredOutcome: v.desiredOutcome,
    currentPhase: v.currentPhase,
    description: v.description,
    constraints: constraintsToString(v.constraints),
    softwareProfile: buildSoftwareProfile(v),
    fieldConfidence: v.fieldConfidence,
    tensionNotes: v.tensionNotes,
    candidateWorkstreams,
    missingRequiredFields: v.missingRequiredFields,
  }
}
