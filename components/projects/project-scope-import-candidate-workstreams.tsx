'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { formInputClass } from '@/components/edit-forms/form-input-classes'
import { cn } from '@/lib/utils/cn'

export function ScopeImportCandidateWorkstreams({
  streams,
  onChange,
  editable = true,
  onEnableCustomise,
}: {
  streams: string[]
  onChange: (next: string[]) => void
  editable?: boolean
  onEnableCustomise?: () => void
}) {
  const [addText, setAddText] = useState('')

  function add() {
    const t = addText.trim()
    if (!t) return
    onChange([...streams, t.slice(0, 200)])
    setAddText('')
  }

  return (
    <div className="space-y-2">
      <div>
        <p className="text-sm font-medium">Candidate workstreams</p>
        <p className="text-xs text-white/50 mt-0.5">
          Deterministically resolved from scope. By default these anchors drive starter structure.
        </p>
        {!editable ? (
          <button
            type="button"
            onClick={onEnableCustomise}
            className="mt-1 text-xs underline text-white/70 hover:text-white"
          >
            Customise workstreams
          </button>
        ) : null}
      </div>
      <div className="flex flex-wrap gap-2">
        {streams.map((w, i) => (
          <span
            key={`${i}-${w.slice(0, 24)}`}
            className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/5 px-2.5 py-1 text-xs text-white/90"
          >
            {w}
            {editable ? (
              <button
                type="button"
                className="ml-0.5 rounded p-0.5 text-white/50 hover:text-white/90"
                aria-label="Remove workstream"
                onClick={() => onChange(streams.filter((_, j) => j !== i))}
              >
                ×
              </button>
            ) : null}
          </span>
        ))}
      </div>
      {editable ? (
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            className={cn(formInputClass, 'flex-1 text-sm')}
            placeholder="Add a workstream area…"
            value={addText}
            onChange={(e) => setAddText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                add()
              }
            }}
          />
          <Button type="button" variant="outline" size="sm" className="shrink-0" onClick={add}>
            Add
          </Button>
        </div>
      ) : null}
    </div>
  )
}
