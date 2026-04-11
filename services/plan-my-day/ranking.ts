import type { Project } from '@/types/database'
import type { BriefPlanningContext } from './brief-planning-context'
import {
  briefKeywordAlignmentPenaltyReduction,
  buildBriefContextByProjectId,
} from './brief-planning-context'
import {
  derivePlanningTaskSignals,
  daysFromTodayToDueDay,
  effectiveDueDayYmd,
} from './signals'
import type { PlanningCandidate, PlanningTaskSignals, PlanningTaskSource, TodayIntentInput } from './types'

/** Align with label precedence: overdue → due → blocker → intent → quick win → rest */
function computePriorityBucket(signals: PlanningTaskSignals): number {
  if (signals.overdue) return 1
  if (signals.dueSoon) return 2
  if (signals.blocking && signals.actionableToday) return 3
  if (signals.matchedIntent) return 4
  if (signals.quickWin) return 5
  return 6
}

function effortRank(effort: PlanningTaskSource['effort']): number {
  if (effort === 'small') return 0
  if (effort === 'medium') return 1
  return 2
}

function computeTieBreakScore(
  task: PlanningTaskSource,
  signals: PlanningTaskSignals,
  project: Project | null,
  todayLocalDay: string,
  briefCtx?: BriefPlanningContext
): number {
  const dueDay = effectiveDueDayYmd(project, briefCtx)
  let daysToDue = 9999
  if (dueDay) daysToDue = daysFromTodayToDueDay(dueDay, todayLocalDay)

  const stagePenalty = signals.stageMisaligned ? 50_000 : 0
  const progressBoost = task.status === 'in_progress' ? -200 : 0
  const effort = effortRank(task.effort ?? 'medium')
  const briefBoost = briefKeywordAlignmentPenaltyReduction(task.title, briefCtx)

  return daysToDue * 1000 + effort * 50 + progressBoost + stagePenalty - briefBoost
}

export function buildPlanningCandidates(
  tasks: PlanningTaskSource[],
  projectById: Map<string, Project>,
  todayIntent: TodayIntentInput,
  todayLocalDay: string,
  now: Date
): PlanningCandidate[] {
  const briefByProjectId = buildBriefContextByProjectId(Array.from(projectById.values()))

  return tasks.map((source) => {
    const project = source.projectId ? projectById.get(source.projectId) ?? null : null
    const briefCtx = source.projectId ? briefByProjectId.get(source.projectId) : undefined
    const signals = derivePlanningTaskSignals(
      source,
      project,
      todayIntent,
      todayLocalDay,
      now,
      briefCtx
    )
    const bucket = computePriorityBucket(signals)
    const tieBreakScore = computeTieBreakScore(source, signals, project, todayLocalDay, briefCtx)
    return {
      source,
      signals,
      priorityBucket: bucket,
      tieBreakScore,
    }
  })
}

export function rankPlanningCandidates(candidates: PlanningCandidate[]): PlanningCandidate[] {
  return [...candidates].sort((a, b) => {
    if (a.priorityBucket !== b.priorityBucket) return a.priorityBucket - b.priorityBucket
    if (a.tieBreakScore !== b.tieBreakScore) return a.tieBreakScore - b.tieBreakScore
    return a.source.id.localeCompare(b.source.id)
  })
}
