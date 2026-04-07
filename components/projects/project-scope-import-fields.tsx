'use client'

import type { FieldOrigin } from '@/types/database'
import { formInputClass, formSelectClass } from '@/components/edit-forms/form-input-classes'
import { cn } from '@/lib/utils/cn'

const PROJECT_TYPES = [
  { value: 'software', label: 'Software' },
  { value: 'writing', label: 'Writing' },
  { value: 'research', label: 'Research' },
  { value: 'business', label: 'Business' },
  { value: 'personal', label: 'Personal' },
  { value: 'other', label: 'Other' },
] as const

const PHASES = [
  { value: 'idea', label: 'Idea' },
  { value: 'scoping', label: 'Scoping' },
  { value: 'setup', label: 'Setup' },
  { value: 'build', label: 'Build' },
  { value: 'test', label: 'Test' },
  { value: 'launch', label: 'Launch' },
  { value: 'maintain', label: 'Maintain' },
] as const

function FieldBadge({
  confidence,
  origin,
}: {
  confidence: number | undefined
  origin: FieldOrigin | undefined
}) {
  const low = confidence != null && confidence < 0.5
  const label =
    origin === 'extracted'
      ? 'Extracted'
      : origin === 'user_edited'
        ? 'Edited'
        : origin === 'defaulted'
          ? 'Default'
          : origin === 'user_entered'
            ? 'Entered'
            : ''
  return (
    <span className="flex items-center gap-1.5 text-[10px] uppercase tracking-wide text-white/45">
      {label ? <span>{label}</span> : null}
      {low ? (
        <span className="rounded bg-amber-500/20 text-amber-200/90 px-1.5 py-0.5">Low confidence</span>
      ) : null}
    </span>
  )
}

export interface ScopeImportFormValues {
  title: string
  summary: string
  projectType: string
  desiredOutcome: string
  currentPhase: string
  description: string
  constraints: string
  clientName: string
  businessId: string
  candidateWorkstreams: string[]
}

const MISSING_FIELD_LABELS: Partial<Record<string, string>> = {
  title: 'The model could not infer a title from the scope.',
  summary: 'The model could not infer a summary from the scope.',
  projectType: 'The model could not infer a project type.',
  desiredOutcome: 'The model could not infer a desired outcome.',
  currentPhase: 'The model could not infer a phase.',
}

interface ProjectScopeImportFieldsProps {
  values: ScopeImportFormValues
  onChange: (patch: Partial<ScopeImportFormValues>) => void
  /** Merged extraction + user-edit confidence (e.g. 1 after edit) */
  fieldConfidence: Record<string, number>
  fieldOrigin: Record<string, FieldOrigin>
  /** Field keys the extractor flagged as missing (shown as hints). */
  missingFieldHints?: string[]
}

function MissingHint({ fieldKey }: { fieldKey: string }) {
  const text = MISSING_FIELD_LABELS[fieldKey]
  if (!text) return null
  return <p className="text-[11px] text-amber-200/80 mt-1">{text}</p>
}

export function ProjectScopeImportFields({
  values,
  onChange,
  fieldConfidence,
  fieldOrigin,
  missingFieldHints = [],
}: ProjectScopeImportFieldsProps) {
  const fc = fieldConfidence
  const missing = new Set(missingFieldHints)

  return (
    <div className="space-y-3">
      <div>
        <div className="flex justify-between items-baseline gap-2 mb-1">
          <label className="text-sm font-medium">Title</label>
          <FieldBadge confidence={fc.title} origin={fieldOrigin.title} />
        </div>
        <input
          className={cn(formInputClass, 'w-full')}
          value={values.title}
          onChange={(e) => onChange({ title: e.target.value })}
          placeholder="Project title"
        />
        {missing.has('title') ? <MissingHint fieldKey="title" /> : null}
      </div>
      <div>
        <div className="flex justify-between items-baseline gap-2 mb-1">
          <label className="text-sm font-medium">Summary</label>
          <FieldBadge confidence={fc.summary} origin={fieldOrigin.summary} />
        </div>
        <textarea
          className={cn(formInputClass, 'w-full min-h-[72px]')}
          value={values.summary}
          onChange={(e) => onChange({ summary: e.target.value })}
          placeholder="Short summary"
        />
        {missing.has('summary') ? <MissingHint fieldKey="summary" /> : null}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <div className="flex justify-between items-baseline gap-2 mb-1">
            <label className="text-sm font-medium">Type</label>
            <FieldBadge confidence={fc.projectType} origin={fieldOrigin.projectType} />
          </div>
          <select
            className={cn(formSelectClass, 'w-full')}
            value={values.projectType}
            onChange={(e) => onChange({ projectType: e.target.value })}
          >
            {PROJECT_TYPES.map((o) => (
              <option key={o.value} value={o.value} className="bg-slate-900">
                {o.label}
              </option>
            ))}
          </select>
          {missing.has('projectType') ? <MissingHint fieldKey="projectType" /> : null}
        </div>
        <div>
          <div className="flex justify-between items-baseline gap-2 mb-1">
            <label className="text-sm font-medium">Phase</label>
            <FieldBadge confidence={fc.currentPhase} origin={fieldOrigin.currentPhase} />
          </div>
          <select
            className={cn(formSelectClass, 'w-full')}
            value={values.currentPhase}
            onChange={(e) => onChange({ currentPhase: e.target.value })}
          >
            {PHASES.map((o) => (
              <option key={o.value} value={o.value} className="bg-slate-900">
                {o.label}
              </option>
            ))}
          </select>
          {missing.has('currentPhase') ? <MissingHint fieldKey="currentPhase" /> : null}
        </div>
      </div>
      <div>
        <div className="flex justify-between items-baseline gap-2 mb-1">
          <label className="text-sm font-medium">Desired outcome</label>
          <FieldBadge confidence={fc.desiredOutcome} origin={fieldOrigin.desiredOutcome} />
        </div>
        <textarea
          className={cn(formInputClass, 'w-full min-h-[64px]')}
          value={values.desiredOutcome}
          onChange={(e) => onChange({ desiredOutcome: e.target.value })}
          placeholder="What does success look like?"
        />
        {missing.has('desiredOutcome') ? <MissingHint fieldKey="desiredOutcome" /> : null}
      </div>
      <div>
        <label className="text-sm font-medium mb-1 block">Description (optional)</label>
        <textarea
          className={cn(formInputClass, 'w-full min-h-[48px]')}
          value={values.description}
          onChange={(e) => onChange({ description: e.target.value })}
        />
      </div>
      <div>
        <label className="text-sm font-medium mb-1 block">Constraints (optional)</label>
        <textarea
          className={cn(formInputClass, 'w-full min-h-[48px]')}
          value={values.constraints}
          onChange={(e) => onChange({ constraints: e.target.value })}
        />
      </div>
    </div>
  )
}
