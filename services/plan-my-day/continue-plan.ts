import type {
  Action,
  DeterministicDailyPlanSnapshot,
  PlanInterventionSummary,
  PlanReasonLabel,
  Project,
} from '@/types/database'
import { getTodayDateString } from '@/lib/utils/date'
import { normalizePlanningTaskSources } from './normalize'
import { buildPlanningCandidates, rankPlanningCandidates } from './ranking'
import { deriveCanonicalPlanLabel } from './labels'
import { isMeaningfulTodayIntent } from './intent-match'
import type { PlanningTaskSignals } from './types'
import {
  MAX_INSERTIONS_PER_DAY,
  PLAN_MY_DAY_ENGINE_VERSION,
  type TodayIntentInput,
} from './types'

function insertionPlanLabel(
  signals: PlanningTaskSignals,
  rawIntent: string
): PlanReasonLabel | null {
  const intentMeaningful = isMeaningfulTodayIntent(rawIntent)
  const canonical = deriveCanonicalPlanLabel(signals, intentMeaningful)
  if (canonical !== null) return canonical
  if (!intentMeaningful) return 'Focus'
  return null
}

function isStrongInsertionCandidate(bucket: number, overdue: boolean): boolean {
  if (bucket <= 3) return true
  if (overdue) return true
  return bucket <= 4
}

export function pickContinueInsertion(args: {
  snapshot: DeterministicDailyPlanSnapshot
  activeActions: Action[]
  projects: Project[]
  todayIntent: TodayIntentInput
  todayLocalDay: string
  now: Date
}): { actionId: string; label: PlanReasonLabel } | null {
  const { snapshot, activeActions, projects, todayIntent, todayLocalDay, now } = args

  if (snapshot.insertionsToday >= MAX_INSERTIONS_PER_DAY) return null

  const activeById = new Map(activeActions.map((a) => [a.id, a]))
  const planIds = new Set(snapshot.tasks.map((t) => t.actionId))
  const stillActiveInPlan = snapshot.tasks.filter((t) => {
    const a = activeById.get(t.actionId)
    return a && a.status === 'active'
  })
  if (stillActiveInPlan.length >= 5) return null

  const remainingIds = new Set(stillActiveInPlan.map((t) => t.actionId))

  const sources = normalizePlanningTaskSources(projects, activeActions)
  const projectById = new Map(projects.map((p) => [p.id, p]))
  const candidates = rankPlanningCandidates(
    buildPlanningCandidates(sources, projectById, todayIntent, todayLocalDay, now)
  )

  for (const c of candidates) {
    if (remainingIds.has(c.source.id)) continue
    if (planIds.has(c.source.id)) continue
    if (!isStrongInsertionCandidate(c.priorityBucket, c.signals.overdue)) continue
    const label = insertionPlanLabel(c.signals, todayIntent.rawText)
    if (label === null) continue
    return {
      actionId: c.source.id,
      label,
    }
  }

  return null
}

export function appendInsertionToSnapshot(
  snapshot: DeterministicDailyPlanSnapshot,
  actionId: string,
  label: PlanReasonLabel,
  context?: { projectName?: string; workstreamName?: string | null }
): DeterministicDailyPlanSnapshot {
  const nextPos =
    (snapshot.tasks.length === 0
      ? 0
      : Math.max(...snapshot.tasks.map((t) => t.position))) + 1
  return {
    ...snapshot,
    insertionsToday: snapshot.insertionsToday + 1,
    generatedAt: new Date().toISOString(),
    tasks: [
      ...snapshot.tasks,
      {
        actionId,
        planReasonLabel: label,
        position: nextPos,
        isAnchor: false,
        rationale: {
          blocking: label === 'Blocker',
          overdue: label === 'Overdue',
          dueSoon: label === 'Due',
          matchedIntent: label === 'Focus',
          quickWin: label === 'Quick win',
        },
        projectName: context?.projectName,
        workstreamName: context?.workstreamName ?? null,
      },
    ],
  }
}

export function buildTodayIntentFromRaw(rawText: string): TodayIntentInput {
  return {
    rawText,
    createdAt: new Date().toISOString(),
  }
}

export function initialDeterministicSnapshot(args: {
  intentText: string
  proposed: Array<{
    id: string
    planReasonLabel: PlanReasonLabel
    isAnchor: boolean
    projectName?: string
    workstreamName?: string | null
  }>
  intervention?: PlanInterventionSummary
  totalCandidatesEvaluated: number
}): DeterministicDailyPlanSnapshot {
  const { intentText, proposed, intervention, totalCandidatesEvaluated } = args
  return {
    version: PLAN_MY_DAY_ENGINE_VERSION,
    generatedAt: new Date().toISOString(),
    todayIntentSnapshot: intentText,
    totalCandidatesEvaluated,
    insertionsToday: 0,
    userReordered: false,
    intervention,
    tasks: proposed.map((p, i) => ({
      actionId: p.id,
      planReasonLabel: p.planReasonLabel,
      position: i + 1,
      isAnchor: p.isAnchor,
      rationale: {},
      projectName: p.projectName,
      workstreamName: p.workstreamName ?? null,
    })),
  }
}

export function todayKeyForPlan(): string {
  return getTodayDateString()
}
