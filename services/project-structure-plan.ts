/**
 * Build starter plan (workstreams, milestones, questions) from scope text.
 */

import { generatePlanWithAi } from '@/services/project-structure-plan-ai'
import { planFromImportWorkstreams } from '@/services/project-structure-plan-from-import'
import type { GeneratedStructurePlan } from '@/services/project-structure-plan-types'
import {
  STRUCTURE_MAX_TOTAL_TASKS,
  STRUCTURE_MAX_WORKSTREAMS,
  STRUCTURE_MIN_WORKSTREAMS,
} from '@/services/project-structure-plan-types'
import { canonicalizeWorkstreamList, deriveDeterministicWorkstreams } from '@/services/scope-import/deterministic-workstreams'

export type { GeneratedStructurePlan } from '@/services/project-structure-plan-types'
export {
  STRUCTURE_MAX_TOTAL_TASKS,
  STRUCTURE_MAX_WORKSTREAMS,
  STRUCTURE_MIN_WORKSTREAMS,
} from '@/services/project-structure-plan-types'

const MAX_TASKS_PER_STREAM = 3
const MAX_OPEN_QUESTIONS = 8
const MAX_MILESTONES = 8
const DEFAULT_WORKSTREAMS = ['Planning', 'Delivery', 'Validation', 'Launch']

export type StarterStructureMode = 'deterministic' | 'ai'

export function computeTaskQuota(workstreamCount: number, maxTotalTasks: number): number[] {
  if (workstreamCount <= 0) return []
  const cappedCount = Math.min(workstreamCount, STRUCTURE_MAX_WORKSTREAMS)
  const base = Math.min(MAX_TASKS_PER_STREAM, Math.floor(maxTotalTasks / cappedCount))
  const quotas = Array.from({ length: cappedCount }, () => base)
  let used = quotas.reduce((sum, q) => sum + q, 0)
  let i = 0

  while (used < maxTotalTasks) {
    if (quotas[i] < MAX_TASKS_PER_STREAM) {
      quotas[i] += 1
      used += 1
    }
    i = (i + 1) % cappedCount
    if (quotas.every((q) => q >= MAX_TASKS_PER_STREAM)) break
  }

  return quotas
}

function capPlanDeterministically(
  plan: GeneratedStructurePlan,
  quotas: number[]
): GeneratedStructurePlan {
  let workstreams = plan.workstreams.slice(0, STRUCTURE_MAX_WORKSTREAMS).map((w, i) => ({
    title: w.title.slice(0, 200),
    tasks: w.tasks.filter(Boolean).slice(0, Math.max(0, quotas[i] ?? 0)),
  }))

  if (workstreams.length < STRUCTURE_MIN_WORKSTREAMS) {
    const padTitle = (i: number) => `Workstream ${i + 1}`
    while (workstreams.length < STRUCTURE_MIN_WORKSTREAMS) {
      workstreams = [
        ...workstreams,
        { title: padTitle(workstreams.length), tasks: ['Define the next concrete step'] },
      ]
    }
  }

  return {
    workstreams,
    milestones: plan.milestones.slice(0, MAX_MILESTONES).map((m) => m.slice(0, 300)),
    openQuestions: plan.openQuestions.slice(0, MAX_OPEN_QUESTIONS).map((q) => q.slice(0, 500)),
    structureConfidence: Math.max(0, Math.min(1, plan.structureConfidence)),
    deterministicTrace: plan.deterministicTrace,
  }
}

function resolvePlanningWorkstreams(
  scopeMarkdown: string,
  importCandidateWorkstreams: string[] | null | undefined,
  options?: { scopeMarkdownHash?: string | null }
): { workstreams: string[]; source: 'saved' | 'markdown' | 'default' } {
  const saved = canonicalizeWorkstreamList(importCandidateWorkstreams ?? [])
  if (saved.length > 0) return { workstreams: saved, source: 'saved' }

  if (options?.scopeMarkdownHash) {
    console.error(
      '[structure-plan] invariant violation: missing persisted workstreams for imported scope',
      JSON.stringify({ scopeMarkdownHash: options.scopeMarkdownHash })
    )
  }

  const derived = deriveDeterministicWorkstreams(scopeMarkdown)
  if (derived.length > 0) return { workstreams: derived, source: 'markdown' }

  return { workstreams: DEFAULT_WORKSTREAMS, source: 'default' }
}

function deterministicPlanFromScope(
  scopeMarkdown: string,
  projectName: string,
  importCandidateWorkstreams: string[] | null | undefined,
  options?: { scopeMarkdownHash?: string | null }
): GeneratedStructurePlan {
  const resolved = resolvePlanningWorkstreams(scopeMarkdown, importCandidateWorkstreams, options)
  const quotas = computeTaskQuota(resolved.workstreams.length, STRUCTURE_MAX_TOTAL_TASKS)
  const raw = planFromImportWorkstreams({
    titles: resolved.workstreams,
    scopeMarkdown,
    projectName,
    taskQuotas: quotas,
  })

  console.info(
    '[structure-plan] deterministic mode',
    JSON.stringify({
      source: resolved.source,
      workstreams: resolved.workstreams.length,
      quotas,
      maxTotalTasks: STRUCTURE_MAX_TOTAL_TASKS,
    })
  )

  return capPlanDeterministically(raw, quotas)
}

function aiPlanFromScope(
  scopeMarkdown: string,
  projectName: string,
  summary: string | null | undefined
): Promise<GeneratedStructurePlan> {
  return generatePlanWithAi(scopeMarkdown, projectName, summary).then((fromAi) => {
    if (fromAi) {
      const quotas = computeTaskQuota(fromAi.workstreams.length, STRUCTURE_MAX_TOTAL_TASKS)
      return capPlanDeterministically(fromAi, quotas)
    }
    const fallback = deterministicPlanFromScope(scopeMarkdown, projectName, null)
    return fallback
  })
}

export interface BuildStructurePlanOptions {
  importCandidateWorkstreams?: string[] | null
  mode?: StarterStructureMode
  scopeMarkdownHash?: string | null
}

export async function buildStructurePlan(
  scopeMarkdown: string,
  projectName: string,
  summary: string | null | undefined,
  options?: BuildStructurePlanOptions
): Promise<GeneratedStructurePlan> {
  const mode = options?.mode ?? 'deterministic'

  if (mode === 'ai') {
    console.info('[structure-plan] ai mode enabled')
    return aiPlanFromScope(scopeMarkdown, projectName, summary)
  }

  return deterministicPlanFromScope(scopeMarkdown, projectName, options?.importCandidateWorkstreams, {
    scopeMarkdownHash: options?.scopeMarkdownHash || null,
  })
}
