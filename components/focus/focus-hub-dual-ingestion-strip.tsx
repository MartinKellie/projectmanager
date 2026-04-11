'use client'

import { Button } from '@/components/ui/button'
import { triggerAppToast } from '@/lib/events/toast'
import { FileText, FolderOpen } from 'lucide-react'

function scrollToProjectRadar() {
  document.getElementById('project-radar')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

export function FocusHubDualIngestionStrip() {
  return (
    <div className="rounded-lg border border-white/10 bg-white/[0.03] px-3 py-2.5">
      <p className="mb-2 text-[11px] font-medium uppercase tracking-wide text-white/45">
        Project context
      </p>
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="justify-start gap-2"
          onClick={() => {
            scrollToProjectRadar()
            triggerAppToast({
              message:
                'In Project Radar: click “New project from brief” (compose or upload project_brief.md). Scope comes after the project exists.',
            })
          }}
        >
          <FileText size={14} />
          Create proposal (brief)
        </Button>
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="justify-start gap-2"
          onClick={() => {
            scrollToProjectRadar()
            triggerAppToast({
              message:
                'Select an existing project, then use “Import scope” — scope cannot create a project.',
            })
          }}
        >
          <FolderOpen size={14} />
          Open scope
        </Button>
      </div>
    </div>
  )
}
