'use client'

import { GlassPanel } from '@/components/layout/glass-panel'
import { ProjectScopeImportFlow } from '@/components/projects/project-scope-import-flow'
import { X } from 'lucide-react'

interface ProjectScopeImportModalProps {
  isOpen: boolean
  userId: string
  onClose: () => void
  onCreated?: (projectId: string) => void
}

export function ProjectScopeImportModal({
  isOpen,
  userId,
  onClose,
  onCreated,
}: ProjectScopeImportModalProps) {
  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4">
      <GlassPanel className="relative w-full max-w-lg p-6 shadow-depth max-h-[90vh] overflow-y-auto" variant="solid">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 text-white/60 hover:text-white transition-colors"
          aria-label="Close"
        >
          <X size={20} />
        </button>
        <h2 className="text-xl font-semibold mb-4 pr-8">New project from scope</h2>
        <ProjectScopeImportFlow
          userId={userId}
          onCancel={onClose}
          onSuccess={(projectId) => {
            onCreated?.(projectId)
            onClose()
          }}
        />
      </GlassPanel>
    </div>
  )
}
