'use client'

import { GlassPanel } from '@/components/layout/glass-panel'
import { ProjectBriefCreateFlow } from '@/components/projects/project-brief-create-flow'
import { X } from 'lucide-react'

interface ProjectBriefCreateModalProps {
  isOpen: boolean
  userId: string
  ownerLabel: string
  onClose: () => void
  onCreated?: (projectId: string) => void
}

export function ProjectBriefCreateModal({
  isOpen,
  userId,
  ownerLabel,
  onClose,
  onCreated,
}: ProjectBriefCreateModalProps) {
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
        <h2 className="mb-4 pr-8 text-xl font-semibold">New project from brief</h2>
        <ProjectBriefCreateFlow
          userId={userId}
          ownerLabel={ownerLabel}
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
