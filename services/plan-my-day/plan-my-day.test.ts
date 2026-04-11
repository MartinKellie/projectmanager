import assert from 'node:assert/strict'
import test from 'node:test'
import { deriveCanonicalPlanLabel, derivePlanReasonLabel } from './labels'
import { buildPlanningCandidates, rankPlanningCandidates } from './ranking'
import { selectPlanTasksWithEffortBalance } from './planner'
import type { PlanningCandidate, PlanningTaskSignals, TodayIntentInput } from './types'
import type { Project } from '@/types/database'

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

test('deriveCanonicalPlanLabel follows precedence: Overdue > Due > Blocker > Focus > Quick win (meaningful intent)', () => {
  const m = true
  assert.equal(
    deriveCanonicalPlanLabel(sig({ blocking: true, actionableToday: true, overdue: true }), m),
    'Overdue'
  )
  assert.equal(
    deriveCanonicalPlanLabel(sig({ dueSoon: true, blocking: true, actionableToday: true }), m),
    'Due'
  )
  assert.equal(
    deriveCanonicalPlanLabel(sig({ blocking: true, actionableToday: true }), m),
    'Blocker'
  )
  assert.equal(
    deriveCanonicalPlanLabel(sig({ overdue: true, matchedIntent: true }), m),
    'Overdue'
  )
  assert.equal(deriveCanonicalPlanLabel(sig({ matchedIntent: true }), m), 'Focus')
  assert.equal(deriveCanonicalPlanLabel(sig({ quickWin: true }), m), 'Quick win')
  assert.equal(deriveCanonicalPlanLabel(sig({}), m), null)
})

test('deriveCanonicalPlanLabel without meaningful intent: no default Focus; Quick win still applies', () => {
  assert.equal(deriveCanonicalPlanLabel(sig({ matchedIntent: true }), false), null)
  assert.equal(deriveCanonicalPlanLabel(sig({ quickWin: true }), false), 'Quick win')
})

test('derivePlanReasonLabel legacy: empty signals fall back to Focus', () => {
  assert.equal(derivePlanReasonLabel(sig({})), 'Focus')
})

test('rankPlanningCandidates is deterministic for identical inputs', () => {
  const p = (id: string, bucket: number, tie: number): PlanningCandidate => ({
    source: {
      id,
      projectId: 'p1',
      projectName: 'P',
      title: `Task ${id}`,
      status: 'todo',
    },
    signals: sig({}),
    priorityBucket: bucket,
    tieBreakScore: tie,
  })

  const a = [p('b', 2, 10), p('a', 2, 10), p('c', 1, 0)]
  const r1 = rankPlanningCandidates(a)
  const r2 = rankPlanningCandidates([...a].reverse())
  assert.deepEqual(
    r1.map((x) => x.source.id),
    r2.map((x) => x.source.id)
  )
  assert.deepEqual(r1.map((x) => x.source.id), ['c', 'a', 'b'])
})

test('selectPlanTasksWithEffortBalance avoids more than two heavy tasks when alternatives exist', () => {
  const heavy = (id: string): PlanningCandidate => ({
    source: {
      id,
      projectId: 'p',
      projectName: 'P',
      title: 'x'.repeat(200),
      status: 'todo',
      effort: 'heavy',
    },
    signals: sig({}),
    priorityBucket: 6,
    tieBreakScore: 0,
  })
  const light = (id: string): PlanningCandidate => ({
    source: {
      id,
      projectId: 'p',
      projectName: 'P',
      title: 'short',
      status: 'todo',
      effort: 'small',
    },
    signals: sig({}),
    priorityBucket: 6,
    tieBreakScore: 1,
  })

  const ranked = [
    heavy('h1'),
    heavy('h2'),
    heavy('h3'),
    light('s1'),
    light('s2'),
    light('s3'),
  ]
  const picked = selectPlanTasksWithEffortBalance(ranked, 5)
  const heavies = picked.filter((c) => (c.source.effort ?? 'medium') === 'heavy').length
  assert.ok(heavies <= 2)
  assert.equal(picked.length, 5)
})

test('buildPlanningCandidates marks overdue before dueSoon for same due project', () => {
  const todayIntent: TodayIntentInput = {
    rawText: '',
    createdAt: new Date().toISOString(),
  }
  const projectOverdue: Project = {
    id: 'proj1',
    userId: 'u',
    businessId: null,
    name: 'Overdue project',
    clientName: 'c',
    fixedFee: null,
    deadline: '2020-01-01',
    confidenceScore: 50,
    lastTouchedAt: new Date().toISOString(),
    createdAt: new Date().toISOString(),
    archived: false,
    templateProjectId: null,
    currentPhase: 'build',
  }
  const projectSoon: Project = {
    ...projectOverdue,
    id: 'proj2',
    name: 'Soon project',
    deadline: '2035-12-31',
  }

  const map = new Map([
    ['proj1', projectOverdue],
    ['proj2', projectSoon],
  ])

  const tasks = [
    {
      id: 'a1',
      projectId: 'proj1',
      projectName: 'Overdue project',
      title: 'Do thing one',
      status: 'todo' as const,
      projectPhase: 'build' as const,
    },
    {
      id: 'a2',
      projectId: 'proj2',
      projectName: 'Soon project',
      title: 'Do thing two',
      status: 'todo' as const,
      projectPhase: 'build' as const,
    },
  ]

  const candidates = buildPlanningCandidates(tasks, map, todayIntent, '2026-04-10', new Date('2026-04-10T12:00:00'))
  const ranked = rankPlanningCandidates(candidates)
  assert.equal(ranked[0]?.source.id, 'a1')
})
