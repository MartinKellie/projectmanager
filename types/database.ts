/**
 * Firestore data model types
 * Based on AI_Focus_Hub_Technical_Spec.md
 */

import type { ScopeTaskGroupKey } from '@/lib/scope-task-grouping'

/** Base for stored documents (all have id). */
export interface DocumentData {
  id: string
}

export interface User {
  id: string
  settings: UserSettings
  createdAt: Date | string
}

export interface UserSettings {
  financialThresholdBaseline?: number // Effective hourly rate threshold
  deadlineWarningWindow?: number // Days before deadline to warn
  aiVerbosityLevel?: 'minimal' | 'normal' | 'verbose'
  focusModeIntensity?: 'light' | 'medium' | 'strong'
  googleDriveFolderId?: string
}

export interface Business {
  id: string
  userId: string
  name: string
  website?: string | null
  industry?: string | null
  notes?: string | null
  createdAt: Date | string
  archived: boolean
}

export interface Contact {
  id: string
  userId: string
  businessId: string
  firstName: string
  lastName: string
  email?: string | null
  phone?: string | null
  role?: string | null
  notes?: string | null
  createdAt: Date | string
  archived: boolean
}

export type ProjectType = 'software' | 'writing' | 'research' | 'business' | 'personal' | 'other'

export type ProjectPhase =
  | 'idea'
  | 'scoping'
  | 'setup'
  | 'build'
  | 'test'
  | 'launch'
  | 'maintain'

export type ProjectDeadlineType = 'none' | 'soft' | 'hard'

export type ProjectPriorityLevel = 'low' | 'normal' | 'high' | 'critical'

export type PlanningProfile = 'software' | 'writing' | 'generic'

export type ActionGenerationMode = 'conservative' | 'standard' | 'aggressive'

export type ScopeSourceDocumentType = 'scope' | 'brief' | 'notes' | 'outline' | 'unknown'

export type FieldOrigin = 'extracted' | 'user_entered' | 'user_edited' | 'defaulted'

export interface ProjectSoftwareProfile {
  productType?: 'web_app' | 'browser_extension' | 'mobile_app' | 'api' | 'library' | 'tool' | 'other'
  techStack?: string[]
  architectureNotes?: string | null
  deliveryPhases?: string[]
  keyFeatureAreas?: string[]
}

export interface ProjectWorkstream {
  id: string
  title: string
  orderIndex: number
}

export interface ProjectMilestone {
  id: string
  title: string
  orderIndex: number
}

export interface ProjectInitialStructureSnapshot {
  generatedAt: Date | string
  workstreams: ProjectWorkstream[]
  milestones: ProjectMilestone[]
  openQuestions: string[]
  starterActionIds: string[]
  structureConfidence?: number
}

export type DiagnosticsClassification = 'stability' | 'correctness' | 'quality' | 'healthy'

export interface DiagnosticsHashTriplet {
  scopeHash: string | null
  workstreamHash: string | null
  taskHash: string | null
}

export interface ProjectImportDiagnostics {
  hashTriplet: DiagnosticsHashTriplet
  resolverVersion: string
  workstreamSource: 'scope' | 'custom' | 'default'
  fallbackUsed: boolean
  resolvedWorkstreams: string[]
  canonicalLabelsBeforeAfter: {
    before: string[]
    after: string[]
  }
  classification: DiagnosticsClassification
  createdAt: Date | string
}

export interface ProjectStructureDiagnostics {
  hashTriplet: DiagnosticsHashTriplet
  plannerMode: 'deterministic' | 'ai'
  sectionMatchMap: Record<string, string | null>
  matchScores: Record<string, number>
  selectedBullets: Record<string, string[]>
  fallbackUsedPerWorkstream: Record<string, boolean>
  qualitySignals: {
    fallbackTaskRatio: number
    vagueVerbRatio: number
    lexicalOverlapRatio: number
  }
  classification: DiagnosticsClassification
  createdAt: Date | string
}

