import type { ProjectStructureDiagnostics } from '@/types/database'

const VAGUE_VERBS = ['define', 'plan', 'manage', 'review', 'coordinate', 'support']

function ratio(numerator: number, denominator: number): number {
  if (denominator <= 0) return 0
  return Number((numerator / denominator).toFixed(4))
}

function tokenize(input: string): string[] {
  return input.toLowerCase().split(/[^a-z0-9]+/).filter((token) => token.length > 2)
}

export function buildQualitySignals(args: {
  workstreams: Array<{ title: string; tasks: string[] }>
  selectedBullets: Record<string, string[]>
  scopeMarkdown: string
}): ProjectStructureDiagnostics['qualitySignals'] {
  const allTasks = args.workstreams.flatMap((workstream) => workstream.tasks)
  const totalTasks = allTasks.length
  const vagueVerbTasks = allTasks.filter((task) => {
    const verb = task.split(/\s+/)[0]?.toLowerCase() || ''
    return VAGUE_VERBS.includes(verb)
  }).length

  const scopeTokenSet = new Set(tokenize(args.scopeMarkdown))
  let overlapScore = 0
  let consideredTokens = 0
  for (const task of allTasks) {
    const tokens = tokenize(task)
    for (const token of tokens) {
      consideredTokens += 1
      if (scopeTokenSet.has(token)) overlapScore += 1
    }
  }

  const selectedBulletCount = Object.values(args.selectedBullets).reduce((sum, bullets) => sum + bullets.length, 0)
  return {
    fallbackTaskRatio: ratio(Math.max(0, totalTasks - selectedBulletCount), totalTasks),
    vagueVerbRatio: ratio(vagueVerbTasks, totalTasks),
    lexicalOverlapRatio: ratio(overlapScore, consideredTokens),
  }
}
