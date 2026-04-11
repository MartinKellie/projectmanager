/**
 * Daily Planner — deterministic Plan My Day engine (task-level ranking).
 */

import { getUserProjects } from './projects'
import { getUserActions } from './actions'
import { getTodayIntent } from './daily-intent'
import type { PlanBias, PlanInterventionSummary, PlanReasonLabel } from '@/types/database'
import type { ActionResponse } from '@/types/actions'
import { getTodayDateString } from '@/lib/utils/date'
import { runDeterministicPlanner } from './plan-my-day/planner'
import { PLAN_MY_DAY_ENGINE_VERSION } from './plan-my-day/types'

export interface PlannerResult {
  proposedActions: Array<{
    id?: string
    text: string
    projectId: string | null
    projectName?: string
    workstreamName?: string | null
    rationale: string
    planReasonLabel?: PlanReasonLabel
    isAnchor?: boolean
  }>
  tensionCallouts: string[]
  anchorProjectId: string | null
  anchorRationale: string
  intervention?: PlanInterventionSummary
  deterministicMeta?: {
    version: string
    totalCandidatesEvaluated: number
  }
  planSummaryLines?: string[]
}

/**
 * Build an ordered daily plan from open tasks and today’s intent (deterministic).
 */
export async function generateDailyPlan(
  userId: string,
  planBias: PlanBias
): Promise<ActionResponse<PlannerResult>> {
  void planBias
  try {
    const [projectsResult, actionsResult, intentResult] = await Promise.all([
      getUserProjects(userId),
      getUserActions(userId),
      getTodayIntent(userId),
    ])

    if (!projectsResult.success || !projectsResult.data) {
      return { success: false, error: 'Failed to load projects' }
    }

    const projects = projectsResult.data.filter((p) => !p.archived)
    const existingActions = actionsResult.success ? actionsResult.data : []
    const intent = intentResult.success ? intentResult.data : null

    const intentText =
      intent?.intentText?.trim() || 'Balanced attention across active work'

    const result = runDeterministicPlanner({
      projects,
      actions: existingActions,
      todayIntent: {
        rawText: intentText,
        createdAt: intent?.createdAt ? String(intent.createdAt) : new Date().toISOString(),
      },
      todayLocalDay: getTodayDateString(),
      now: new Date(),
    })

    if (result.proposedActions.length === 0) {
      return {
        success: true,
        data: {
          proposedActions: [],
          tensionCallouts:
            result.tensionCallouts.length > 0
              ? result.tensionCallouts
              : [
                  'No open tasks to include in a plan. Add actionable tasks to your projects, then try again.',
                ],
          anchorProjectId: null,
          anchorRationale: 'No candidates',
          intervention: { hasIntervention: false },
          deterministicMeta: {
            version: PLAN_MY_DAY_ENGINE_VERSION,
            totalCandidatesEvaluated: result.totalCandidatesEvaluated,
          },
          planSummaryLines: result.planSummaryLines,
        },
      }
    }

    return {
      success: true,
      data: {
        proposedActions: result.proposedActions.map((a) => ({
          id: a.id,
          text: a.text,
          projectId: a.projectId,
          projectName: a.projectName,
          workstreamName: a.workstreamName,
          rationale: a.rationale,
          planReasonLabel: a.planReasonLabel,
          isAnchor: a.isAnchor,
        })),
        tensionCallouts: result.tensionCallouts,
        anchorProjectId: result.anchorProjectId,
        anchorRationale: result.anchorRationale,
        intervention: result.intervention,
        deterministicMeta: {
          version: PLAN_MY_DAY_ENGINE_VERSION,
          totalCandidatesEvaluated: result.totalCandidatesEvaluated,
        },
        planSummaryLines: result.planSummaryLines,
      },
    }
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to generate plan',
    }
  }
}
