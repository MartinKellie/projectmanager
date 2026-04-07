/**
 * Gemini call + parse/validate/map for scope import extraction.
 */

import { callGemini } from '@/lib/ai/gemini'
import { resolveDeterministicWorkstreamsFromScope } from '@/services/scope-import/deterministic-workstreams'
import { buildScopeExtractionUserPrompt } from '@/services/scope-import/extract-project-from-scope-prompt'
import { mapValidatedScopeToExtractedDraft } from '@/services/scope-import/map-raw-to-draft'
import { parseScopeExtractionJson } from '@/services/scope-import/parse-scope-extraction-json'
import {
  ScopeExtractionValidationError,
  validateExtractedScope,
} from '@/services/scope-import/validate-extracted-scope'
import type { ExtractedProjectDraft } from '@/types/scope-project-import'

export type GeminiScopeExtractionPipelineResult =
  | { ok: true; draft: ExtractedProjectDraft }
  | { ok: false; error: string; validationError?: boolean }

export async function runGeminiScopeExtractionPipeline(
  scopeMarkdown: string
): Promise<GeminiScopeExtractionPipelineResult> {
  const trimmed = scopeMarkdown.trim()
  if (!trimmed) {
    return { ok: false, error: 'Scope text is empty' }
  }

  try {
    const prompt = buildScopeExtractionUserPrompt(trimmed)
    const text = await callGemini([{ role: 'user', parts: [{ text: prompt }] }], {
      temperature: 0.2,
      maxTokens: 8192,
    })

    const raw = parseScopeExtractionJson(text)
    const validated = validateExtractedScope(raw)
    const draft = mapValidatedScopeToExtractedDraft(validated)
    const resolved = resolveDeterministicWorkstreamsFromScope(trimmed)
    return {
      ok: true,
      draft: {
        ...draft,
        candidateWorkstreams: resolved.titles,
        resolvedWorkstreamTrace: resolved.trace,
      },
    }
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'Extraction failed'
    const validation = e instanceof ScopeExtractionValidationError
    return { ok: false, error: msg, validationError: validation }
  }
}