export interface Project {
  id: string
  userId: string
  businessId: string | null // null for personal projects
  name: string
  clientName: string // Keep for backward compatibility, derived from business if businessId exists
  fixedFee: number | null
  deadline: Date | string | null
  confidenceScore: number // 0-100
  lastTouchedAt: Date | string
  createdAt: Date | string
  archived: boolean
  templateProjectId: string | null // If created from a template, reference the original project
  /** Imported scope (e.g. scope.md) for task generation; optional */
  scopeMarkdown?: string | null
  /** Scope import: original filename */
  scopeSourceFileName?: string | null
  scopeSourceDocumentType?: ScopeSourceDocumentType | null
  /** Review-first import fields */
  summary?: string | null
  projectType?: ProjectType | null
  desiredOutcome?: string | null
  currentPhase?: ProjectPhase | null
  description?: string | null
  constraints?: string | null
  deadlineType?: ProjectDeadlineType | null
  targetDate?: Date | string | null
  priorityLevel?: ProjectPriorityLevel | null
  definitionOfProgress?: string | null
  softwareProfile?: ProjectSoftwareProfile | null
  fieldConfidence?: Record<string, number> | null
  fieldOrigin?: Record<string, FieldOrigin> | null
  planningProfile?: PlanningProfile | null
  actionGenerationMode?: ActionGenerationMode | null
  structureConfidence?: number | null
  /** Immutable copy of first post-save structure generation */
  initialStructureSnapshot?: ProjectInitialStructureSnapshot | null
  workstreams?: ProjectWorkstream[] | null
  milestones?: ProjectMilestone[] | null
  openQuestions?: string[] | null
  /** Normalised scope-import workstream labels; used to anchor post-save starter structure. */
  importCandidateWorkstreams?: string[] | null
  /** Which source produced importCandidateWorkstreams. */
  importWorkstreamSource?: 'scope' | 'custom' | 'default' | null
  /** Deterministic resolver trace for import-time anchors. */
  importWorkstreamTrace?: Record<string, unknown> | null
  /** Hash of normalised scope text used for resolver trace. */
  scopeMarkdownHash?: string | null
  /** Resolver version used to produce importCandidateWorkstreams. */
  deterministicResolverVersion?: string | null
  /** True only when user explicitly customised workstream chips before save. */
  didUserCustomizeWorkstreams?: boolean | null
  /** Scope import diagnostics envelope for stability/correctness/quality. */
  importDiagnostics?: ProjectImportDiagnostics | null
  /** Structure generation diagnostics envelope for stability/correctness/quality. */
  structureDiagnostics?: ProjectStructureDiagnostics | null
  /**
   * Project definition brief (`project_brief.md` content). Logical path:
   * `/projects/<project-name>/project_brief.md`; stored as markdown on the project document.
   */
  projectBriefMarkdown?: string | null
}

export interface TimeLog {
  id: string
  userId: string
  projectId: string
  startTime: Date | string
  endTime: Date | string | null
  durationMinutes: number
  createdAt: Date | string
}

export interface Action {
  id: string
  userId: string
  projectId: string | null // null for ad-hoc actions
  text: string
  status: 'active' | 'completed'
  createdAt: Date | string
  completedAt: Date | string | null
  surfacedToday: boolean
  orderIndex: number
  /** Bucket for scope-generated backlog; optional for legacy rows */
  scopeGroup?: ScopeTaskGroupKey | null
  /** Scope sync lifecycle for project backlog items. */
  scopeLifecycle?: 'active' | 'detached'
  /** Stable, normalised key used for scope/backlog merge matching. */
  scopeMatchKey?: string | null
  detachedAt?: Date | string | null
  /** Carryover tracking for ignored surfaced-today actions. */
  carryoverCount?: number
  lastCarryoverDate?: string | null
  suppressedAt?: Date | string | null
}

export type PlanBias = 'risk-first' | 'balanced' | 'momentum-first'

export interface DailyIntent {
  id: string // date-based (e.g., "2026-02-21")
  userId: string
  intentText: string
  skipped: boolean
  planBias?: PlanBias
  protectDeepWork?: boolean
  createdAt: Date | string
}

/** Single reason label for Plan My Day (deterministic planner). */
export type PlanReasonLabel =
  | 'Blocker'
  | 'Due'
  | 'Overdue'
  | 'Focus'
  | 'Quick win'

