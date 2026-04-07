/**
 * Deterministic workstream derivation and canonicalisation.
 */

import { normalizeCandidateWorkstreams } from '@/services/scope-import/normalize-candidate-workstreams'

export const DETERMINISTIC_RESOLVER_VERSION = 'v3'
const DEFAULT_CANONICAL_WORKSTREAMS = ['Planning', 'Delivery', 'Validation', 'Launch']
const MAX_WORKSTREAMS = 5
const TARGET_WORKSTREAMS = 4
const MIN_WORKSTREAMS = 3

const WORKSTREAM_CANONICAL_MAP: Array<[RegExp, string]> = [
  [/(discover|research|analysis|assessment)/i, 'Discovery'],
  [/(plan|planning|setup|mobilis|mobili[sz]e|kickoff|kick-off)/i, 'Planning'],
  [/(build|implementation|deliver|development|execution)/i, 'Delivery'],
  [/(test|qa|validation|verify)/i, 'Validation'],
  [/(rollout|launch|go.?live|deployment|release)/i, 'Launch'],
  [/(adoption|enablement|training|handover|hand.?off)/i, 'Enablement'],
  [/(report|governance|tracking|comms|communication)/i, 'Governance'],
]

interface MarkdownSection {
  level: 2 | 3
  title: string
  sourceIndex: number
}

function toTitleCase(text: string): string {
  return text
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
    .join(' ')
}

function hashStringFNV1a(input: string): string {
  let hash = 0x811c9dc5
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193)
  }
  return (hash >>> 0).toString(16).padStart(8, '0')
}

function normalizeScopeForHash(scopeMarkdown: string): string {
  return scopeMarkdown.replace(/\r\n/g, '\n').trim()
}

function parseMarkdownSections(scopeMarkdown: string): MarkdownSection[] {
  const sections: MarkdownSection[] = []
  const lines = scopeMarkdown.split(/\r?\n/)
  for (const [idx, line] of lines.entries()) {
    const h2 = line.match(/^##\s+(.+)$/)
    if (h2?.[1]) {
      sections.push({ level: 2, title: h2[1].trim(), sourceIndex: idx })
      continue
    }
    const h3 = line.match(/^###\s+(.+)$/)
    if (h3?.[1]) sections.push({ level: 3, title: h3[1].trim(), sourceIndex: idx })
  }
  return sections
}

export function canonicalizeWorkstreamTitle(input: string): string {
  const trimmed = input.trim().replace(/\s+/g, ' ').slice(0, 120)
  if (!trimmed) return ''
  for (const [pattern, canonical] of WORKSTREAM_CANONICAL_MAP) {
    if (pattern.test(trimmed)) return canonical
  }
  return toTitleCase(trimmed)
}

export function canonicalizeWorkstreamList(input: string[]): string[] {
  const mapped = input
    .map(canonicalizeWorkstreamTitle)
    .filter(Boolean)
    .slice(0, 24)
  return normalizeCandidateWorkstreams(mapped)
}

function normalizeWorkstreamCount(titles: string[]): { titles: string[]; fallbackUsed: boolean } {
  const canonical = canonicalizeWorkstreamList(titles).slice(0, MAX_WORKSTREAMS)
  if (canonical.length >= TARGET_WORKSTREAMS) return { titles: canonical, fallbackUsed: false }

  const padded = [...canonical]
  for (const fallback of DEFAULT_CANONICAL_WORKSTREAMS) {
    if (padded.length >= TARGET_WORKSTREAMS) break
    if (!padded.includes(fallback)) padded.push(fallback)
  }
  if (padded.length < MIN_WORKSTREAMS) {
    for (const fallback of DEFAULT_CANONICAL_WORKSTREAMS) {
      if (padded.length >= MIN_WORKSTREAMS) break
      if (!padded.includes(fallback)) padded.push(fallback)
    }
  }
  return { titles: padded.slice(0, MAX_WORKSTREAMS), fallbackUsed: true }
}

export function deriveDeterministicWorkstreams(scopeMarkdown: string): string[] {
  return resolveDeterministicWorkstreamsFromScope(scopeMarkdown).titles
}

export interface WorkstreamResolutionTrace {
  sourceHash: string
  headings: Array<{ level: 2 | 3; raw: string; normalized: string; sourceIndex: number }>
  canonicalCandidates: string[]
  deduped: string[]
  normalizedCount: string[]
  finalTitles: string[]
  fallbackUsed: boolean
  resolverVersion: string
}

export interface ResolvedWorkstreamSet {
  titles: string[]
  trace: WorkstreamResolutionTrace
}

export function resolveDeterministicWorkstreamsFromScope(scopeMarkdown: string): ResolvedWorkstreamSet {
  const normalizedScope = normalizeScopeForHash(scopeMarkdown)
  const sourceHash = hashStringFNV1a(normalizedScope)
  const sections = parseMarkdownSections(normalizedScope)
    .slice()
    .sort((a, b) => {
      if (a.level !== b.level) return a.level - b.level
      if (a.sourceIndex !== b.sourceIndex) return a.sourceIndex - b.sourceIndex
      return a.title.localeCompare(b.title, 'en', { sensitivity: 'base' })
    })

  const canonicalCandidates = sections.map((s) => canonicalizeWorkstreamTitle(s.title))
  const deduped = canonicalizeWorkstreamList(canonicalCandidates)
  const counted = normalizeWorkstreamCount(canonicalCandidates)

  const trace: WorkstreamResolutionTrace = {
    sourceHash,
    headings: sections.map((s) => ({
      level: s.level,
      raw: s.title,
      normalized: canonicalizeWorkstreamTitle(s.title),
      sourceIndex: s.sourceIndex,
    })),
    canonicalCandidates,
    deduped,
    normalizedCount: counted.titles,
    finalTitles: counted.titles,
    fallbackUsed: counted.fallbackUsed,
    resolverVersion: DETERMINISTIC_RESOLVER_VERSION,
  }

  return {
    titles: counted.titles,
    trace,
  }
}
