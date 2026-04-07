import type { ProjectPhase, ProjectSoftwareProfile, ProjectType } from '@/types/database'
import type { WorkstreamResolutionTrace } from '@/services/scope-import/deterministic-workstreams'

/** Normalised payload after JSON parse + validation (Gemini scope extraction). */
export interface GeminiScopeExtractionValidated {
  title: string | null
  summary: string | null
  projectType: ProjectType | null
  desiredOutcome: string | null
  currentPhase: ProjectPhase | null
  description: string | null
  constraints: string[]
  techStack: string[]
  deliveryPhases: string[]
  keyFeatureAreas: string[]
  productType: ProjectSoftwareProfile['productType'] | null
  architectureNotes: string | null
  candidateWorkstreams: string[]
  missingRequiredFields: string[]
  fieldConfidence: Record<string, number>
  tensionNotes: string[]
}

export interface ExtractedProjectDraft {
  title: string | null
  summary: string | null
  projectType: ProjectType | null
  desiredOutcome: string | null
  currentPhase: ProjectPhase | null
  description: string | null
  constraints: string | null
  softwareProfile: ProjectSoftwareProfile | null
  fieldConfidence: Record<string, number>
  tensionNotes: string[]
  /** Normalised labels for review and optional post-save structure anchoring. */
  candidateWorkstreams: string[]
  /** Keys the model could not fill (subset of scope import field ids). */
  missingRequiredFields: string[]
  /** Deterministic resolver diagnostics for scope-derived anchors. */
  resolvedWorkstreamTrace?: WorkstreamResolutionTrace | null
}

export const SCOPE_IMPORT_REQUIRED_KEYS = [
  'title',
  'summary',
  'projectType',
  'desiredOutcome',
  'currentPhase',
] as const

export type ScopeImportRequiredKey = (typeof SCOPE_IMPORT_REQUIRED_KEYS)[number]
