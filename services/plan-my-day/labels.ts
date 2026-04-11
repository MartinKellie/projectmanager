import type { PlanReasonLabel } from '@/types/database'
import type { PlanningTaskSignals } from './types'

/**
 * Canonical label from signals only. **No default Focus.**
 * Focus only when intent is meaningful and the task matches it.
 */
export function deriveCanonicalPlanLabel(
  signals: PlanningTaskSignals,
  intentMeaningful: boolean
): PlanReasonLabel | null {
  if (signals.overdue) return 'Overdue'
  if (signals.dueSoon) return 'Due'
  if (signals.blocking && signals.actionableToday) return 'Blocker'
  if (intentMeaningful && signals.matchedIntent) return 'Focus'
  if (signals.quickWin) return 'Quick win'
  return null
}

/**
 * Legacy helper: assumes meaningful intent; falls back to Focus for empty signals.
 * Prefer `deriveCanonicalPlanLabel(signals, intentMeaningful)` for new code.
 */
export function derivePlanReasonLabel(signals: PlanningTaskSignals): PlanReasonLabel {
  return deriveCanonicalPlanLabel(signals, true) ?? 'Focus'
}
