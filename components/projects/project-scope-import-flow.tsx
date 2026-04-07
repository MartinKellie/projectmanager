'use client'

import { useEffect, useState, useMemo, useCallback } from 'react'
import { Button } from '@/components/ui/button'
import { getUserBusinesses } from '@/services/businesses'
import { extractScopeProjectDraft } from '@/services/scope-project-extract'
import { createProjectFromScopeImport } from '@/services/scope-import-create'
import type { Business, FieldOrigin, ProjectPhase, ProjectType } from '@/types/database'
import type { ExtractedProjectDraft } from '@/types/scope-project-import'
import { triggerAppToast } from '@/lib/events/toast'
import { ProjectScopeImportReviewPanel } from '@/components/projects/project-scope-import-review-panel'
import { ScopeImportUpload } from '@/components/projects/project-scope-import-upload'
import {
  draftToScopeImportForm,
  emptyScopeImportForm,
  initialFieldOrigins,
  planningProfileFromType,
} from '@/components/projects/project-scope-import-helpers'
import type { ScopeImportFormValues } from '@/components/projects/project-scope-import-fields'

export function ProjectScopeImportFlow({
  userId,
  onCancel,
  onSuccess,
}: {
  userId: string
  onCancel: () => void
  onSuccess: (projectId: string) => void
}) {
  const [businesses, setBusinesses] = useState<Business[]>([])
  const [loadingBusinesses, setLoadingBusinesses] = useState(true)
  const [rawScope, setRawScope] = useState('')
  const [fileName, setFileName] = useState<string | null>(null)
  const [extracting, setExtracting] = useState(false)
  const [draft, setDraft] = useState<ExtractedProjectDraft | null>(null)
  const [extractionNote, setExtractionNote] = useState<string | null>(null)
  const [values, setValues] = useState<ScopeImportFormValues>(emptyScopeImportForm)
  const [fieldOrigin, setFieldOrigin] = useState<Record<string, FieldOrigin>>({})
  const [editedKeys, setEditedKeys] = useState<Set<string>>(new Set())
  const [customWorkstreamMode, setCustomWorkstreamMode] = useState(false)
  const [generateStarter, setGenerateStarter] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!userId) return
    void (async () => {
      setLoadingBusinesses(true)
      const r = await getUserBusinesses(userId)
      if (r.success) setBusinesses(r.data)
      setLoadingBusinesses(false)
    })()
  }, [userId])

  const patchValues = useCallback((patch: Partial<ScopeImportFormValues>) => {
    setValues((prev) => ({ ...prev, ...patch }))
    const keys = Object.keys(patch) as (keyof ScopeImportFormValues)[]
    setEditedKeys((prev) => {
      const next = new Set(prev)
      for (const k of keys) next.add(k as string)
      return next
    })
    setFieldOrigin((prev) => {
      const o = { ...prev }
      for (const k of keys) {
        if (k === 'businessId' || k === 'clientName') o[k] = 'user_entered'
        else o[k] = 'user_edited'
      }
      return o
    })
  }, [])

  const fieldConfidence = useMemo(() => {
    const base = { ...(draft?.fieldConfidence || {}) }
    for (const k of editedKeys) base[k] = 1
    return base
  }, [draft?.fieldConfidence, editedKeys])

  async function onPickFile(file: File | null) {
    if (!file) return
    setError(null)
    setExtracting(true)
    setExtractionNote(null)
    try {
      const text = await file.text()
      setRawScope(text)
      setFileName(file.name)
      const result = await extractScopeProjectDraft(text)
      if (!result.success) {
        setError(result.error || 'Extraction failed')
        setDraft(null)
        setValues(emptyScopeImportForm())
        return
      }
      const { draft: d, source } = result.data
      setDraft(d)
      setValues(draftToScopeImportForm(d))
      setCustomWorkstreamMode(false)
      setFieldOrigin(initialFieldOrigins(d))
      setEditedKeys(new Set())
      setExtractionNote(
        source === 'heuristic'
          ? 'Could not parse AI output; heuristic suggestions shown — fill required fields.'
          : null
      )
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to read file')
    } finally {
      setExtracting(false)
    }
  }

  const canSave =
    Boolean(values.title.trim() && values.summary.trim() && values.projectType && values.desiredOutcome.trim() && values.currentPhase)

  async function handleSave() {
    if (!canSave) {
      setError('Please complete title, summary, type, desired outcome, and phase.')
      return
    }
    setSaving(true)
    setError(null)
    const selectedBusiness = businesses.find((b) => b.id === values.businessId)
    const resolvedClient =
      values.clientName.trim() || selectedBusiness?.name || 'Personal'

    const result = await createProjectFromScopeImport({
      userId,
      businessId: values.businessId || null,
      name: values.title.trim(),
      clientName: resolvedClient,
      rawScope: rawScope || null,
      scopeSourceFileName: fileName,
      summary: values.summary.trim(),
      projectType: values.projectType as ProjectType,
      desiredOutcome: values.desiredOutcome.trim(),
      currentPhase: values.currentPhase as ProjectPhase,
      description: values.description.trim() || null,
      constraints: values.constraints.trim() || null,
      softwareProfile: draft?.softwareProfile ?? null,
      fieldConfidence,
      fieldOrigin,
      planningProfile: planningProfileFromType(values.projectType),
      generateStarterStructure: generateStarter,
      importCandidateWorkstreams:
        values.candidateWorkstreams.length > 0 ? values.candidateWorkstreams : null,
      customWorkstreamMode,
      importWorkstreamTrace: draft?.resolvedWorkstreamTrace ?? null,
    })

    if (!result.success) {
      setSaving(false)
      setError(result.error || 'Failed to create project')
      return
    }

    const { projectId, structureError } = result.data
    if (structureError) {
      triggerAppToast({
        message: `Project saved; starter structure was not generated: ${structureError}`,
      })
    }

    setSaving(false)
    onSuccess(projectId)
  }

  return (
    <div className="space-y-4">
      <ScopeImportUpload
        extracting={extracting}
        saving={saving}
        extractionNote={extractionNote}
        onPickFile={onPickFile}
      />

      {draft ? (
        <ProjectScopeImportReviewPanel
          businesses={businesses}
          loadingBusinesses={loadingBusinesses}
          values={values}
          patchValues={patchValues}
          draft={draft}
          fieldConfidence={fieldConfidence}
          fieldOrigin={fieldOrigin}
          generateStarter={generateStarter}
          setGenerateStarter={setGenerateStarter}
          customWorkstreamMode={customWorkstreamMode}
          setCustomWorkstreamMode={setCustomWorkstreamMode}
        />
      ) : (
        <p className="text-sm text-white/55">Upload a scope file to review extracted fields.</p>
      )}

      {error ? <p className="text-xs text-red-300">{error}</p> : null}

      <div className="flex gap-2 pt-2">
        <Button type="button" variant="outline" className="flex-1" onClick={onCancel} disabled={saving}>
          Back
        </Button>
        <Button type="button" variant="default" className="flex-1" disabled={!draft || !canSave || saving} onClick={() => void handleSave()}>
          {saving ? 'Saving…' : 'Save project'}
        </Button>
      </div>
    </div>
  )
}