export interface PlanTaskRationaleSnapshot {
  matchedIntent?: boolean
  overdue?: boolean
  dueSoon?: boolean
  blocking?: boolean
  quickWin?: boolean
  stageMisaligned?: boolean
}

export interface DeterministicPlanTaskSnapshot {
  actionId: string
  planReasonLabel: PlanReasonLabel
  position: number
  isAnchor: boolean
  rationale: PlanTaskRationaleSnapshot
  /** Display context (optional for legacy snapshots). */
  projectName?: string
  workstreamName?: string | null
}

export interface PlanInterventionSummary {
  hasIntervention: boolean
  reason?: 'blocker' | 'overdue' | 'due_soon' | 'stage_misalignment'
  message?: string
}

/** Persisted snapshot for deterministic Plan My Day (stable during the day). */
export interface DeterministicDailyPlanSnapshot {
  version: string
  generatedAt: string
  todayIntentSnapshot: string
  totalCandidatesEvaluated: number
  insertionsToday: number
  userReordered: boolean
  tasks: DeterministicPlanTaskSnapshot[]
  intervention?: PlanInterventionSummary
}

export interface DailyPlan {
  id: string // date-based (e.g., "2026-02-21")
  userId: string
  planBias: PlanBias
  anchorProjectId: string | null
  proposedActionIds: string[] // Array of action IDs
  finalActionIds: string[] // User-approved action IDs
  createdAt: Date | string
  updatedAt: Date | string
  /** When set, Plan My Day used the deterministic engine; tasks mirror finalActionIds order. */
  deterministicPlan?: DeterministicDailyPlanSnapshot | null
}

export interface DailyPlanRecord {
  id: string // date-based (e.g., "2026-02-21")
  userId: string
  version: number
  status: 'draft' | 'skipped' | 'approved'
  intent: string | null
  plannerContext: DailyPlanPlannerContext | null
  history: DailyPlanRecordHistoryEvent[]
  approvedAt?: Date | string
  focusActionIds: string[] // Ordered, typically max 5
  queuedActionIds: string[] // Ordered tail after focus
  addedTodayActionIds?: string[] // Optional user-added list for the day
  initialPlanSnapshot?: DailyPlanInitialSnapshot
  createdAt: Date | string
  updatedAt: Date | string
}

export interface DailyPlanInitialSnapshot {
  intent: string | null
  plannerContext: DailyPlanPlannerContext | null
  focusActionIds: string[]
  queuedActionIds: string[]
  approvedAt: Date | string
}

export interface DailyPlanRecordHistoryEvent {
  at: Date | string
  type: 'draft_created' | 'draft_updated' | 'skipped' | 'approved'
  note?: string
}

export interface DailyPlanPlannerContext {
  summary: string
  inputSignals: string[]
  planningFactors: string[]
  selectionBasis: string[]
  generationMeta: {
    source: 'manual' | 'auto' | 'amended'
    generatedAt: Date | string
  }
}

export type AIEventType = 'insight' | 'suggestion' | 'summary' | 'praise'

export interface AIEvent {
  id: string
  userId: string
  type: AIEventType
  relatedProjectId: string | null
  content: string
  acknowledged: boolean
  createdAt: Date | string
  // For threaded conversations
  parentEventId?: string | null
  replies?: AIEvent[]
}

export interface ProjectConfidenceHistory {
  id: string
  projectId: string
  previousScore: number
  newScore: number
  changedAt: Date | string
}

/**
 * Derived/computed types
 */
export type FinancialPainLevel = 'healthy' | 'watch' | 'risk'

export interface ProjectHealth {
  project: Project
  deadlineRisk: number // 0-100, higher = more risk
  financialPain: FinancialPainLevel | null
  staleness: number // Days since lastTouchedAt
  timeLoggedThisWeek: number // minutes
  aiNudge?: AIEvent | null
}

export interface TimerState {
  state: 'idle' | 'running' | 'stopped'
  projectId: string | null
  startTime: Date | null
  elapsedMinutes: number
}
