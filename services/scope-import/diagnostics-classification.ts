import type { DiagnosticsClassification, ProjectStructureDiagnostics } from '@/types/database'
import { DIAGNOSTICS_THRESHOLDS } from '@/services/scope-import/diagnostics-thresholds'

export function classifyFailureLayer(args: {
  scopeHash: string | null
  previousScopeHash?: string | null
  workstreamHash: string | null
  previousWorkstreamHash?: string | null
  matchScores?: Record<string, number>
  qualitySignals?: ProjectStructureDiagnostics['qualitySignals']
}): DiagnosticsClassification {
  if (
    args.scopeHash &&
    args.previousScopeHash &&
    args.workstreamHash &&
    args.previousWorkstreamHash &&
    args.scopeHash === args.previousScopeHash &&
    args.workstreamHash !== args.previousWorkstreamHash
  ) {
    return 'stability'
  }

  if (args.matchScores) {
    const scores = Object.values(args.matchScores)
    const hasLowConfidence = scores.some(
      (score) => score <= DIAGNOSTICS_THRESHOLDS.correctness.lowScore
    )
    const averageScore = scores.length > 0 ? scores.reduce((sum, score) => sum + score, 0) / scores.length : 0
    if (hasLowConfidence || averageScore <= DIAGNOSTICS_THRESHOLDS.correctness.averageScore) return 'correctness'
  }

  if (args.qualitySignals) {
    if (args.qualitySignals.fallbackTaskRatio >= DIAGNOSTICS_THRESHOLDS.quality.fallbackTaskRatio) return 'quality'
    if (args.qualitySignals.vagueVerbRatio >= DIAGNOSTICS_THRESHOLDS.quality.vagueVerbRatio) return 'quality'
    if (args.qualitySignals.lexicalOverlapRatio <= DIAGNOSTICS_THRESHOLDS.quality.lexicalOverlapRatio) return 'quality'
  }

  return 'healthy'
}
