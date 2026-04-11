import assert from 'node:assert/strict'
import test from 'node:test'
import type { Action, Project } from '@/types/database'
import { runDeterministicPlanner } from './planner'
import { normalizePlanningTaskSources } from './normalize'
import { getTodayDateString } from '@/lib/utils/date'

function baseProject(overrides: Partial<Project> & Pick<Project, 'id' | 'name'>): Project {
  return {
    userId: 'u1',
    businessId: null,
    clientName: 'Client',
    fixedFee: null,
    deadline: null,
    targetDate: null,
    confidenceScore: 50,
    lastTouchedAt: new Date().toISOString(),
    createdAt: new Date().toISOString(),
    archived: false,
    templateProjectId: null,
    currentPhase: 'build',
    ...overrides,
  }
}

function baseAction(overrides: Partial<Action> & Pick<Action, 'id' | 'projectId' | 'text'>): Action {
  return {
    userId: 'u1',
    status: 'active',
    createdAt: new Date().toISOString(),
    completedAt: null,
    surfacedToday: false,
    orderIndex: 0,
    ...overrides,
  }
}

test('runDeterministicPlanner adds planSummaryLines when a project with brief is in the plan', () => {
  const briefMd = `## Timescale\n\n2026-05-01\n## Customer\n\nTestCo\n`
  const project = baseProject({
    id: 'proj-brief',
    name: 'Alpha',
    projectBriefMarkdown: briefMd,
  })
  const actions = [
    baseAction({
      id: 'a1',
      projectId: 'proj-brief',
      text: 'Implement checkout flow for the portal',
    }),
  ]
  const today = getTodayDateString()
  const result = runDeterministicPlanner({
    projects: [project],
    actions,
    todayIntent: {
      rawText: 'Balanced attention across active work',
      createdAt: new Date().toISOString(),
    },
    todayLocalDay: today,
    now: new Date(),
  })
  assert.ok(result.proposedActions.length >= 1)
  assert.ok(result.planSummaryLines && result.planSummaryLines.length === 3)
})

test('runDeterministicPlanner omits planSummaryLines without project brief', () => {
  const project = baseProject({
    id: 'proj-no-brief',
    name: 'Beta',
    projectBriefMarkdown: null,
  })
  const actions = [
    baseAction({
      id: 'a2',
      projectId: 'proj-no-brief',
      text: 'Write API documentation for endpoints',
    }),
  ]
  const today = getTodayDateString()
  const result = runDeterministicPlanner({
    projects: [project],
    actions,
    todayIntent: {
      rawText: 'Balanced attention across active work',
      createdAt: new Date().toISOString(),
    },
    todayLocalDay: today,
    now: new Date(),
  })
  assert.ok(result.proposedActions.length >= 1)
  assert.equal(result.planSummaryLines, undefined)
})

test('normalizePlanningTaskSources does not invent tasks from brief-only projects', () => {
  const project = baseProject({
    id: 'p-only-brief',
    name: 'Gamma',
    projectBriefMarkdown: '## Outcome\n\nHuge programme of work\n## Timescale\n\n2027-01-01\n',
  })
  const out = normalizePlanningTaskSources([project], [])
  assert.equal(out.length, 0)
})
