import type { Action, Project } from '@/types/database'
import { SCOPE_TASK_GROUPS } from '@/lib/scope-task-grouping'
import type { ScopeTaskGroupKey } from '@/lib/scope-task-grouping'
import { mapProjectPhaseToStage } from './phase-map'
import { projectDueDay } from './signals'
import {
  isActionableTask,
  looksLikeStructuralOrMetadata,
  normalizeVerbOutcomeTitle,
} from './actionable-task'
import type { PlanningTaskSource, ProjectStage } from './types'

function mapActionStatus(a: Action): PlanningTaskSource['status'] {
  if (a.status === 'completed') return 'done'
  if (a.surfacedToday) return 'in_progress'
  return 'todo'
}

function inferEffort(title: string): PlanningTaskSource['effort'] {
  const n = title.length
  if (n < 55) return 'small'
  if (n < 130) return 'medium'
  return 'heavy'
}

function workstreamLabelFromAction(a: Action): string | null {
  const key = a.scopeGroup as ScopeTaskGroupKey | null | undefined
  if (!key) return null
  const g = SCOPE_TASK_GROUPS.find((x) => x.key === key)
  return g?.label ?? null
}

export interface NormalizeOptions {
  /** Stricter actionable filter (for re-evaluation). */
  strictVerb?: boolean
}

export function normalizePlanningTaskSources(
  projects: Project[],
  actions: Action[],
  options?: NormalizeOptions
): PlanningTaskSource[] {
  const projectById = new Map(projects.map((p) => [p.id, p]))
  const active = actions.filter((a) => a.status === 'active' && a.projectId)

  const out: PlanningTaskSource[] = []

  for (const a of active) {
    const project = projectById.get(a.projectId!)
    if (!project) continue

    const raw = a.text.trim()
    if (looksLikeStructuralOrMetadata(raw)) continue

    const title =
      normalizeVerbOutcomeTitle(raw, project.name, { strictVerb: options?.strictVerb }) ?? null
    if (!title || !isActionableTask(title, { strictVerb: options?.strictVerb })) continue

    const stage: ProjectStage | undefined = mapProjectPhaseToStage(
      project.currentPhase ?? null
    )

    out.push({
      id: a.id,
      projectId: a.projectId!,
      projectName: project.name,
      title,
      description: undefined,
      status: mapActionStatus(a),
      stage,
      dueDate: projectDueDay(project),
      lastTouchedAt: project.lastTouchedAt ? String(project.lastTouchedAt) : null,
      createdAt: typeof a.createdAt === 'string' ? a.createdAt : String(a.createdAt),
      isBlocking: false,
      blocksTaskIds: [],
      effort: inferEffort(title),
      tags: [],
      workstreamId: a.scopeGroup ?? null,
      workstreamName: workstreamLabelFromAction(a),
      projectPhase: project.currentPhase ?? null,
    })
  }

  return out
}
