/**
 * Validate Gemini scope JSON into a typed, defaulted payload.
 */

import type { ProjectPhase, ProjectSoftwareProfile, ProjectType } from '@/types/database'
import type { GeminiScopeExtractionValidated } from '@/types/scope-project-import'

const PROJECT_TYPES: ProjectType[] = [
  'software',
  'writing',
  'research',
  'business',
  'personal',
  'other',
]

const PROJECT_PHASES: ProjectPhase[] = [
  'idea',
  'scoping',
  'setup',
  'build',
  'test',
  'launch',
  'maintain',
]

const PRODUCT_TYPES = [
  'web_app',
  'browser_extension',
  'mobile_app',
  'api',
  'library',
  'tool',
  'other',
] as const satisfies readonly NonNullable<ProjectSoftwareProfile['productType']>[]

export class ScopeExtractionValidationError extends Error {
  constructor(
    message: string,
    readonly causeDetail?: unknown
  ) {
    super(message)
    this.name = 'ScopeExtractionValidationError'
  }
}

function asNullableString(v: unknown, max: number): string | null {
  if (v == null) return null
  if (typeof v !== 'string') return null
  const t = v.trim()
  return t ? t.slice(0, max) : null
}

function asProjectType(v: unknown): ProjectType | null {
  if (typeof v !== 'string') return null
  return PROJECT_TYPES.includes(v as ProjectType) ? (v as ProjectType) : null
}

function asProjectPhase(v: unknown): ProjectPhase | null {
  if (typeof v !== 'string') return null
  return PROJECT_PHASES.includes(v as ProjectPhase) ? (v as ProjectPhase) : null
}

function asProductType(v: unknown): ProjectSoftwareProfile['productType'] | null {
  if (typeof v !== 'string') return null
  return (PRODUCT_TYPES as readonly string[]).includes(v)
    ? (v as NonNullable<ProjectSoftwareProfile['productType']>)
    : null
}

function stringArray(v: unknown, maxItems: number, itemMax: number): string[] {
  if (!Array.isArray(v)) return []
  const out: string[] = []
  for (const x of v) {
    if (typeof x !== 'string') continue
    const t = x.trim()
    if (!t) continue
    out.push(t.slice(0, itemMax))
    if (out.length >= maxItems) break
  }
  return out
}

function missingFieldsList(v: unknown): string[] {
  if (!Array.isArray(v)) return []
  return v
    .filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
    .map((x) => x.trim().slice(0, 80))
    .slice(0, 24)
}

function confidenceMap(v: unknown): Record<string, number> {
  if (!v || typeof v !== 'object') return {}
  const out: Record<string, number> = {}
  for (const [k, val] of Object.entries(v as Record<string, unknown>)) {
    const n = typeof val === 'number' ? val : Number(val)
    if (!Number.isFinite(n)) continue
    out[k] = Math.max(0, Math.min(1, n > 1 ? n / 100 : n))
  }
  return out
}

export function validateExtractedScope(raw: unknown): GeminiScopeExtractionValidated {
  if (!raw || typeof raw !== 'object') {
    throw new ScopeExtractionValidationError('Extraction root is not an object', raw)
  }
  const o = raw as Record<string, unknown>

  return {
    title: asNullableString(o.title, 300),
    summary: asNullableString(o.summary, 4000),
    projectType: asProjectType(o.projectType),
    desiredOutcome: asNullableString(o.desiredOutcome, 4000),
    currentPhase: asProjectPhase(o.currentPhase),
    description: asNullableString(o.description, 8000),
    constraints: stringArray(o.constraints, 40, 2000),
    techStack: stringArray(o.techStack, 24, 500),
    deliveryPhases: stringArray(o.deliveryPhases, 16, 500),
    keyFeatureAreas: stringArray(o.keyFeatureAreas, 16, 500),
    productType: asProductType(o.productType),
    architectureNotes: asNullableString(o.architectureNotes, 4000),
    candidateWorkstreams: stringArray(o.candidateWorkstreams, 12, 200),
    missingRequiredFields: missingFieldsList(o.missingRequiredFields),
    fieldConfidence: confidenceMap(o.fieldConfidence),
    tensionNotes: stringArray(o.tensionNotes, 14, 500),
  }
}
