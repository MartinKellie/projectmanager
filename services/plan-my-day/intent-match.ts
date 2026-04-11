import type { PlanningTaskSource, TodayIntentInput } from './types'

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length > 2)
}

const BOILERPLATE_INTENTS = new Set([
  'balanced attention across active work',
  'no specific intent stated',
])

/** True when the user supplied tokens we can match for Focus (not generic boilerplate). */
export function isMeaningfulTodayIntent(rawText: string): boolean {
  const t = rawText.trim().toLowerCase()
  if (t.length < 3) return false
  if (BOILERPLATE_INTENTS.has(t)) return false
  return tokenize(rawText).length > 0
}

export function taskMatchesTodayIntent(
  task: PlanningTaskSource,
  todayIntent: TodayIntentInput
): boolean {
  const tokens = tokenize(todayIntent.rawText)
  if (tokens.length === 0) return false

  const haystack = [
    task.title,
    task.description,
    task.projectName,
    task.workstreamName,
    ...(task.tags || []),
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase()

  return tokens.some((tok) => haystack.includes(tok))
}
