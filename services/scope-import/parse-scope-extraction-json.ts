/**
 * Extract JSON from Gemini output (fenced blocks or first `{...}` span).
 */

export function extractJsonObjectFromModelText(text: string): string {
  const jsonBlock = text.match(/```(?:json)?\s*\n([\s\S]*?)\n```/)
  if (jsonBlock?.[1]) return jsonBlock[1].trim()
  const brace = text.match(/\{[\s\S]*\}/)
  return brace ? brace[0] : text.trim()
}

export function parseScopeExtractionJson(text: string): unknown {
  const jsonStr = extractJsonObjectFromModelText(text)
  return JSON.parse(jsonStr) as unknown
}
