import type { ProjectImportDiagnostics } from '@/types/database'

export function buildImportDiagnostics(args: {
  scopeHash: string | null
  workstreamHash: string
  resolverVersion: string
  workstreamSource: 'scope' | 'custom' | 'default'
  fallbackUsed: boolean
  canonicalBefore: string[]
  canonicalAfter: string[]
  resolvedWorkstreams: string[]
}): ProjectImportDiagnostics {
  return {
    hashTriplet: {
      scopeHash: args.scopeHash,
      workstreamHash: args.workstreamHash,
      taskHash: null,
    },
    resolverVersion: args.resolverVersion,
    workstreamSource: args.workstreamSource,
    fallbackUsed: args.fallbackUsed,
    resolvedWorkstreams: args.resolvedWorkstreams,
    canonicalLabelsBeforeAfter: { before: args.canonicalBefore, after: args.canonicalAfter },
    classification: 'healthy',
    createdAt: new Date().toISOString(),
  }
}
