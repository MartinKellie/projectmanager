import { deleteProject } from '@/services/projects'
import { openAlertDialog, openConfirmDialog } from '@/lib/events/confirm-dialog'
import type { Project } from '@/types/database'

/** @returns whether the project was deleted in Firestore */
export async function promptAndDeleteProject(project: Project): Promise<boolean> {
  const confirmed = await openConfirmDialog({
    title: 'Delete project',
    message: `Delete project "${project.name}"?`,
    confirmLabel: 'Delete',
    danger: true,
  })
  if (!confirmed) return false

  const result = await deleteProject(project.id)
  if (!result.success) {
    await openAlertDialog({
      title: 'Delete failed',
      message: result.error || 'Failed to delete project',
    })
    return false
  }
  return true
}
