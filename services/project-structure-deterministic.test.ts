import assert from 'node:assert/strict'
import test from 'node:test'
import { buildStructurePlan, computeTaskQuota } from '@/services/project-structure-plan'
import {
  canonicalizeWorkstreamList,
  deriveDeterministicWorkstreams,
  resolveDeterministicWorkstreamsFromScope,
} from '@/services/scope-import/deterministic-workstreams'
import {
  DEFAULT_IMPORT_WORKSTREAMS,
  resolveImportWorkstreamsForCreate,
} from '@/services/scope-import-create'
import {
  buildQualitySignals,
  buildTaskHash,
  buildWorkstreamHash,
  classifyFailureLayer,
} from '@/services/scope-import/diagnostics'

test('computeTaskQuota follows expected distribution', () => {
  assert.deepEqual(computeTaskQuota(3, 15), [3, 3, 3])
  assert.deepEqual(computeTaskQuota(4, 15), [3, 3, 3, 3])
  assert.deepEqual(computeTaskQuota(5, 15), [3, 3, 3, 3, 3])
  assert.deepEqual(computeTaskQuota(6, 15), [3, 3, 3, 2, 2, 2])
  assert.deepEqual(computeTaskQuota(7, 15), [3, 2, 2, 2, 2, 2, 2])
})

test('deriveDeterministicWorkstreams uses stable canonical headings', () => {
  const scope = `# Title

## Research
- Interview users

## Implementation
- Build v1

## Launch
- Prepare rollout
`
  assert.deepEqual(deriveDeterministicWorkstreams(scope), [
    'Discovery',
    'Delivery',
    'Launch',
    'Planning',
  ])
})

test('resolveImportWorkstreamsForCreate follows custom-mode gate and scope-first default', () => {
  const scope = `## Ops
## Product
## Growth`
  const defaultResult = resolveImportWorkstreamsForCreate({
    scopeMarkdown: scope,
    reviewChips: ['research', 'build'],
    customMode: false,
  })
  assert.deepEqual(defaultResult.titles, ['Ops', 'Product', 'Growth', 'Planning'])
  assert.equal(defaultResult.source, 'scope')

  const customResult = resolveImportWorkstreamsForCreate({
    scopeMarkdown: scope,
    reviewChips: ['research', 'build'],
    customMode: true,
  })
  assert.deepEqual(customResult.titles, ['Discovery', 'Delivery'])
  assert.equal(customResult.source, 'custom')

  const fallbackResult = resolveImportWorkstreamsForCreate({
    scopeMarkdown: '',
    reviewChips: [],
    customMode: false,
  })
  assert.deepEqual(fallbackResult.titles, DEFAULT_IMPORT_WORKSTREAMS)
  assert.equal(fallbackResult.source, 'default')
})

test('canonicalizeWorkstreamList collapses synonyms deterministically', () => {
  assert.deepEqual(
    canonicalizeWorkstreamList(['Discovery', 'Research', 'Build', 'Implementation', 'Go-live']),
    ['Discovery', 'Delivery', 'Launch']
  )
})

test('buildStructurePlan is deterministic for same input', async () => {
  const scope = `# App Scope

## Authentication
- Define login requirements
- Set up auth provider
- Review role matrix

## API
- Define endpoints
- Implement handlers
- Add validation

## Frontend
- Build screen layout
- Connect API responses
- Verify loading states
`

  const options = {
    importCandidateWorkstreams: ['Authentication', 'API', 'Frontend'],
  }
  const a = await buildStructurePlan(scope, 'Demo', 'Summary', options)
  const b = await buildStructurePlan(scope, 'Demo', 'Summary', options)
  const c = await buildStructurePlan(scope, 'Demo', 'Summary', options)

  assert.deepEqual(a.workstreams, b.workstreams)
  assert.deepEqual(b.workstreams, c.workstreams)
})

