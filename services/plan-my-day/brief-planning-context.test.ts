import assert from 'node:assert/strict'
import test from 'node:test'
import {
  buildBriefPlanningContext,
  extractFirstCalendarDateYmd,
  extractFirstIsoDateYmd,
  briefKeywordAlignmentPenaltyReduction,
} from './brief-planning-context'
import { effectiveDueDayYmd } from './signals'
import type { Project } from '@/types/database'

test('extractFirstIsoDateYmd finds first ISO date', () => {
  assert.equal(extractFirstIsoDateYmd('Delivery by 2026-06-30 for launch'), '2026-06-30')
  assert.equal(extractFirstIsoDateYmd('no date here'), null)
})

test('extractFirstCalendarDateYmd parses UK slash date when no ISO', () => {
  assert.equal(extractFirstCalendarDateYmd('Needed by 30/05/26'), '2026-05-30')
})

test('buildBriefPlanningContext reads UK date in Timescale', () => {
  const md = `## Timescale

Needed by 30/05/26 for go-live.
`
  const ctx = buildBriefPlanningContext(md)
  assert.equal(ctx.timescaleDueDayYmd, '2026-05-30')
})

test('buildBriefPlanningContext reads Timescale ISO and keywords', () => {
  const md = `## Timescale

Ship on 2026-08-01

## Customer

Acme Corporation retail portal

## Success Criteria

Checkout must complete under load
`
  const ctx = buildBriefPlanningContext(md)
  assert.equal(ctx.timescaleDueDayYmd, '2026-08-01')
  assert.ok(ctx.priorityKeywords.includes('acme'))
  assert.ok(ctx.priorityKeywords.includes('checkout'))
})

test('effectiveDueDayYmd prefers project calendar over brief Timescale', () => {
  const project: Project = {
    id: 'p',
    userId: 'u',
    businessId: null,
    name: 'P',
    clientName: 'c',
    fixedFee: null,
    deadline: '2025-01-15',
    confidenceScore: 50,
    lastTouchedAt: new Date().toISOString(),
    createdAt: new Date().toISOString(),
    archived: false,
    templateProjectId: null,
    currentPhase: 'build',
  }
  const brief = buildBriefPlanningContext('## Timescale\n\n2030-01-01\n')
  assert.equal(effectiveDueDayYmd(project, brief), '2025-01-15')
})

test('effectiveDueDayYmd falls back to brief Timescale when project has no date', () => {
  const project: Project = {
    id: 'p',
    userId: 'u',
    businessId: null,
    name: 'P',
    clientName: 'c',
    fixedFee: null,
    deadline: null,
    targetDate: null,
    confidenceScore: 50,
    lastTouchedAt: new Date().toISOString(),
    createdAt: new Date().toISOString(),
    archived: false,
    templateProjectId: null,
    currentPhase: 'build',
  }
  const brief = buildBriefPlanningContext('## Timescale\n\nMilestone 2026-12-20\n')
  assert.equal(effectiveDueDayYmd(project, brief), '2026-12-20')
})

test('briefKeywordAlignmentPenaltyReduction rewards title overlap', () => {
  const ctx = buildBriefPlanningContext(
    '## Customer\n\nWidgetCo\n## Success Criteria\n\nperformance\n'
  )
  const hi = briefKeywordAlignmentPenaltyReduction('Optimise WidgetCo dashboard performance', ctx)
  assert.ok(hi > 0)
  assert.equal(briefKeywordAlignmentPenaltyReduction('Unrelated work', ctx), 0)
})
