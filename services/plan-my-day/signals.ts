import { formatLocalDateString } from '@/lib/utils/date'
import type { Project } from '@/types/database'
import type { BriefPlanningContext } from './brief-planning-context'
import { briefKeywordAlignmentPenaltyReduction } from './brief-planning-context'
import { DUE_SOON_DAYS } from './types'
import type { PlanningTaskSource, PlanningTaskSignals, TodayIntentInput } from './types'
import { taskMatchesTodayIntent } from './intent-match'
import { intentAlignsWithProjectPhase } from './phase-map'

/** Days from local today to due day (negative = overdue). */
export function daysFromTodayToDueDay(dueDayYmd: string, todayYmd: string): number {
  const [ty, tm, td] = todayYmd.split('-').map(Number)
  const [dy, dm, dd] = dueDayYmd.split('-').map(Number)
  const t = new Date(ty, (tm || 1) - 1, td || 1).getTime()
  const u = new Date(dy, (dm || 1) - 1, dd || 1).getTime()
  return Math.round((u - t) / (24 * 60 * 60 * 1000))
}

export function projectDueDay(project: Project): string | null {
  const raw = project.targetDate ?? project.deadline
  if (!raw) return null
  const d = raw instanceof Date ? raw : new Date(raw)
  if (Number.isNaN(d.getTime())) return null
  return formatLocalDateString(d)
}

/** Calendar fields win; otherwise Timescale ISO date from project brief. */
export function effectiveDueDayYmd(
  project: Project | null,
  briefCtx: BriefPlanningContext | undefined
): string | null {
  if (project) {
    const fromProject = projectDueDay(project)
    if (fromProject) return fromProject
  }
  return briefCtx?.timescaleDueDayYmd ?? null
}

function inferEffort(title: string): 'small' | 'medium' | 'heavy' {
  const n = title.length
  if (n < 55) return 'small'
  if (n < 130) return 'medium'
  return 'heavy'
}

export function derivePlanningTaskSignals(
  task: PlanningTaskSource,
  project: Project | null,
  todayIntent: TodayIntentInput,
  todayLocalDay: string,
  _now: Date,
  briefCtx?: BriefPlanningContext | null
): PlanningTaskSignals {
  const matchedIntent = taskMatchesTodayIntent(task, todayIntent)
  const dueDay = effectiveDueDayYmd(project, briefCtx ?? undefined)
  let overdue = false
  let dueSoon = false
  if (dueDay) {
    const diff = daysFromTodayToDueDay(dueDay, todayLocalDay)
    overdue = diff < 0
    dueSoon = diff >= 0 && diff <= DUE_SOON_DAYS
  }

  const blocking = Boolean(task.isBlocking && (task.blocksTaskIds?.length ?? 0) > 0)
  const actionableToday = task.status !== 'done' && task.status !== 'paused'

  const effort = task.effort ?? inferEffort(task.title)
  const quickWin =
    effort === 'small' &&
    !overdue &&
    !dueSoon &&
    !blocking &&
    task.title.length >= 12 &&
    task.title.length < 52

  const stageMisaligned =
    todayIntent.rawText.trim().length > 0 &&
    !matchedIntent &&
    !intentAlignsWithProjectPhase(todayIntent.rawText, project?.currentPhase ?? null)

  const matchesBriefPriority =
    briefCtx != null && briefKeywordAlignmentPenaltyReduction(task.title, briefCtx) > 0

  void _now

  return {
    matchedIntent,
    overdue,
    dueSoon,
    blocking,
    quickWin,
    stageMisaligned,
    actionableToday,
    matchesBriefPriority,
  }
}
