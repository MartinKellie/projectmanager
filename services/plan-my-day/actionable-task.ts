/**
 * Heuristics: real tasks vs scope fragments / metadata (no LLM).
 */

const LEADING_VERB =
  /^(define|implement|write|fix|add|remove|update|validate|verify|run|execute|test|testing|review|ship|deploy|clean|refactor|build|create|design|document|merge|extract|migrate|wire|draft|complete|finish|outline|prepare|install|configure|debug|resolve|extend|reduce|integrate|publish|audit|check|record|manual|acceptance|smoke|e2e|unit|integration|handle|support|investigate|analyse|analyze|clarify|decide|plan|scope|prototype|polish|tighten|align|sync|backfill|harden)\b/i

const MID_VERBS = new Set(
  [
    'define',
    'implement',
    'write',
    'fix',
    'add',
    'remove',
    'update',
    'validate',
    'verify',
    'run',
    'test',
    'review',
    'ship',
    'deploy',
    'clean',
    'refactor',
    'build',
    'create',
    'design',
    'merge',
    'migrate',
    'complete',
    'finish',
    'install',
    'debug',
    'resolve',
    'integrate',
    'check',
    'investigate',
    'document',
    'draft',
    'prepare',
  ]
)

function normaliseWord(w: string): string {
  return w.toLowerCase().replace(/[^a-z]/g, '')
}

export function hasActionVerb(text: string): boolean {
  const t = text.trim()
  if (LEADING_VERB.test(t)) return true
  for (const w of t.split(/\s+/)) {
    const nw = normaliseWord(w)
    if (nw.length > 2 && MID_VERBS.has(nw)) return true
  }
  return false
}

/** Path-like, key=value metadata, markdown heading, obvious non-tasks */
export function looksLikeStructuralOrMetadata(text: string): boolean {
  const t = text.trim()
  if (t.length < 6) return true
  if (/^#+\s/.test(t)) return true
  if (/^[-*]\s*#+/.test(t)) return true
  if (/\s=\s/.test(t) && /^[A-Za-z0-9_.\s]+=\s*.+$/.test(t)) return true
  if (t.includes('/') && !/\s/.test(t) && t.split('/').length >= 3) return true
  if (/^(section|chapter|part)\s+\d+/i.test(t)) return true
  return false
}

export interface ActionableOptions {
  /** Require imperative verb at start (stricter pool). */
  strictVerb?: boolean
}

export function isActionableTask(text: string, options?: ActionableOptions): boolean {
  const t = text.trim()
  if (!t) return false
  if (looksLikeStructuralOrMetadata(t)) return false
  const strict = options?.strictVerb === true
  if (strict) return LEADING_VERB.test(t)
  return hasActionVerb(t)
}

/**
 * Verb + outcome: strengthen weak scope-style bullets into an imperative line.
 * Returns null if the line should be discarded.
 */
export function normalizeVerbOutcomeTitle(
  raw: string,
  projectName: string,
  options?: ActionableOptions
): string | null {
  const cleaned = raw.trim().replace(/^[-*•]\s*/, '').trim()
  if (!cleaned) return null
  if (looksLikeStructuralOrMetadata(cleaned)) return null

  if (options?.strictVerb) {
    return LEADING_VERB.test(cleaned) ? cleaned : null
  }

  if (LEADING_VERB.test(cleaned)) return cleaned
  if (hasActionVerb(cleaned)) return cleaned

  const pn = projectName.trim() || 'this project'
  return `Complete and verify ${cleaned} for ${pn}`
}

export function isValidAnchorTitle(text: string, options?: ActionableOptions): boolean {
  const t = text.trim()
  if (!isActionableTask(t, options)) return false
  if (looksLikeStructuralOrMetadata(t)) return false
  return LEADING_VERB.test(t) || (hasActionVerb(t) && t.length >= 12)
}
