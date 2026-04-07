'use client'

import { useState } from 'react'
import type { Business, FieldOrigin } from '@/types/database'
import type { ExtractedProjectDraft } from '@/types/scope-project-import'
import { ScopeImportCandidateWorkstreams } from '@/components/projects/project-scope-import-candidate-workstreams'
import {
  ProjectScopeImportFields,
  type ScopeImportFormValues,
} from '@/components/projects/project-scope-import-fields'
import { ScopeImportSoftwareProfileReadback } from '@/components/projects/project-scope-import-software-profile'

interface ProjectScopeImportReviewPanelProps {
  businesses: Business[]
  loadingBusinesses: boolean
  values: ScopeImportFormValues
  patchValues: (patch: Partial<ScopeImportFormValues>) => void
  draft: ExtractedProjectDraft
  fieldConfidence: Record<string, number>
  fieldOrigin: Record<string, FieldOrigin>
  generateStarter: boolean
  setGenerateStarter: (v: boolean) => void
  customWorkstreamMode: boolean
  setCustomWorkstreamMode: (v: boolean) => void
}

export function ProjectScopeImportReviewPanel({
  businesses,
  loadingBusinesses,
  values,
  patchValues,
  draft,
  fieldConfidence,
  fieldOrigin,
  generateStarter,
  setGenerateStarter,
  customWorkstreamMode,
  setCustomWorkstreamMode,
}: ProjectScopeImportReviewPanelProps) {
  const isDev = process.env.NODE_ENV !== 'production'
  const trace = draft.resolvedWorkstreamTrace
  const [copied, setCopied] = useState(false)

  async function copyTraceJson() {
    if (!trace) return
    const payload = JSON.stringify(trace, null, 2)
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(payload)
      } else {
        const textArea = document.createElement('textarea')
        textArea.value = payload
        textArea.style.position = 'fixed'
        textArea.style.opacity = '0'
        document.body.appendChild(textArea)
        textArea.focus()
        textArea.select()
        document.execCommand('copy')
        document.body.removeChild(textArea)
      }
      setCopied(true)
      setTimeout(() => setCopied(false), 1200)
    } catch {
      setCopied(false)
    }
  }

  return (
    <>
      {loadingBusinesses ? (
        <p className="text-sm text-white/60">Loading businesses…</p>
      ) : (
        <div className="space-y-2">
          <label className="text-sm font-medium">Business / client</label>
          <select
            value={values.businessId}
            onChange={(e) => patchValues({ businessId: e.target.value })}
            className="w-full px-3 py-2 rounded-lg glass border border-white/10 bg-black/20 text-white text-sm"
          >
            <option value="" className="bg-slate-900">
              Personal / internal
            </option>
            {businesses.map((b) => (
              <option key={b.id} value={b.id} className="bg-slate-900">
                {b.name}
              </option>
            ))}
          </select>
          <input
            className="w-full px-3 py-2 rounded-lg glass border border-white/10 bg-transparent text-sm"
            placeholder="Client label (optional)"
            value={values.clientName}
            onChange={(e) => patchValues({ clientName: e.target.value })}
          />
        </div>
      )}

      <ScopeImportCandidateWorkstreams
        streams={values.candidateWorkstreams}
        onChange={(next) => patchValues({ candidateWorkstreams: next })}
        editable={customWorkstreamMode}
        onEnableCustomise={() => setCustomWorkstreamMode(true)}
      />
      {isDev && trace ? (
        <div className="rounded-lg border border-cyan-300/20 bg-cyan-500/5 p-3 text-xs text-cyan-100/90 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <p className="font-medium">Resolver debug (dev only)</p>
            <button
              type="button"
              onClick={() => void copyTraceJson()}
              className="rounded border border-cyan-300/30 bg-cyan-500/10 px-2 py-1 text-[11px] hover:bg-cyan-500/20"
            >
              {copied ? 'Copied' : 'Copy trace JSON'}
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <p>
              <span className="text-cyan-200/70">sourceHash:</span> {trace.sourceHash}
            </p>
            <p>
              <span className="text-cyan-200/70">resolverVersion:</span> {trace.resolverVersion}
            </p>
            <p>
              <span className="text-cyan-200/70">fallbackUsed:</span>{' '}
              {trace.fallbackUsed ? 'yes' : 'no'}
            </p>
            <p>
              <span className="text-cyan-200/70">customMode:</span>{' '}
              {customWorkstreamMode ? 'on' : 'off'}
            </p>
          </div>
          <div>
            <p className="text-cyan-200/70 mb-1">finalTitles</p>
            <div className="flex flex-wrap gap-1.5">
              {trace.finalTitles.map((title, i) => (
                <span
                  key={`${i}-${title}`}
                  className="rounded border border-cyan-300/25 bg-cyan-500/10 px-2 py-0.5"
                >
                  {title}
                </span>
              ))}
            </div>
          </div>
        </div>
      ) : null}

      <ProjectScopeImportFields
        values={values}
        onChange={patchValues}
        fieldConfidence={fieldConfidence}
        fieldOrigin={fieldOrigin}
        missingFieldHints={draft.missingRequiredFields}
      />

      {values.projectType === 'software' ? (
        <div className="space-y-1.5">
          <p className="text-sm font-medium text-white/90">Software details</p>
          <ScopeImportSoftwareProfileReadback softwareProfile={draft.softwareProfile} />
        </div>
      ) : null}

      {draft.tensionNotes.length > 0 ? (
        <div className="rounded-lg border border-white/10 bg-white/5 p-3 text-xs text-white/70">
          <p className="font-medium text-white/85 mb-1">Notes from scope</p>
          <ul className="list-disc pl-4 space-y-1">
            {draft.tensionNotes.map((t, i) => (
              <li key={i}>{t}</li>
            ))}
          </ul>
        </div>
      ) : null}

      <label className="flex items-center gap-2 text-sm cursor-pointer">
        <input
          type="checkbox"
          checked={generateStarter}
          onChange={(e) => setGenerateStarter(e.target.checked)}
          className="rounded border-white/20"
        />
        Generate starter structure after save (workstreams, milestones, starter backlog)
      </label>
    </>
  )
}
