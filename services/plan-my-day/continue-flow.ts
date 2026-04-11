import {
  getDocument,
  updateDocument,
  dailyPlanCollection,
  dateToTimestamp,
} from '@/lib/storage/firestore'
import { getTodayDateString } from '@/lib/utils/date'
import type { DailyPlan } from '@/types/database'
import type { ActionResponse } from '@/types/actions'
import { getUserActions, surfaceActionsForDailyPlan } from '../actions'
import { getUserProjects } from '../projects'
import { getTodayIntent } from '../daily-intent'
import { approveTodayPlanRecord, getTodayPlanRecord } from '../daily-plan-record'
import { SCOPE_TASK_GROUPS } from '@/lib/scope-task-grouping'
import {
  appendInsertionToSnapshot,
  buildTodayIntentFromRaw,
  pickContinueInsertion,
} from './continue-plan'

export async function continueDeterministicDailyPlan(
  userId: string
): Promise<ActionResponse<{ inserted: boolean; message?: string }>> {
  try {
    const docId = `${userId}_${getTodayDateString()}`
    const plan = await getDocument<DailyPlan>(dailyPlanCollection, docId)
    if (!plan?.deterministicPlan) {
      return {
        success: false,
        error: 'No deterministic daily plan to continue. Generate a plan first.',
      }
    }

    const [actionsResult, projectsResult, intentResult] = await Promise.all([
      getUserActions(userId),
      getUserProjects(userId),
      getTodayIntent(userId),
    ])

    if (!actionsResult.success || !actionsResult.data) {
      return { success: false, error: 'Failed to load actions' }
    }
    if (!projectsResult.success || !projectsResult.data) {
      return { success: false, error: 'Failed to load projects' }
    }

    const intentText = intentResult.success && intentResult.data?.intentText
      ? intentResult.data.intentText
      : plan.deterministicPlan.todayIntentSnapshot

    const todayIntent = buildTodayIntentFromRaw(intentText)
    const picked = pickContinueInsertion({
      snapshot: plan.deterministicPlan,
      activeActions: actionsResult.data,
      projects: projectsResult.data.filter((p) => !p.archived),
      todayIntent,
      todayLocalDay: getTodayDateString(),
      now: new Date(),
    })

    if (!picked) {
      return {
        success: true,
        data: {
          inserted: false,
          message: 'Nothing strong enough to add right now. Keep going with what’s on your list.',
        },
      }
    }

    const insertedAction = actionsResult.data.find((a) => a.id === picked.actionId)
    const insertedProject = insertedAction?.projectId
      ? projectsResult.data.find((p) => p.id === insertedAction.projectId)
      : null
    const wsLabel = insertedAction?.scopeGroup
      ? SCOPE_TASK_GROUPS.find((g) => g.key === insertedAction.scopeGroup)?.label ?? null
      : null

    const nextSnapshot = appendInsertionToSnapshot(
      plan.deterministicPlan,
      picked.actionId,
      picked.label,
      {
        projectName: insertedProject?.name,
        workstreamName: wsLabel,
      }
    )

    const orderedIds = nextSnapshot.tasks.map((t) => t.actionId)
    const surfaceResult = await surfaceActionsForDailyPlan(userId, orderedIds)
    if (!surfaceResult.success) {
      return { success: false, error: surfaceResult.error || 'Failed to surface actions' }
    }

    const now = dateToTimestamp(new Date())
    await updateDocument(dailyPlanCollection, docId, {
      finalActionIds: orderedIds,
      proposedActionIds: orderedIds,
      deterministicPlan: nextSnapshot,
      updatedAt: now,
    })

    const recordResult = await getTodayPlanRecord(userId)
    const record = recordResult.success ? recordResult.data : null
    const approval = await approveTodayPlanRecord(
      userId,
      {
        intent: intentText || null,
        plannerContext: record?.plannerContext ?? null,
        approvedActionIds: orderedIds,
      },
      record?.version
    )
    if (!approval.success && approval.error === 'stale_write_conflict') {
      return { success: false, error: 'stale_write_conflict' }
    }

    return {
      success: true,
      data: {
        inserted: true,
        message: 'Added one more task to your plan.',
      },
    }
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to continue daily plan',
    }
  }
}
