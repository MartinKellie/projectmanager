/**
 * Deterministic workstream label cleanup: dedupe, banned buckets, cap count.
 */

export const CANDIDATE_WORKSTREAM_MAX = 7

const BANNED_NORMALISED = new Set([
  'other',
  'misc',
  'miscellaneous',
  'general',
  'various',
])

function normaliseLabelKey(s: string): string {
  return s
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .replace(/[^a-z0-9\s]/gi, '')
}

function isBannedLabel(raw: string): boolean {
  const t = raw.trim()
  if (!t) return true
  const key = normaliseLabelKey(t)
  if (BANNED_NORMALISED.has(key)) return true
  const compact = key.replace(/\s/g, '')
  if (BANNED_NORMALISED.has(compact)) return true
  return false
}

/** First-seen order, case-insensitive dedupe, drop banned labels, cap length. */
export function normalizeCandidateWorkstreams(input: string[]): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const raw of input) {
    if (typeof raw !== 'string') continue
    const trimmed = raw.trim().slice(0, 200)
    if (!trimmed || isBannedLabel(trimmed)) continue
    const dedupeKey = trimmed.toLowerCase()
    if (seen.has(dedupeKey)) continue
    seen.add(dedupeKey)
    out.push(trimmed)
    if (out.length >= CANDIDATE_WORKSTREAM_MAX) break
  }
  return out
}
