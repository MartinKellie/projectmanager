'use client'

import { useEffect, useState, useMemo, useCallback } from 'react'
import { Button } from '@/components/ui/button'
import { getUserBusinesses } from '@/services/businesses'
import {
  applyBriefExtractionsToMarkdown,
  applyComposerSourceNotesToBrief,
  combineComposerSourcesForBriefExtraction,
  createProjectFromBrief,
  createInitialProjectBriefMarkdown,
  extractBriefSectionsFromNotesAsync,
} from '@/services/project-brief'
import type { Business } from '@/types/database'
import { triggerAppToast } from '@/lib/events/toast'
import { cn } from '@/lib/utils/cn'
import { FileText, PenLine } from 'lucide-react'

type Mode = 'compose' | 'upload'

interface ProjectBriefCreateFlowProps {
  userId: string
  ownerLabel: string
  onCancel: () => void
  onSuccess: (projectId: string) => void
}

export function ProjectBriefCreateFlow({
  userId,
  ownerLabel,
  onCancel,
  onSuccess,
}: ProjectBriefCreateFlowProps) {
  const [businesses, setBusinesses] = useState<Business[]>([])
  const [loadingBusinesses, setLoadingBusinesses] = useState(true)
  const [businessId, setBusinessId] = useState('')
  const [name, setName] = useState('')
  const [clientName, setClientName] = useState('')
  const [desiredOutcome, setDesiredOutcome] = useState('')
  const [projectNotes, setProjectNotes] = useState('')
  const [mode, setMode] = useState<Mode>('compose')
  const [briefMarkdown, setBriefMarkdown] = useState('')
  const [saving, setSaving] = useState(false)
  const [extracting, setExtracting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    void (async () => {
      setLoadingBusinesses(true)
      const r = await getUserBusinesses(userId)
      if (r.success) setBusinesses(r.data)
      setLoadingBusinesses(false)
    })()
  }, [userId])

  const placeholderId = useMemo(() => `new-${Date.now()}`, [])

  const regenerateComposeBrief = useCallback(() => {
    const selected = businesses.find((b) => b.id === businessId)
    const client = clientName.trim() || selected?.name || 'TBD'
    const md = createInitialProjectBriefMarkdown({
      projectId: placeholderId,
      projectName: name.trim() || 'New project',
      owner: ownerLabel,
      client,
      desiredOutcome: desiredOutcome.trim() || undefined,
    })
    setBriefMarkdown(md)
  }, [businesses, businessId, clientName, desiredOutcome, name, ownerLabel, placeholderId])

  async function handleFillBriefFromNotes() {
    setExtracting(true)
    try {
      const extractionCorpus = combineComposerSourcesForBriefExtraction({
        projectNotes,
        desiredOutcome,
        briefMarkdown,
      })
      const { sections, filledLabels, source } =
        await extractBriefSectionsFromNotesAsync(extractionCorpus)
      if (Object.keys(sections).length === 0) {
        triggerAppToast({
          message:
            'No structured hints found — add a Gemini API key for AI fill, or mention budget (£, pounds), hours, deadlines, or timescale in project notes or the brief body.',
        })
        return
      }
      const selected = businesses.find((b) => b.id === businessId)
      const client = clientName.trim() || selected?.name || 'TBD'
      let base = briefMarkdown.trim()
      if (!base) {
        base = createInitialProjectBriefMarkdown({
          projectId: placeholderId,
          projectName: name.trim() || 'New project',
          owner: ownerLabel,
          client,
          desiredOutcome: desiredOutcome.trim() || undefined,
        })
      }
      let next = applyBriefExtractionsToMarkdown(base, sections)
      if (projectNotes.trim()) {
        next = applyComposerSourceNotesToBrief(next, projectNotes)
      }
      setBriefMarkdown(next)
      const via =
        source === 'gemini'
          ? 'Gemini'
          : source === 'hybrid'
            ? 'Gemini + patterns'
            : 'Patterns'
      triggerAppToast({
        message: `Filled (${via}): ${filledLabels.join(', ')}`,
      })
    } finally {
      setExtracting(false)
    }
  }

  async function onPickBriefFile(file: File | null) {
    if (!file) return
    setError(null)
    try {
      const text = await file.text()
      setBriefMarkdown(text)
      triggerAppToast({ message: `Loaded ${file.name}` })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to read file')
    }
  }

  async function handleSave() {
    if (!name.trim()) {
      setError('Project name is required')
      return
    }

    setSaving(true)
    setError(null)
    const selected = businesses.find((b) => b.id === businessId)
    const resolvedClient = clientName.trim() || selected?.name || 'Personal'

    const extractionCorpus = combineComposerSourcesForBriefExtraction({
      projectNotes,
      desiredOutcome,
      briefMarkdown,
    })

    let md = briefMarkdown.trim()

    if (!md) {
      if (!extractionCorpus.trim()) {
        setSaving(false)
        setError('Add a brief, upload a file, or paste project notes / desired outcome.')
        return
      }
      const { sections } = await extractBriefSectionsFromNotesAsync(extractionCorpus)
      if (Object.keys(sections).length === 0) {
        setSaving(false)
        setError(
          'We could not extract brief sections — add a Gemini API key for AI fill, or mention budget (£), hours, deadlines, or timescale in your notes or brief text.'
        )
        return
      }
      const base = createInitialProjectBriefMarkdown({
        projectId: placeholderId,
        projectName: name.trim() || 'New project',
        owner: ownerLabel,
        client: clientName.trim() || selected?.name || 'TBD',
        desiredOutcome: desiredOutcome.trim() || undefined,
      })
      md = applyBriefExtractionsToMarkdown(base, sections)
    } else if (extractionCorpus.trim()) {
      const { sections } = await extractBriefSectionsFromNotesAsync(extractionCorpus)
      if (Object.keys(sections).length > 0) {
        md = applyBriefExtractionsToMarkdown(md, sections)
      }
    }

    if (md && projectNotes.trim()) {
      md = applyComposerSourceNotesToBrief(md, projectNotes)
    }

    if (!md) {
      setSaving(false)
      setError('Add a brief, upload a file, or paste parseable project notes.')
      return
    }

    const result = await createProjectFromBrief({
      userId,
      businessId: businessId || null,
      name: name.trim(),
      clientName: resolvedClient,
      projectBriefMarkdown: md,
    })
    setSaving(false)
    if (!result.success) {
      setError(result.error || 'Failed to create project')
      return
    }
    onSuccess(result.data)
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-white/55">
        Projects start from a <strong className="text-white/80">brief</strong> (business context). Budget,
        timescale, and hours are read from <strong className="text-white/80">project notes</strong>,{' '}
        <strong className="text-white/80">desired outcome</strong>, and the <strong className="text-white/80">brief markdown</strong>{' '}
        when you fill or create. You can also upload <code className="text-white/70">project_brief.md</code>.
        Import <code className="text-white/70">scope.md</code> afterwards from the project detail.
      </p>

      {loadingBusinesses ? (
        <p className="text-sm text-white/60">Loading businesses...</p>
      ) : (
        <select
          value={businessId}
          onChange={(e) => setBusinessId(e.target.value)}
          className="w-full rounded-lg border border-white/10 bg-black/20 px-3 py-2 text-sm text-white"
        >
          <option value="">No business (personal)</option>
          {businesses.map((b) => (
            <option key={b.id} value={b.id}>
              {b.name}
            </option>
          ))}
        </select>
      )}

      <input
        value={name}
        onChange={(e) => setName(e.target.value)}
        onBlur={() => {
          if (mode === 'compose' && !briefMarkdown.trim() && name.trim()) regenerateComposeBrief()
        }}
        placeholder="Project name"
        className="w-full rounded-lg border border-white/10 bg-transparent px-3 py-2 text-sm"
      />
      <input
        value={clientName}
        onChange={(e) => setClientName(e.target.value)}
        placeholder="Client name (optional)"
        className="w-full rounded-lg border border-white/10 bg-transparent px-3 py-2 text-sm"
      />

      <div className="space-y-2 rounded-lg border border-white/10 bg-white/[0.02] p-3">
        <label className="text-xs font-medium text-white/70">
          Project notes (optional — we parse into brief fields and keep the full text under “Composer
          source notes”)
        </label>
        <textarea
          value={projectNotes}
          onChange={(e) => setProjectNotes(e.target.value)}
          rows={5}
          placeholder='e.g. "Budget from the client is £1,230. Required in a week. About 18 hours of work. Success criteria is when AI sorts a new bookmark into the correct bucket."'
          className="w-full rounded-lg border border-white/10 bg-black/20 px-3 py-2 text-sm"
        />
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={extracting}
          onClick={() => void handleFillBriefFromNotes()}
        >
          {extracting ? 'Extracting…' : 'Fill brief from notes'}
        </Button>
      </div>

      <div className="flex gap-2">
        <button
          type="button"
          className={cn(
            'flex flex-1 items-center justify-center gap-2 rounded-lg border px-3 py-2 text-sm',
            mode === 'compose'
              ? 'border-emerald-400/40 bg-emerald-500/10 text-emerald-100'
              : 'border-white/15 text-white/70'
          )}
          onClick={() => setMode('compose')}
        >
          <PenLine size={16} />
          Compose
        </button>
        <button
          type="button"
          className={cn(
            'flex flex-1 items-center justify-center gap-2 rounded-lg border px-3 py-2 text-sm',
            mode === 'upload'
              ? 'border-emerald-400/40 bg-emerald-500/10 text-emerald-100'
              : 'border-white/15 text-white/70'
          )}
          onClick={() => setMode('upload')}
        >
          <FileText size={16} />
          Upload brief
        </button>
      </div>

      {mode === 'compose' ? (
        <div className="space-y-2">
          <textarea
            value={desiredOutcome}
            onChange={(e) => setDesiredOutcome(e.target.value)}
            placeholder="Desired outcome (optional — fills Outcome in the template)"
            rows={2}
            className="w-full rounded-lg border border-white/10 bg-black/20 px-3 py-2 text-sm"
          />
          <div className="flex justify-end">
            <Button type="button" variant="outline" size="sm" onClick={regenerateComposeBrief}>
              Regenerate template from fields
            </Button>
          </div>
          <textarea
            value={briefMarkdown}
            onChange={(e) => setBriefMarkdown(e.target.value)}
            placeholder="Project brief markdown…"
            rows={14}
            className="w-full rounded-lg border border-white/10 bg-black/20 px-3 py-2 font-mono text-xs leading-relaxed"
          />
        </div>
      ) : (
        <div className="space-y-2">
          <label className="cursor-pointer">
            <input
              type="file"
              accept=".md,.markdown,.txt,text/markdown,text/plain"
              className="sr-only"
              onChange={(e) => void onPickBriefFile(e.target.files?.[0] ?? null)}
            />
            <span className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-white/20 px-3 py-2 text-sm hover:bg-white/5">
              <FileText size={16} />
              Choose project_brief.md
            </span>
          </label>
          <textarea
            value={briefMarkdown}
            onChange={(e) => setBriefMarkdown(e.target.value)}
            placeholder="Or paste markdown here…"
            rows={12}
            className="w-full rounded-lg border border-white/10 bg-black/20 px-3 py-2 font-mono text-xs"
          />
        </div>
      )}

      {error ? <p className="text-xs text-red-300">{error}</p> : null}

      <div className="flex gap-2 pt-2">
        <Button type="button" variant="outline" className="flex-1" onClick={onCancel} disabled={saving}>
          Back
        </Button>
        <Button
          type="button"
          className="flex-1"
          disabled={saving || extracting}
          onClick={() => void handleSave()}
        >
          {saving ? 'Creating…' : 'Create project'}
        </Button>
      </div>
    </div>
  )
}
