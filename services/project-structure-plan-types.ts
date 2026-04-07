/**
 * Shared types and limits for starter structure planning.
 */

export interface GeneratedStructurePlan {
  workstreams: { title: string; tasks: string[] }[]
  milestones: string[]
  openQuestions: string[]
  structureConfidence: number
}

export const STRUCTURE_MAX_WORKSTREAMS = 7
export const STRUCTURE_MIN_WORKSTREAMS = 3
export const STRUCTURE_MAX_TOTAL_TASKS = 15
