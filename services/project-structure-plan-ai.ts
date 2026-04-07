/**
 * Gemini-based starter structure (tasks + milestones); separate from scope-import extraction.
 */

import { callGemini } from '@/lib/ai/gemini'
import type { GeneratedStructurePlan } from '@/services/project-structure-plan-types'

const MAX_OPEN_QUESTIONS = 8
const MAX_MILESTONES = 8

function extractJsonObject(text: string): string {
  const jsonBlock = text.match(/```(?:json)?\n([\s\S]*?)\n```/)
  if (jsonBlock?.[1]) return jsonBlock[1].trim()
  const brace = text.match(/\{[\s\S]*\}/)
  return brace ? brace[0] : text
}

export async function generatePlanWithAi(
  scopeMarkdown: string,
  projectName: string,
  summary: string | null | undefined
): Promise<GeneratedStructurePlan | null> {
  const trimmed = scopeMarkdown.trim()
  if (!trimmed) return null

  const prompt = `You plan a conservative starter structure for a project. Output ONLY valid JSON, no fences.

Constraints:
- 3 to 7 workstreams (short titles).
- Each workstream: 1 to 3 concrete tasks (imperative, short).
- Total tasks across all workstreams: at most 15.
- 2 to ${MAX_MILESTONES} milestone titles (outcomes, not tasks).
- 2 to ${MAX_OPEN_QUESTIONS} open questions for the team.

JSON shape:
{
  "workstreams": [ { "title": string, "tasks": string[] } ],
  "milestones": string[],
  "openQuestions": string[],
  "structureConfidence": number
}

structureConfidence is 0-1 how well the scope supports this plan.

Project name: ${projectName}
Summary: ${summary || '(none)'}

Scope:
---
${trimmed.slice(0, 80000)}
---`

  try {
    const text = await callGemini([{ role: 'user', parts: [{ text: prompt }] }], {
      temperature: 0.25,
      maxTokens: 4096,
    })
    const parsed = JSON.parse(extractJsonObject(text)) as Record<string, unknown>
    const rawWs = Array.isArray(parsed.workstreams) ? parsed.workstreams : []
    const workstreams = rawWs
      .map((w) => {
        const o = w as Record<string, unknown>
        const title = typeof o.title === 'string' ? o.title : ''
        const tasks = Array.isArray(o.tasks)
          ? o.tasks.filter((t) => typeof t === 'string').map((t) => (t as string).slice(0, 500))
          : []
        return { title: title.slice(0, 200), tasks }
      })
      .filter((w) => w.title.length > 0)

    const milestones = Array.isArray(parsed.milestones)
      ? parsed.milestones.filter((m) => typeof m === 'string').map((m) => (m as string).slice(0, 300))
      : []
    const openQuestions = Array.isArray(parsed.openQuestions)
      ? parsed.openQuestions.filter((q) => typeof q === 'string').map((q) => (q as string).slice(0, 500))
      : []
    const sc = typeof parsed.structureConfidence === 'number' ? parsed.structureConfidence : 0.5

    return {
      workstreams,
      milestones,
      openQuestions,
      structureConfidence: Number.isFinite(sc) ? sc : 0.5,
    }
  } catch {
    return null
  }
}
