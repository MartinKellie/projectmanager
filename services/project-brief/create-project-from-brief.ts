/**
 * Create a project whose primary definition is the project brief.
 * Scope must be ingested later on the project (never used to create the project).
 */

import { createProject } from '@/services/projects'
import type { ActionResponse } from '@/types/actions'

export interface CreateProjectFromBriefPayload {
  userId: string
  businessId: string | null
  name: string
  clientName: string
  /** Full `project_brief.md` body (composed or uploaded). */
  projectBriefMarkdown: string
}

export async function createProjectFromBrief(
  payload: CreateProjectFromBriefPayload
): Promise<ActionResponse<string>> {
  const md = payload.projectBriefMarkdown.trim()
  if (!md) {
    return { success: false, error: 'Project brief cannot be empty' }
  }
  if (!payload.name.trim()) {
    return { success: false, error: 'Project name is required' }
  }

  return createProject(payload.userId, {
    businessId: payload.businessId,
    name: payload.name.trim(),
    clientName: payload.clientName.trim() || 'Personal',
    fixedFee: null,
    deadline: null,
    confidenceScore: 50,
    archived: false,
    templateProjectId: null,
    projectBriefMarkdown: md,
  })
}
