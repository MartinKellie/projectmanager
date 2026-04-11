/**
 * Timescale hints from free-form notes: relative phrases, ISO, UK slash dates.
 * Output is passed through {@link enrichTimescaleWithResolvedDates}.
 */

import {
  addCalendarDaysFromYmd,
  enrichTimescaleWithResolvedDates,
  parseUkSlashDateToYmd,
} from '@/services/project-brief/resolve-timescale-dates'
import { getTodayDateString } from '@/lib/utils/date'

export function extractTimescaleFromNotes(text: string): string | null {
  const today = getTodayDateString()
  const parts: string[] = []

  if (/\bin\s+a\s+week\b/i.test(text)) {
    const due = addCalendarDaysFromYmd(today, 7)
    parts.push(
      `Interpreted "in a week" as within 7 calendar days. Target date: ${due}.`
    )
  }
  if (/\bin\s+one\s+week\b/i.test(text)) {
    const due = addCalendarDaysFromYmd(today, 7)
    parts.push(`Interpreted "in one week". Target date: ${due}.`)
  }
  if (/\bone\s+week\b/i.test(text) && !/\bin\s+one\s+week\b/i.test(text)) {
    const due = addCalendarDaysFromYmd(today, 7)
    parts.push(`Interpreted "one week" as 7 calendar days. Target date: ${due}.`)
  }
  if (/\ba\s+week\b/i.test(text) && !/\bin\s+a\s+week\b/i.test(text)) {
    const due = addCalendarDaysFromYmd(today, 7)
    parts.push(`Interpreted "a week" as 7 calendar days. Target date: ${due}.`)
  }

  const mWeeks = text.match(/\bin\s+(\d+)\s+weeks?\b/i)
  if (mWeeks) {
    const n = Number(mWeeks[1])
    const due = addCalendarDaysFromYmd(today, n * 7)
    parts.push(`Stated "in ${n} week(s)". Target date: ${due}.`)
  }

  let m = text.match(/\bin\s+(\d+)\s+days?\b/i)
  if (m) {
    const n = Number(m[1])
    const due = addCalendarDaysFromYmd(today, n)
    parts.push(`Stated "in ${n} day(s)". Target date: ${due}.`)
  }
  m = text.match(/\bwithin\s+(\d+)\s+days?\b/i)
  if (m) {
    const n = Number(m[1])
    const due = addCalendarDaysFromYmd(today, n)
    parts.push(`Stated "within ${n} days". Target date: ${due}.`)
  }
  if (/\bnext\s+week\b/i.test(text)) {
    const due = addCalendarDaysFromYmd(today, 7)
    parts.push(
      `Interpreted "next week" as approximately 7 calendar days. Target date: ${due}.`
    )
  }

  const iso = text.match(/\b(20\d{2}-\d{2}-\d{2})\b/)
  if (iso) {
    parts.push(`Explicit date mentioned: ${iso[1]}.`)
  }

  const uk = text.match(/\b(\d{1,2})[/\.](\d{1,2})[/\.](\d{2}|\d{4})\b/)
  if (uk) {
    const ymd = parseUkSlashDateToYmd(uk[1], uk[2], uk[3])
    if (ymd) {
      parts.push(`Stated deadline ${uk[0]} → calendar date **${ymd}**.`)
    }
  }

  if (/\brequired\s+(?:in|by|before)\b/i.test(text)) {
    const snippet = text.match(/.{0,80}\brequired\s+(?:in|by|before)\b.{0,120}/i)
    if (snippet) parts.push(`Deadline phrasing noted: ${snippet[0].trim()}`)
  }

  if (/\bneeded\s+by\b/i.test(text)) {
    const snippet = text.match(/.{0,100}\bneeded\s+by\b.{0,120}/i)
    if (snippet) parts.push(`Needed-by phrasing noted: ${snippet[0].trim()}`)
  }

  if (parts.length === 0) return null
  return enrichTimescaleWithResolvedDates(parts.join('\n\n'))
}
