import type { PlanReasonLabel } from '@/types/database'
import { deriveCanonicalPlanLabel } from './labels'
import { isMeaningfulTodayIntent } from './intent-match'
import type { PlanningCandidate } from './types'
import { MAX_PLAN_TASKS } from './types'

const DEFAULT_FOCUS_SOFT_MAX = 3
const HARD_MAX_FOCUS = 4
const MAX_QUICK_WIN = 1

function isUrgentLabel(L: PlanReasonLabel | null): boolean {
  return L === 'Overdue' || L === 'Due' || L === 'Blocker'
}

export function effectiveLabel(
  c: PlanningCandidate,
  intentMeaningful: boolean,
  placeholderFocusIds: Set<string>
): PlanReasonLabel | null {
  const base = deriveCanonicalPlanLabel(c.signals, intentMeaningful)
  if (base !== null) return base
  if (!intentMeaningful && placeholderFocusIds.has(c.source.id)) return 'Focus'
  return null
}

/**
 * When the user did not set a meaningful intent, allow up to three ranked "unlabeled"
 * tasks to appear as Focus (deterministic placeholder — not keyword intent).
 */
function placeholderFocusEligibleIds(
  ranked: PlanningCandidate[],
  intentMeaningful: boolean,
  maxPlaceholder: number
): Set<string> {
  const out = new Set<string>()
  if (intentMeaningful) return out
  let n = 0
  for (const c of ranked) {
    const withoutIntent = deriveCanonicalPlanLabel(c.signals, false)
    if (withoutIntent !== null) continue
    if (n >= maxPlaceholder) break
    out.add(c.source.id)
    n += 1
  }
  return out
}

export function selectComposedPlanCandidates(args: {
  ranked: PlanningCandidate[]
  todayIntentRaw: string
  maxTasks?: number
  focusSoftMax?: number
}): PlanningCandidate[] {
  const maxTasks = args.maxTasks ?? MAX_PLAN_TASKS
  const focusSoftMax = args.focusSoftMax ?? DEFAULT_FOCUS_SOFT_MAX
  const intentMeaningful = isMeaningfulTodayIntent(args.todayIntentRaw)
  const placeholderIds = placeholderFocusEligibleIds(
    args.ranked,
    intentMeaningful,
    focusSoftMax
  )

  const selectable = args.ranked.filter(
    (c) => effectiveLabel(c, intentMeaningful, placeholderIds) !== null
  )
  if (selectable.length === 0) return []

  const selId = new Set(selectable.map((c) => c.source.id))
  const inRankOrder: PlanningCandidate[] = []
  for (const c of args.ranked) {
    if (selId.has(c.source.id)) inRankOrder.push(c)
  }

  const urgentExists = inRankOrder.some((c) =>
    isUrgentLabel(deriveCanonicalPlanLabel(c.signals, intentMeaningful))
  )

  const urgentFirst = inRankOrder.filter((c) =>
    isUrgentLabel(deriveCanonicalPlanLabel(c.signals, intentMeaningful))
  )
  const urgentId = new Set(urgentFirst.map((c) => c.source.id))
  const nonUrgent = inRankOrder.filter((c) => !urgentId.has(c.source.id))
  const orderedSelectable = [...urgentFirst, ...nonUrgent]

  const selected: PlanningCandidate[] = []
  const used = new Set<string>()
  let focusCount = 0
  let quickCount = 0
  let urgentTaken = 0

  const labelOf = (c: PlanningCandidate) =>
    effectiveLabel(c, intentMeaningful, placeholderIds)!

  const tryAdd = (c: PlanningCandidate, relaxFocusCap: boolean): boolean => {
    if (used.has(c.source.id)) return false
    const L = labelOf(c)

    if (urgentExists && urgentTaken === 0 && L === 'Focus') return false

    if (L === 'Quick win' && quickCount >= MAX_QUICK_WIN) return false

    if (L === 'Focus') {
      if (!relaxFocusCap && focusCount >= focusSoftMax) return false
      if (focusCount >= HARD_MAX_FOCUS) return false
      if (focusCount >= focusSoftMax && !relaxFocusCap) {
        const remaining = orderedSelectable.filter((x) => !used.has(x.source.id))
        const strongerLater = remaining.some((x) => {
          const lx = labelOf(x)
          return lx !== 'Focus'
        })
        if (strongerLater) return false
      }
    }

    selected.push(c)
    used.add(c.source.id)
    if (isUrgentLabel(L)) urgentTaken += 1
    if (L === 'Focus') focusCount += 1
    if (L === 'Quick win') quickCount += 1
    return true
  }

  for (const c of orderedSelectable) {
    if (selected.length >= maxTasks) break
    tryAdd(c, false)
  }

  for (const c of orderedSelectable) {
    if (selected.length >= maxTasks) break
    if (used.has(c.source.id)) continue
    tryAdd(c, true)
  }

  return selected.slice(0, maxTasks)
}

