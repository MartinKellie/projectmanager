import assert from 'node:assert/strict'
import test from 'node:test'
import { extractBriefSectionsFromNotes } from './extract-brief-from-notes'

test('extracts budget, timescale, hours, success criteria from combined notes', () => {
  const notes = `Budget from the client is £1,230. Required in a week. The estimated time is 18 hours of work.
Success criteria is when AI sorts a new bookmark into a correct bucket.`
  const { sections, filledLabels } = extractBriefSectionsFromNotes(notes)
  assert.ok(sections.budget?.includes('£1230') || sections.budget?.includes('1,230'))
  assert.ok(sections.timescale)
  assert.ok(sections.planningInputForAi?.includes('18'))
  assert.ok(sections.successCriteria?.toLowerCase().includes('bookmark'))
  assert.ok(filledLabels.length >= 4)
})

test('returns empty when notes are empty', () => {
  const r = extractBriefSectionsFromNotes('   ')
  assert.equal(Object.keys(r.sections).length, 0)
})
