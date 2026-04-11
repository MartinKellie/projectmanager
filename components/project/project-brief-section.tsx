'use client'

import { useMemo, useState } from 'react'
import { useAuthContext } from '@/contexts/auth-context'
import type { Project } from '@/types/database'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils/cn'
import {
  analyseProjectBrief,
  applyAnswerToBriefSection,
  createInitialProjectBriefMarkdown,
  getBriefReadiness,
  getNextBriefQuestion,
  getNextGuidedSectionId,
  parseProjectBrief,
  saveProjectBriefMarkdown,
  sectionHeadingLabel,
} from '@/services/project-brief'

interface ProjectBriefSectionProps {
  project: Project
  onUpdated?: () => void
}

export function ProjectBriefSection({ project, onUpdated }: ProjectBriefSectionProps) {
  const { user } = useAuthContext()
  const [clientDraft, setClientDraft] = useState(project.clientName || '')
  const [outcomeDraft, setOutcomeDraft] = useState('')
  const [answerDraft, setAnswerDraft] = useState('')
  const [saving, setSaving] = useState(false)

  const md = project.projectBriefMarkdown ?? ''
  const parsed = useMemo(() => (md ? parseProjectBrief(md) : null), [md])
  const analysis = useMemo(() => (md ? analyseProjectBrief(md) : null), [md])
  const readiness = useMemo(() => (analysis ? getBriefReadiness(analysis) : null), [analysis])
  const nextQ = analysis ? getNextBriefQuestion(analysis) : null
  const nextId = analysis ? getNextGuidedSectionId(analysis) : null

  const ownerLabel =
    user?.displayName?.trim() ||
    user?.email?.split('@')[0]?.trim() ||
    'Owner'

  async function handleCreateBrief() {
    if (!user) return
    setSaving(true)
    try {
      const markdown = createInitialProjectBriefMarkdown({
        projectId: project.id,
        projectName: project.name,
        owner: ownerLabel,
        client: clientDraft.trim() || project.clientName || 'TBD',
        desiredOutcome: outcomeDraft.trim() || undefined,
      })
      const r = await saveProjectBriefMarkdown(project.id, markdown)
      if (r.success) {
        setOutcomeDraft('')
        onUpdated?.()
      }
    } finally {
      setSaving(false)
    }
  }

  async function handleApplyAnswer() {
    if (!nextId || !analysis || !md.trim()) return
    const text = answerDraft.trim()
    if (!text) return
    setSaving(true)
    try {
      const r = await applyAnswerToBriefSection({
        projectId: project.id,
        currentMarkdown: md,
        sectionId: nextId,
        answer: text,
      })
      if (r.success) {
        setAnswerDraft('')
        onUpdated?.()
      }
    } finally {
      setSaving(false)
    }
  }

  if (!md) {
    return (
      <div className="mt-6 rounded-lg border border-white/10 bg-white/[0.02] p-4">
        <h3 className="text-sm font-semibold text-white/90">Project brief</h3>
        <p className="mt-1 text-xs text-white/50">
          Definition brief (not the implementation plan). Stored on this project as markdown.
        </p>
        <div className="mt-3 space-y-2">
          <label className="block text-xs text-white/60">
            Client / who it is for
            <input
              type="text"
              value={clientDraft}
              onChange={(e) => setClientDraft(e.target.value)}
              className="mt-1 w-full rounded border border-white/10 bg-black/30 px-2 py-1.5 text-sm text-white/90"
            />
          </label>
          <label className="block text-xs text-white/60">
            Desired outcome (optional)
            <textarea
              value={outcomeDraft}
              onChange={(e) => setOutcomeDraft(e.target.value)}
              rows={3}
              className="mt-1 w-full rounded border border-white/10 bg-black/30 px-2 py-1.5 text-sm text-white/90"
            />
          </label>
        </div>
        <Button
          type="button"
          size="sm"
          className="mt-3"
          disabled={saving || !user}
          onClick={() => void handleCreateBrief()}
        >
          {saving ? 'Saving…' : 'Create project brief'}
        </Button>
      </div>
    )
  }

  const title = parsed?.frontmatter.title || project.name

  return (
    <div className="mt-6 rounded-lg border border-white/10 bg-white/[0.02] p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-white/90">Project brief</h3>
          <p className="text-xs text-white/45">{title}</p>
        </div>
        {readiness ? (
          <span
            className={cn(
              'rounded px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide',
              readiness.level === 'ready' &&
                'border border-emerald-400/50 bg-emerald-600/40 text-emerald-50',
              readiness.level === 'mostly_ready' &&
                'border border-amber-400/50 bg-amber-600/35 text-amber-50',
              readiness.level === 'not_ready' &&
                'border border-rose-400/45 bg-rose-600/35 text-rose-50'
            )}
          >
            {readiness.level.replace(/_/g, ' ')}
          </span>
        ) : null}
      </div>

      <p className="mt-2 text-xs text-white/55">{readiness?.reason}</p>

      {analysis ? (
        <div className="mt-3 grid gap-2 text-[11px] sm:grid-cols-3">
          <div>
            <p className="font-medium text-emerald-200/90">Understood</p>
            <p className="text-white/55">
              {analysis.understood.slice(0, 6).map(sectionHeadingLabel).join(', ') ||
                '—'}
              {analysis.understood.length > 6
                ? ` +${analysis.understood.length - 6}`
                : ''}
            </p>
          </div>
          <div>
            <p className="font-medium text-rose-200/85">Missing</p>
            <p className="text-white/55">
              {analysis.missing.slice(0, 6).map(sectionHeadingLabel).join(', ') || '—'}
              {analysis.missing.length > 6 ? ` +${analysis.missing.length - 6}` : ''}
            </p>
          </div>
          <div>
            <p className="font-medium text-amber-200/85">Weak</p>
            <p className="text-white/55">
              {analysis.weak.slice(0, 6).map(sectionHeadingLabel).join(', ') || '—'}
              {analysis.weak.length > 6 ? ` +${analysis.weak.length - 6}` : ''}
            </p>
          </div>
        </div>
      ) : null}

      {readiness?.level === 'ready' ? (
        <p className="mt-3 rounded border border-emerald-400/35 bg-emerald-950/30 px-3 py-2 text-sm text-emerald-100/95">
          This brief is ready for external planning tools.
        </p>
      ) : nextQ && nextId ? (
        <div className="mt-4 border-t border-white/10 pt-3">
          <p className="text-xs font-medium text-white/70">Next question</p>
          <p className="mt-1 text-sm text-white/85">{nextQ}</p>
          <p className="mt-1 text-[10px] text-white/40">
            Updates section: {sectionHeadingLabel(nextId)}
          </p>
          <textarea
            value={answerDraft}
            onChange={(e) => setAnswerDraft(e.target.value)}
            rows={3}
            className="mt-2 w-full rounded border border-white/10 bg-black/30 px-2 py-1.5 text-sm text-white/90"
            placeholder="Your answer…"
          />
          <Button
            type="button"
            size="sm"
            className="mt-2"
            disabled={saving || !answerDraft.trim()}
            onClick={() => void handleApplyAnswer()}
          >
            {saving ? 'Saving…' : 'Apply to brief'}
          </Button>
        </div>
      ) : null}
    </div>
  )
}
