/**
 * Planner input types (aligned with plan_my_day_technical_spec.md).
 */

import type { ProjectPhase } from '@/types/database'

export type ProjectStage =
  | 'idea'
  | 'planning'
  | 'setup'
  | 'implementation'
  | 'testing'
  | 'release'
  | 'maintenance'
  | 'paused'

export interface TodayIntentInput {
  rawText: string
  normalizedFocus?: string
  createdAt: string
}

export interface PlanningTaskSource {
  id: string
  projectId: string
  projectName: string
  title: string
  description?: string
  status: 'todo' | 'in_progress' | 'done' | 'blocked' | 'paused'
  stage?: ProjectStage
  dueDate?: string | null
  lastTouchedAt?: string | null
  createdAt?: string | null
  isBlocking?: boolean
  blocksTaskIds?: string[]
  effort?: 'small' | 'medium' | 'heavy' | null
  tags?: string[]
  workstreamId?: string | null
  workstreamName?: string | null
  priorityHint?: number | null
  importanceHint?: number | null
  /** Original project phase for stage alignment checks */
  projectPhase?: ProjectPhase | null
}

export interface PlanningTaskSignals {
  matchedIntent: boolean
  overdue: boolean
  dueSoon: boolean
  blocking: boolean
  quickWin: boolean
  stageMisaligned: boolean
  actionableToday: boolean
  /** Title overlaps Customer / Success Criteria keywords from project brief */
  matchesBriefPriority: boolean
}

export interface PlanningCandidate {
  source: PlanningTaskSource
  signals: PlanningTaskSignals
  priorityBucket: number
  tieBreakScore: number
}

export const PLAN_MY_DAY_ENGINE_VERSION = 'deterministic-v1'
export const DUE_SOON_DAYS = 3
export const MAX_PLAN_TASKS = 5
export const MAX_INSERTIONS_PER_DAY = 2
