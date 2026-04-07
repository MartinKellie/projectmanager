/**
 * Persist project shell + optional post-save structure generation for scope import.
 */

import { createProject } from '@/services/projects'
import { generateProjectStructureFromApprovedScope } from '@/services/project-structure-generation'
import {
  canonicalizeWorkstreamList,
  DETERMINISTIC_RESOLVER_VERSION,
  resolveDeterministicWorkstreamsFromScope,
  type WorkstreamResolutionTrace,
} from '@/services/scope-import/deterministic-workstreams'
import type {
  FieldOrigin,
  PlanningProfile,
  ProjectPhase,
  ProjectSoftwareProfile,
  ProjectType,
} from '@/types/database'
import type { ActionResponse } from '@/types/actions'

export interface ScopeImportCreatePayload {
  userId: string
  businessId: string | null
  name: string
  clientName: string
  rawScope: string | null
  scopeSourceFileName: string | null
  summary: string
  projectType: ProjectType
  desiredOutcome: string
  currentPhase: ProjectPhase
  description: string | null
  constraints: string | null
  softwareProfile: ProjectSoftwareProfile | null | undefined
  fieldConfidence: Record<string, number>
  fieldOrigin: Record<string, FieldOrigin>
  planningProfile: PlanningProfile
  generateStarterStructure: boolean
  importCandidateWorkstreams: string[] | null
  customWorkstreamMode?: boolean
  importWorkstreamTrace?: WorkstreamResolutionTrace | null
}

export const DEFAULT_IMPORT_WORKSTREAMS = ['Planning', 'Delivery', 'Validation', 'Launch']

interface ResolvedCreateWorkstreams {
  titles: string[]
  source: 'scope' | 'custom' | 'default'
  trace: WorkstreamResolutionTrace | Record<string, unknown>
}

export function resolveImportWorkstreamsForCreate(args: {
  scopeMarkdown: string | null
  reviewChips: string[] | null
  customMode?: boolean
  traceFromExtraction?: WorkstreamResolutionTrace | null
}): ResolvedCreateWorkstreams {
  if (args.customMode) {
    const custom = canonicalizeWorkstreamList(args.reviewChips ?? [])
    if (custom.length > 0) {
      const sourceHash = args.traceFromExtraction?.sourceHash || 'custom'
      return {
        titles: custom,
        source: 'custom',
        trace: {
          sourceHash,
          headings: [],
          canonicalCandidates: custom,
          deduped: custom,
          normalizedCount: custom,
          finalTitles: custom,
          fallbackUsed: false,
          resolverVersion: `${DETERMINISTIC_RESOLVER_VERSION}-custom`,
        },
      }
    }
  }

  const resolved = resolveDeterministicWorkstreamsFromScope(args.scopeMarkdown || '')
  if (resolved.titles.length > 0) {
    return {
      titles: resolved.titles,
      source: 'scope',
      trace: resolved.trace,
    }
  }

  return {
    titles: DEFAULT_IMPORT_WORKSTREAMS,
    source: 'default',
    trace: {
      sourceHash: 'default',
      headings: [],
      canonicalCandidates: [],
      deduped: [],
      normalizedCount: DEFAULT_IMPORT_WORKSTREAMS,
      finalTitles: DEFAULT_IMPORT_WORKSTREAMS,
      fallbackUsed: true,
      resolverVersion: DETERMINISTIC_RESOLVER_VERSION,
    },
  }
}

export async function createProjectFromScopeImport(
  payload: ScopeImportCreatePayload
): Promise<ActionResponse<{ projectId: string; structureError: string | null }>> {
  const resolved = resolveImportWorkstreamsForCreate({
    scopeMarkdown: payload.rawScope,
    reviewChips: payload.importCandidateWorkstreams,
    customMode: payload.customWorkstreamMode,
    traceFromExtraction: payload.importWorkstreamTrace || null,
  })

  const createResult = await createProject(payload.userId, {
    businessId: payload.businessId,
    name: payload.name,
    clientName: payload.clientName,
    fixedFee: null,
    deadline: null,
    confidenceScore: 50,
    archived: false,
    templateProjectId: null,
    scopeMarkdown: payload.rawScope,
    scopeSourceFileName: payload.scopeSourceFileName,
    scopeSourceDocumentType: 'scope',
    summary: payload.summary,
    projectType: payload.projectType,
    desiredOutcome: payload.desiredOutcome,
    currentPhase: payload.currentPhase,
    description: payload.description,
    constraints: payload.constraints,
    softwareProfile: payload.softwareProfile ?? null,
    fieldConfidence: payload.fieldConfidence,
    fieldOrigin: payload.fieldOrigin,
    planningProfile: payload.planningProfile,
    actionGenerationMode: 'conservative',
    importCandidateWorkstreams: resolved.titles,
    importWorkstreamSource: resolved.source,
    importWorkstreamTrace: resolved.trace as unknown as Record<string, unknown>,
    scopeMarkdownHash:
      'sourceHash' in resolved.trace && typeof resolved.trace.sourceHash === 'string'
        ? resolved.trace.sourceHash
        : null,
    deterministicResolverVersion:
      'resolverVersion' in resolved.trace && typeof resolved.trace.resolverVersion === 'string'
        ? resolved.trace.resolverVersion
        : DETERMINISTIC_RESOLVER_VERSION,
    didUserCustomizeWorkstreams: resolved.source === 'custom',
  })

  if (!createResult.success) {
    return { success: false, error: createResult.error || 'Failed to create project' }
  }

  const projectId = createResult.data
  let structureError: string | null = null

  if (payload.generateStarterStructure) {
    const gen = await generateProjectStructureFromApprovedScope(payload.userId, projectId)
    if (!gen.success) structureError = gen.error || 'Structure generation failed'
  }

  return { success: true, data: { projectId, structureError } }
}
