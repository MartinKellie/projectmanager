import type { ProjectPhase } from '@/types/database'
import type { ProjectStage } from './types'

export function mapProjectPhaseToStage(phase: ProjectPhase | null | undefined): ProjectStage | undefined {
  if (!phase) return undefined
  const table: Record<ProjectPhase, ProjectStage> = {
    idea: 'idea',
    scoping: 'planning',
    setup: 'setup',
    build: 'implementation',
    test: 'testing',
    launch: 'release',
    maintain: 'maintenance',
  }
  return table[phase]
}

/** v1: intent loosely aligns with phase wording → not misaligned */
export function intentAlignsWithProjectPhase(
  intentRaw: string,
  phase: ProjectPhase | null | undefined
): boolean {
  if (!phase) return true
  const i = intentRaw.toLowerCase()
  const needles: Record<ProjectPhase, string[]> = {
    idea: ['idea', 'explore', 'discover', 'concept'],
    scoping: ['scope', 'plan', 'spec', 'design', 'requirements'],
    setup: ['setup', 'infra', 'bootstrap'],
    build: ['build', 'implement', 'code', 'feature', 'develop'],
    test: ['test', 'qa', 'quality', 'fix bug'],
    launch: ['launch', 'ship', 'release', 'deploy'],
    maintain: ['maintain', 'support', 'ops', 'cleanup'],
  }
  return (needles[phase] || []).some((n) => i.includes(n))
}
