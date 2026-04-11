import assert from 'node:assert/strict'
import test from 'node:test'
import {
  isActionableTask,
  looksLikeStructuralOrMetadata,
  normalizeVerbOutcomeTitle,
} from './actionable-task'

test('looksLikeStructuralOrMetadata rejects path-like and tiny strings', () => {
  assert.equal(looksLikeStructuralOrMetadata('src/foo/bar/baz.ts'), true)
  assert.equal(looksLikeStructuralOrMetadata('a=b'), true)
  assert.equal(looksLikeStructuralOrMetadata('fix the bug'), false)
})

test('normalizeVerbOutcomeTitle upgrades noun-only lines', () => {
  const t = normalizeVerbOutcomeTitle('Diagnostics thresholds', 'Diagnostics', {})
  assert.ok(t?.includes('Complete and verify'))
  assert.ok(t?.includes('Diagnostics thresholds'))
})

test('isActionableTask strictVerb requires leading imperative', () => {
  assert.equal(isActionableTask('Fix failing test for hash stability', { strictVerb: true }), true)
  assert.equal(isActionableTask('Diagnostics thresholds', { strictVerb: true }), false)
})
