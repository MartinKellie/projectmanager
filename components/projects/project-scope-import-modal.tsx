'use client'

import { useEffect, useState } from 'react'
import { GlassPanel } from '@/components/layout/glass-panel'
import { ProjectScopeImportFlow } from '@/components/projects/project-scope-import-flow'
import { getUserProjects } from '@/services/projects'
import type { Project } from '@/types/database'
import { X } from 'lucide-react'

interface ProjectScopeImportModalProps {
  isOpen: boolean
  userId: string
  onClose: () => void
  onCreated?: (projectId: string) => void
  /** Pre-select a project when opening from project context */
  initialProjectId?: string | null
}

export function ProjectScopeImportModal({
  isOpen,
  userId,
  onClose,
  onCreated,
  initialProjectId,
}: ProjectScopeImportModalProps) {
  const [projects, setProjects] = useState<Project[]>([])
  const [selectedId, setSelectedId] = useState('')

  useEffect(() => {
    if (!isOpen) return
    void getUserProjects(userId).then((r) => {
      if (r.success) setProjects(r.data.filter((p) => !p.archived))
    })
  }, [isOpen, userId])

  useEffect(() => {
    if (!isOpen) return
    if (initialProjectId) {
      setSelectedId(initialProjectId)
      return
    }
    setSelectedId('')
  }, [initialProjectId, isOpen])

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4">
      <GlassPanel
        className="relative max-h-[90vh] w-full max-w-lg overflow-y-auto p-6 shadow-depth"
        variant="solid"
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 text-white/60 transition-colors hover:text-white"
          aria-label="Close"
        >
          <X size={20} />
        </button>
        <h2 className="mb-2 pr-8 text-xl font-semibold">Import scope into project</h2>
        <p className="mb-4 text-sm text-white/55">
          The project must already exist (typically created from a brief). This uploads{' '}
          <code className="text-white/70">scope.md</code> and updates the project — it does not create
          the project.
        </p>

        {projects.length === 0 ? (
          <p className="text-sm text-amber-200/90">
            You have no projects yet. Create one from a brief in Project Radar first, then import
            scope here.
          </p>
        ) : (
          <>
            <label className="mb-3 block text-xs font-medium text-white/60">Project</label>
            <select
              value={selectedId}
              onChange={(e) => setSelectedId(e.target.value)}
              className="mb-4 w-full rounded-lg border border-white/10 bg-black/20 px-3 py-2 text-sm text-white"
            >
              <option value="">Choose a project…</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>

            {selectedId ? (
              <ProjectScopeImportFlow
                key={selectedId}
                userId={userId}
                projectId={selectedId}
                onCancel={onClose}
                onSuccess={(id) => {
                  onCreated?.(id)
                  onClose()
                }}
              />
            ) : (
              <p className="text-sm text-white/45">Select a project to continue.</p>
            )}
          </>
        )}
      </GlassPanel>
    </div>
  )
}
