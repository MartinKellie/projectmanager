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
  /** Seeded demo rows — distinct from user “source of truth” data */
  isSampleData?: boolean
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
  isSampleData?: boolean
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
  isSampleData?: boolean
  /** Imported scope (e.g. scope.md) for task generation; optional */
  scopeMarkdown?: string | null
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

export interface DailyPlan {
  id: string // date-based (e.g., "2026-02-21")
  userId: string
  planBias: PlanBias
  anchorProjectId: string | null
  proposedActionIds: string[] // Array of action IDs
  finalActionIds: string[] // User-approved action IDs
  createdAt: Date | string
  updatedAt: Date | string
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
