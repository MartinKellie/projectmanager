/**
 * Normalises timescale brief text: concrete calendar dates for relative phrases
 * and UK slash dates (DD/MM/YY), for display and downstream ISO extraction.
 */

import { formatLocalDateString, getTodayDateString } from '@/lib/utils/date'

export function addCalendarDaysFromYmd(ymd: string, days: number): string {
  const [y, m, d] = ymd.split('-').map(Number)
  const dt = new Date(y || 1970, (m || 1) - 1, d || 1)
  dt.setDate(dt.getDate() + days)
  return formatLocalDateString(dt)
}

function twoDigitYearToFull(yy: number, refYear: number): number {
  const century = Math.floor(refYear / 100) * 100
  let y = century + yy
  if (y < refYear - 80) y += 100
  if (y > refYear + 20) y -= 100
  return y
}

/** Parse DD/MM/YYYY or DD/MM/YY (UK) → YYYY-MM-DD, or null if invalid. */
export function parseUkSlashDateToYmd(
  dayStr: string,
  monthStr: string,
  yearStr: string
): string | null {
  const day = Number(dayStr)
  const month = Number(monthStr)
  let year = Number(yearStr)
  const refYear = new Date().getFullYear()
  if (yearStr.length === 2) year = twoDigitYearToFull(year, refYear)
  if (month < 1 || month > 12 || day < 1 || day > 31) return null
  const dt = new Date(year, month - 1, day)
  if (
    dt.getFullYear() !== year ||
    dt.getMonth() !== month - 1 ||
    dt.getDate() !== day
  )
    return null
  return formatLocalDateString(dt)
}

const UK_SLASH =
  /\b(\d{1,2})[/\.](\d{1,2})[/\.](\d{2}|\d{4})\b/g

/** Annotate each UK-style date with (YYYY-MM-DD) when that ISO is not already next to it. */
function annotateUkSlashDatesWithIso(body: string): string {
  return body.replace(UK_SLASH, (full, d, mo, y, offset) => {
    const ymd = parseUkSlashDateToYmd(d, mo, y)
    if (!ymd) return full
    const near = body.slice(
      offset,
      Math.min(body.length, offset + full.length + 28)
    )
    if (near.includes(ymd)) return full
    return `${full} (${ymd})`
  })
}

type RelativeRule = { re: RegExp; days: number }

/** Fixed calendar-day offsets from common phrases (reference = "today" when enriching). */
const RELATIVE_FIXED: RelativeRule[] = [
  { re: /\bin\s+a\s+week\b/i, days: 7 },
  { re: /\bin\s+one\s+week\b/i, days: 7 },
  { re: /\bone\s+week\s+from\s+(?:today|now)\b/i, days: 7 },
  { re: /\ba\s+week\s+from\s+(?:today|now)\b/i, days: 7 },
  { re: /\bnext\s+week\b/i, days: 7 },
  { re: /\b(?:two|2)\s+weeks?\b/i, days: 14 },
  { re: /\b(?:three|3)\s+weeks?\b/i, days: 21 },
  { re: /\bone\s+week\b/i, days: 7 },
  { re: /\ba\s+week\b/i, days: 7 },
  { re: /\b1\s+week\b/i, days: 7 },
]

function collectRelativeOffsets(text: string): number[] {
  const out: number[] = []
  const t = text

  const mWeeks = t.match(/\bin\s+(\d+)\s+weeks?\b/i)
  if (mWeeks) out.push(Number(mWeeks[1]) * 7)

  const mDays = t.match(/\bin\s+(\d+)\s+days?\b/i)
  if (mDays) out.push(Number(mDays[1]))

  const mWithin = t.match(/\bwithin\s+(\d+)\s+days?\b/i)
  if (mWithin) out.push(Number(mWithin[1]))

  for (const { re, days } of RELATIVE_FIXED) {
    if (new RegExp(re.source, re.flags).test(t)) out.push(days)
  }

  return [...new Set(out)].sort((a, b) => a - b)
}

function appendResolvedRelativeDates(body: string, referenceYmd: string): string {
  if (/\*\*Resolved calendar date\(s\):\*\*/i.test(body)) return body

  const offsets = collectRelativeOffsets(body)
  if (offsets.length === 0) return body

  const lines: string[] = []
  const seenYmd = new Set<string>()
  for (const off of offsets) {
    const ymd = addCalendarDaysFromYmd(referenceYmd, off)
    if (body.includes(ymd) || seenYmd.has(ymd)) continue
    seenYmd.add(ymd)
    lines.push(`${ymd} (+${off} day${off === 1 ? '' : 's'} from ${referenceYmd})`)
  }
  if (lines.length === 0) return body

  return `${body.trimEnd()}\n\n**Resolved calendar date(s):** ${lines.join('; ')}.`
}

/**
 * Post-process any timescale section body: UK dates get ISO annotations; relative
 * phrases get concrete YYYY-MM-DD lines when those ISO strings were not already present.
 */
export function enrichTimescaleWithResolvedDates(
  body: string,
  referenceYmd: string = getTodayDateString()
): string {
  const trimmed = body.trim()
  if (!trimmed) return trimmed

  const out = annotateUkSlashDatesWithIso(trimmed)
  return appendResolvedRelativeDates(out, referenceYmd)
}

const ISO_DATE = /\b(20\d{2}-\d{2}-\d{2})\b/

/**
 * First calendar date in brief text: prefers ISO YYYY-MM-DD, else first UK DD/MM/YY.
 */
export function extractFirstCalendarDateYmd(text: string): string | null {
  const iso = text.match(ISO_DATE)
  if (iso) return iso[1]

  const re = new RegExp(UK_SLASH.source, 'g')
  let m: RegExpExecArray | null
  while ((m = re.exec(text)) !== null) {
    const ymd = parseUkSlashDateToYmd(m[1], m[2], m[3])
    if (ymd) return ymd
  }
  return null
}
