import type { Action } from '@/types/database'

/** Max actions shown in the primary “today” focus ring; the rest stay queued. */
export const FOCUS_ACTIONS_MAX = 5

/**
 * Caller supplies actions already ordered (e.g. by daily plan record).
 * Focus = up to five **active** tasks; completed-today items are listed separately.
 */
export function partitionTodayFocusActions(actions: Action[]): {
  focus: Action[]
  queued: Action[]
  completedToday: Action[]
} {
  const active = actions.filter((a) => a.status === 'active')
  const completedToday = actions.filter((a) => a.status === 'completed')
  return {
    focus: active.slice(0, FOCUS_ACTIONS_MAX),
    queued: active.slice(FOCUS_ACTIONS_MAX),
    completedToday,
  }
}
