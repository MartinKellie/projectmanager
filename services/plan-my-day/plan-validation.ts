import type { PlanReasonLabel } from '@/types/database'
import type { PlanningCandidate } from './types'
import { isValidAnchorTitle } from './actionable-task'

export interface ProposedPlanItemLike {
  planReasonLabel: PlanReasonLabel
  rationale: string
}

/** Move a strong anchor (or best fallback) to the front. */
export function reorderForStrongAnchor(ranked: PlanningCandidate[]): PlanningCandidate[] {
  if (ranked.length === 0) return ranked

  let idx = ranked.findIndex((c) => isValidAnchorTitle(c.source.title))
  if (idx < 0) {
    idx = ranked.findIndex(
      (c) =>
        c.signals.overdue ||
        c.signals.dueSoon ||
        (c.signals.blocking && c.signals.actionableToday) ||
        c.signals.matchedIntent
    )
  }
  if (idx <= 0) return ranked

  const copy = [...ranked]
  const [anchor] = copy.splice(idx, 1)
  return [anchor, ...copy]
}

export function countLabels(
  proposed: ProposedPlanItemLike[]
): Record<PlanReasonLabel, number> {
  const init: Record<PlanReasonLabel, number> = {
    Blocker: 0,
    Due: 0,
    Overdue: 0,
    Focus: 0,
    'Quick win': 0,
  }
  for (const p of proposed) {
    init[p.planReasonLabel] = (init[p.planReasonLabel] ?? 0) + 1
  }
  return init
}
