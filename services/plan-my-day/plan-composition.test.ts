import assert from 'node:assert/strict'
import test from 'node:test'
import {
  selectComposedPlanCandidates,
  validatePlanComposition,
  createPlanLabelContext,
} from './plan-composition'
import type { PlanningCandidate, PlanningTaskSignals } from './types'

function sig(partial: Partial<PlanningTaskSignals>): PlanningTaskSignals {
  return {
    matchedIntent: false,
    overdue: false,
    dueSoon: false,
    blocking: false,
    quickWin: false,
    stageMisaligned: false,
    actionableToday: true,
    matchesBriefPriority: false,
    ...partial,
  }
}

function cand(
  id: string,
  bucket: number,
  tie: number,
  signals: PlanningTaskSignals
): PlanningCandidate {
  return {
    source: {
      id,
      projectId: 'p',
      projectName: 'P',
      title: `Task ${id}`,
      status: 'todo',
    },
    signals,
    priorityBucket: bucket,
    tieBreakScore: tie,
  }
}

test('when pool has overdue, selection includes at least one urgent before filling with Focus', () => {
  const intent = 'my keyword focus'
  const ranked: PlanningCandidate[] = [
    cand('f1', 5, 0, sig({ matchedIntent: true })),
    cand('f2', 5, 1, sig({ matchedIntent: true })),
    cand('f3', 5, 2, sig({ matchedIntent: true })),
    cand('f4', 5, 3, sig({ matchedIntent: true })),
    cand('ov', 1, 0, sig({ overdue: true })),
  ]
  const picked = selectComposedPlanCandidates({
    ranked,
    todayIntentRaw: intent,
    maxTasks: 5,
    focusSoftMax: 3,
  })
  const ctx = createPlanLabelContext(intent, ranked, 3)
  const hasOverdue = picked.some((c) => ctx.labelOf(c) === 'Overdue')
  assert.ok(hasOverdue, 'expected overdue in plan when present in pool')
  const focusN = picked.filter((c) => ctx.labelOf(c) === 'Focus').length
  assert.ok(focusN <= 4, 'hard cap is four Focus when no stronger labels remain')
})

test('validatePlanComposition flags missed urgent when pool has due items but plan has none', () => {
  const intent = 'x'
  const ranked: PlanningCandidate[] = [
    cand('d1', 2, 0, sig({ dueSoon: true })),
    cand('f1', 6, 0, sig({ matchedIntent: true })),
  ]
  const selected = [cand('f1', 6, 0, sig({ matchedIntent: true }))]
  const ctx = createPlanLabelContext(intent, ranked, 3)
  const issues = validatePlanComposition({
    selected,
    rankedPool: ranked,
    todayIntentRaw: intent,
    labelOf: ctx.labelOf,
  })
  assert.ok(issues.some((i) => i.code === 'missed_pool_urgent'))
})