export interface CompositionQualityIssue {
  code: string
}

export function validatePlanComposition(args: {
  selected: PlanningCandidate[]
  rankedPool: PlanningCandidate[]
  todayIntentRaw: string
  labelOf: (c: PlanningCandidate) => PlanReasonLabel
}): CompositionQualityIssue[] {
  const issues: CompositionQualityIssue[] = []
  const { selected, rankedPool, labelOf } = args
  if (selected.length === 0) return issues

  const labels = selected.map(labelOf)
  const focusN = labels.filter((l) => l === 'Focus').length
  const qwN = labels.filter((l) => l === 'Quick win').length

  if (focusN >= 4) issues.push({ code: 'focus_count_high' })
  if (selected.length >= 4 && focusN >= selected.length - 1) {
    issues.push({ code: 'focus_dominant' })
  }
  if (labels.every((l) => l === labels[0])) {
    issues.push({ code: 'all_same_label' })
  }
  if (labelOf(selected[0]) === 'Quick win') issues.push({ code: 'anchor_quick_win' })

  const intentMeaningful = isMeaningfulTodayIntent(args.todayIntentRaw)
  const poolUrgent = rankedPool.some((c) =>
    isUrgentLabel(deriveCanonicalPlanLabel(c.signals, intentMeaningful))
  )
  const selUrgent = selected.some((c) => isUrgentLabel(labelOf(c)))
  if (poolUrgent && !selUrgent) issues.push({ code: 'missed_pool_urgent' })

  if (qwN > 1) issues.push({ code: 'too_many_quick_win' })

  return issues
}

export function createPlanLabelContext(
  todayIntentRaw: string,
  ranked: PlanningCandidate[],
  focusSoftMax: number
): {
  intentMeaningful: boolean
  placeholderIds: Set<string>
  labelOf: (c: PlanningCandidate) => PlanReasonLabel
  isPlaceholderFocus: (c: PlanningCandidate) => boolean
} {
  const intentMeaningful = isMeaningfulTodayIntent(todayIntentRaw)
  const placeholderIds = placeholderFocusEligibleIds(
    ranked,
    intentMeaningful,
    focusSoftMax
  )
  return {
    intentMeaningful,
    placeholderIds,
    labelOf: (c) => effectiveLabel(c, intentMeaningful, placeholderIds)!,
    isPlaceholderFocus: (c) =>
      !intentMeaningful &&
      placeholderIds.has(c.source.id) &&
      deriveCanonicalPlanLabel(c.signals, false) === null,
  }
}

export function anchorNotQuickWin(
  picked: PlanningCandidate[],
  labelOf: (c: PlanningCandidate) => PlanReasonLabel
): PlanningCandidate[] {
  if (picked.length < 2) return picked
  if (labelOf(picked[0]) !== 'Quick win') return picked
  const idx = picked.findIndex((c, i) => i > 0 && labelOf(c) !== 'Quick win')
  if (idx < 0) return picked
  const out = [...picked]
  const t = out[0]
  out[0] = out[idx]
  out[idx] = t
  return out
}

export { isMeaningfulTodayIntent }
