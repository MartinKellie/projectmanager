/**
 * Conservative post-save structure generation from approved scope (no Plan My Day).
 */

import { classifyScopeTask } from '@/lib/scope-task-grouping'
import { dateToTimestamp } from '@/lib/storage/firestore'
import type { ActionResponse } from '@/types/actions'
import type {
  ProjectInitialStructureSnapshot,
  ProjectMilestone,
  ProjectWorkstream,
} from '@/types/database'
import {
  STRUCTURE_MAX_TOTAL_TASKS,
  buildStructurePlan,
} from '@/services/project-structure-plan'
import { createProjectBacklogAction, getProjectBacklogActions } from '@/services/actions'
import { getProject, updateProject } from '@/services/projects'

function newId(prefix: string): string {
  if (typeof globalThis.crypto?.randomUUID === 'function') {
    return `${prefix}-${globalThis.crypto.randomUUID()}`
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
}

export async function generateProjectStructureFromApprovedScope(
  userId: string,
  projectId: string
): Promise<ActionResponse<void>> {
  const projectResult = await getProject(projectId)
  if (!projectResult.success) {
    return { success: false, error: projectResult.error || 'Project not found' }
  }
  if (!projectResult.data) {
    return { success: false, error: 'Project not found' }
  }

  const project = projectResult.data
  if (project.userId !== userId) {
    return { success: false, error: 'Forbidden' }
  }

  if (project.initialStructureSnapshot) {
    return { success: true, data: undefined }
  }

  const scopeMarkdown = project.scopeMarkdown?.trim() || ''
  if (!scopeMarkdown) {
    return { success: false, error: 'No scope text on project' }
  }
  if (project.scopeMarkdownHash && (!project.importCandidateWorkstreams || project.importCandidateWorkstreams.length === 0)) {
    return {
      success: false,
      error: 'Invariant violation: imported project missing persisted workstream anchors',
    }
  }

  const plan = await buildStructurePlan(scopeMarkdown, project.name, project.summary, {
    importCandidateWorkstreams: project.importCandidateWorkstreams,
    scopeMarkdownHash: project.scopeMarkdownHash || null,
  })
  const totalPlannedTasks = plan.workstreams.reduce((sum, ws) => sum + ws.tasks.length, 0)
  if (totalPlannedTasks > STRUCTURE_MAX_TOTAL_TASKS) {
    return {
      success: false,
      error: 'Deterministic structure plan exceeded max task budget',
    }
  }

  const workstreamDocs: ProjectWorkstream[] = plan.workstreams.map((w, i) => ({
    id: newId('ws'),
    title: w.title,
    orderIndex: i,
  }))

  const milestoneDocs: ProjectMilestone[] = plan.milestones.map((t, i) => ({
    id: newId('ms'),
    title: t,
    orderIndex: i,
  }))

  const backlogResult = await getProjectBacklogActions(userId, projectId)
  if (!backlogResult.success) {
    return { success: false, error: backlogResult.error || 'Failed to read backlog' }
  }
  let orderBase = 0
  for (const a of backlogResult.data) {
    if (a.orderIndex >= orderBase) orderBase = a.orderIndex + 1
  }

  const starterActionIds: string[] = []
  for (const ws of plan.workstreams) {
    for (const taskText of ws.tasks) {
      if (!taskText.trim()) continue
      const scopeGroup = classifyScopeTask(taskText)
      const created = await createProjectBacklogAction(
        userId,
        projectId,
        taskText,
        orderBase,
        scopeGroup
      )
      if (!created.success) {
        return { success: false, error: created.error || 'Failed to create starter task' }
      }
      starterActionIds.push(created.data)
      orderBase += 1
    }
  }

  const snapshot: ProjectInitialStructureSnapshot = {
    generatedAt: dateToTimestamp(new Date()),
    workstreams: workstreamDocs,
    milestones: milestoneDocs,
    openQuestions: plan.openQuestions,
    starterActionIds,
    structureConfidence: plan.structureConfidence,
  }

  await updateProject(projectId, {
    workstreams: workstreamDocs,
    milestones: milestoneDocs,
    openQuestions: plan.openQuestions,
    initialStructureSnapshot: snapshot,
    structureConfidence: plan.structureConfidence,
    lastTouchedAt: dateToTimestamp(new Date()),
  })

  return { success: true, data: undefined }
}
