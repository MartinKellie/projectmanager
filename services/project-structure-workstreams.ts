/**
 * Deterministic workstream derivation from scope markdown headings.
 */

import { deriveDeterministicWorkstreams } from '@/services/scope-import/deterministic-workstreams'

export function deriveWorkstreamsFromMarkdown(scopeMarkdown: string): string[] {
  return deriveDeterministicWorkstreams(scopeMarkdown)
}