test('resolveDeterministicWorkstreamsFromScope is stable over 500 runs', () => {
  const scope = `# Complex scope

## Discovery and research
- Interview users
- Audit current process

## Build and delivery
- Implement core workflow
- Add tracking

## Validation
- Run UAT

## Go-live
- Prepare rollout
`

  const outputs = Array.from({ length: 500 }, () =>
    resolveDeterministicWorkstreamsFromScope(scope)
  )
  const first = JSON.stringify(outputs[0])
  for (const out of outputs) {
    assert.equal(JSON.stringify(out), first)
  }

  const firstScopeHash = outputs[0]?.trace.sourceHash || null
  const firstWorkstreamHash = buildWorkstreamHash(outputs[0]?.titles || [])
  for (const out of outputs) {
    assert.equal(out.trace.sourceHash, firstScopeHash)
    assert.equal(buildWorkstreamHash(out.titles), firstWorkstreamHash)
  }
})

test('buildStructurePlan default mode stays deterministic when chips are empty', async () => {
  const scope = `# Bare scope

Some free text without clear headings.
- First note
- Second note
`

  const plan = await buildStructurePlan(scope, 'Demo', 'Summary', {
    importCandidateWorkstreams: [],
  })

  assert.equal(plan.workstreams.length >= 3, true)
  assert.deepEqual(
    plan.workstreams.map((w) => w.title),
    ['Planning', 'Delivery', 'Validation', 'Launch']
  )
})

test('buildStructurePlan task hash is stable over 500 runs', async () => {
  const scope = `# Stable task hash

## Delivery
- Build API endpoints
- Validate payload formats

## Validation
- Run acceptance tests
`
  const taskHashes = await Promise.all(
    Array.from({ length: 500 }, async () => {
      const plan = await buildStructurePlan(scope, 'Stable', 'Summary', {
        importCandidateWorkstreams: ['Delivery', 'Validation', 'Launch'],
      })
      return buildTaskHash(plan.workstreams)
    })
  )
  const baseline = taskHashes[0]
  for (const hash of taskHashes) {
    assert.equal(hash, baseline)
  }
})

test('planFromImportWorkstreams tie case is deterministic', async () => {
  const scope = `# Tie case

## API Integration
- Define endpoint contracts

## API Interface
- Build client requests
`

  const planA = await buildStructurePlan(scope, 'Tie', 'Summary', {
    importCandidateWorkstreams: ['API'],
  })
  const planB = await buildStructurePlan(scope, 'Tie', 'Summary', {
    importCandidateWorkstreams: ['API'],
  })

  assert.deepEqual(planA.deterministicTrace?.sectionMatchMap, planB.deterministicTrace?.sectionMatchMap)
  assert.deepEqual(planA.deterministicTrace?.matchScores, planB.deterministicTrace?.matchScores)
})

test('classifyFailureLayer returns stability', () => {
  const result = classifyFailureLayer({
    scopeHash: 'scope-a',
    previousScopeHash: 'scope-a',
    workstreamHash: 'new-workstream-hash',
    previousWorkstreamHash: 'old-workstream-hash',
    matchScores: { Delivery: 8 },
  })
  assert.equal(result, 'stability')
})

test('classifyFailureLayer returns correctness', () => {
  const result = classifyFailureLayer({
    scopeHash: 'scope-a',
    previousScopeHash: 'scope-a',
    workstreamHash: 'same-workstream-hash',
    previousWorkstreamHash: 'same-workstream-hash',
    matchScores: { Delivery: 1 },
  })
  assert.equal(result, 'correctness')
})

test('classifyFailureLayer returns quality', () => {
  const qualitySignals = buildQualitySignals({
    workstreams: [
      { title: 'Planning', tasks: ['Define plan', 'Manage updates', 'Review dependencies'] },
    ],
    selectedBullets: {},
    scopeMarkdown: '## Planning\n- Capture requirements',
  })
  const result = classifyFailureLayer({
    scopeHash: 'scope-a',
    previousScopeHash: 'scope-a',
    workstreamHash: 'same-workstream-hash',
    previousWorkstreamHash: 'same-workstream-hash',
    matchScores: { Planning: 6 },
    qualitySignals,
  })
  assert.equal(result, 'quality')
})
