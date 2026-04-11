/**
 * Extract structured project fields from raw scope markdown (Gemini + heuristic fallback).
 */

import type { ActionResponse } from '@/types/actions'
import { SCOPE_IMPORT_REQUIRED_KEYS, type ExtractedProjectDraft } from '@/types/scope-project-import'
import { runGeminiScopeExtractionPipeline } from '@/services/scope-import/extract-project-from-scope'

/**
 * Best-effort desired outcome when Gemini is unavailable: section under Goals/Outcomes/Objectives
 * headings, else a substantive second paragraph (not duplicate of summary).
 */
function heuristicDesiredOutcome(scopeMarkdown: string, summaryFirstPara: string): string | null {
  const lines = scopeMarkdown.split(/\r?\n/)

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim()
    const hm = line.match(/^#{2,3}\s*(.+)$/i)
    if (!hm) continue
    const heading = hm[1].toLowerCase()
    if (!/(goal|outcome|objective|success|deliverable)/.test(heading)) continue

    const buf: string[] = []
    for (let j = i + 1; j < lines.length; j++) {
      const raw = lines[j]
      if (/^\s*#{1,3}\s/.test(raw)) break
      const t = raw.trim()
      if (t) buf.push(t)
    }
    const text = buf.join('\n').trim()
    if (text.length >= 12) return text.slice(0, 4000)
  }

  const bodyStart = scopeMarkdown.indexOf('\n')
  if (bodyStart < 0) return null
  const rest = scopeMarkdown.slice(bodyStart + 1).trim()
  const paras = rest
    .split(/\n\n+/)
    .map((p) => p.replace(/^[-*]\s+/gm, '').trim())
    .filter(Boolean)

  if (paras.length < 2) return null
  const second = paras[1]
  if (second.length < 15) return null
  if (second === summaryFirstPara.trim()) return null
  return second.slice(0, 4000)
}

function heuristicMissingRequiredFields(d: ExtractedProjectDraft): string[] {
  const missing: string[] = []
  for (const k of SCOPE_IMPORT_REQUIRED_KEYS) {
    const v = d[k as keyof ExtractedProjectDraft]
    if (k === 'title' || k === 'summary' || k === 'desiredOutcome') {
      if (typeof v !== 'string' || !v.trim()) missing.push(k)
      continue
    }
    if (k === 'projectType' || k === 'currentPhase') {
      if (v == null) missing.push(k)
    }
  }
  return missing
}

function heuristicExtract(scopeMarkdown: string): ExtractedProjectDraft {
  const lines = scopeMarkdown.split(/\r?\n/)
  let title: string | null = null
  for (const line of lines) {
    const m = line.match(/^#\s+(.+)$/)
    if (m?.[1]) {
      title = m[1].trim().slice(0, 200)
      break
    }
  }
  if (!title) {
    const first = lines.map((l) => l.trim()).find((l) => l.length > 2)
    title = first ? first.slice(0, 120) : null
  }

  let summary = ''
  const bodyStart = scopeMarkdown.indexOf('\n')
  if (bodyStart >= 0) {
    const rest = scopeMarkdown.slice(bodyStart + 1).trim()
    const para = rest.split(/\n\n+/)[0] || rest
    summary = para.replace(/^[-*]\s+/gm, '').trim().slice(0, 2000)
  } else {
    // Single-line or no body: still produce a summary so import review can save (e.g. `# Title` only).
    const stripped = scopeMarkdown.replace(/^#\s+/, '').trim()
    summary = stripped.slice(0, 2000)
  }

  const desiredOutcome = heuristicDesiredOutcome(scopeMarkdown, summary)

  const base: ExtractedProjectDraft = {
    title,
    summary: summary || null,
    projectType: 'software',
    desiredOutcome,
    currentPhase: 'scoping',
    description: null,
    constraints: null,
    softwareProfile: null,
    fieldConfidence: {
      title: 0.35,
      summary: 0.35,
      projectType: 0.2,
      desiredOutcome: desiredOutcome ? 0.3 : 0,
      currentPhase: 0.25,
    },
    tensionNotes: ['Heuristic extraction — please review all fields.'],
    candidateWorkstreams: [],
    missingRequiredFields: [],
  }
  base.missingRequiredFields = heuristicMissingRequiredFields(base)
  return base
}

export interface ScopeProjectExtractResult {
  draft: ExtractedProjectDraft
  source: 'gemini' | 'heuristic'
}

export async function extractScopeProjectDraft(
  scopeMarkdown: string
): Promise<ActionResponse<ScopeProjectExtractResult>> {
  const trimmed = scopeMarkdown.trim()
  if (!trimmed) {
    return { success: false, error: 'Scope text is empty' }
  }

  const pipeline = await runGeminiScopeExtractionPipeline(trimmed)
  if (pipeline.ok) {
    return { success: true, data: { draft: pipeline.draft, source: 'gemini' } }
  }

  const draft = heuristicExtract(trimmed)
  return { success: true, data: { draft, source: 'heuristic' } }
}
