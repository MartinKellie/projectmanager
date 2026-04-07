/**
 * JSON-only scope extraction prompt: no tasks, backlog, sequencing, or planning.
 */

export function buildScopeExtractionUserPrompt(scopeMarkdown: string): string {
  const trimmed = scopeMarkdown.trim().slice(0, 100000)
  return `Extract structured project metadata from the scope document below.

Output ONLY a single JSON object. No markdown fences, no commentary, no keys that are not listed.

Forbidden in this JSON: tasks, backlog items, user stories, plans, milestones as work items, priorities, or sequencing.

Required JSON shape (types):
{
  "title": string | null,
  "summary": string | null,
  "projectType": "software" | "writing" | "research" | "business" | "personal" | "other" | null,
  "desiredOutcome": string | null,
  "currentPhase": "idea" | "scoping" | "setup" | "build" | "test" | "launch" | "maintain" | null,
  "description": string | null,
  "constraints": string[],
  "techStack": string[],
  "deliveryPhases": string[],
  "keyFeatureAreas": string[],
  "productType": "web_app" | "browser_extension" | "mobile_app" | "api" | "library" | "tool" | "other" | null,
  "architectureNotes": string | null,
  "candidateWorkstreams": string[],
  "missingRequiredFields": string[],
  "fieldConfidence": { "<fieldName>": number },
  "tensionNotes": string[]
}

Rules:
- fieldConfidence: 0–1 per key you populated.
- summary: 2–6 sentences.
- constraints, techStack, deliveryPhases: short lines; use [] if none.
- candidateWorkstreams: 4–7 short area names for how work might be grouped (not tasks). Avoid vague buckets like "Other", "Misc", "General", "Various".
- missingRequiredFields: names of required fields you could not infer (e.g. "desiredOutcome"); use [] if none missing.

Scope document:
---
${trimmed}
---`
}
