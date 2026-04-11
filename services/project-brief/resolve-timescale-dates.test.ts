import assert from 'node:assert/strict'
import test from 'node:test'
import {
  enrichTimescaleWithResolvedDates,
  extractFirstCalendarDateYmd,
  parseUkSlashDateToYmd,
} from './resolve-timescale-dates'

test('parseUkSlashDateToYmd maps DD/MM/YY to YYYY-MM-DD', () => {
  assert.equal(parseUkSlashDateToYmd('30', '05', '26'), '2026-05-30')
  assert.equal(parseUkSlashDateToYmd('1', '1', '2027'), '2027-01-01')
})

test('extractFirstCalendarDateYmd prefers ISO then UK', () => {
  assert.equal(
    extractFirstCalendarDateYmd('Ship 2026-08-01 or 02/08/26'),
    '2026-08-01'
  )
  assert.equal(extractFirstCalendarDateYmd('Needed by 30/05/26'), '2026-05-30')
})

test('enrichTimescaleWithResolvedDates adds ISO beside UK slash date', () => {
  const out = enrichTimescaleWithResolvedDates('Needed by 30/05/26 for launch', '2026-04-11')
  assert.ok(out.includes('30/05/26 (2026-05-30)'))
})

test('enrichTimescaleWithResolvedDates appends resolved line for vague week phrasing', () => {
  const out = enrichTimescaleWithResolvedDates(
    'Delivery in one week from today.',
    '2026-04-11'
  )
  assert.ok(out.includes('2026-04-18'))
  assert.ok(out.includes('Resolved calendar date'))
})
