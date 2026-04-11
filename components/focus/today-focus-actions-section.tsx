'use client'

import { useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { AnimatedCard } from '@/components/ui/animated-card'
import type { Action, PlanReasonLabel } from '@/types/database'
import { FOCUS_ACTIONS_MAX } from '@/lib/today-focus-partition'
import { TodayFocusActionRows } from '@/components/focus/today-focus-action-rows'
import { cn } from '@/lib/utils/cn'

interface TodayFocusActionsSectionProps {
  focusActions: Action[]
  queuedActions: Action[]
  completedTodayActions: Action[]
  hasAnyToday: boolean
  onComplete: (actionId: string, projectId: string | null) => void
  onMoveUp: (actionId: string, list: 'focus' | 'queue') => void
  onMoveDown: (actionId: string, list: 'focus' | 'queue') => void
  onMoveAcross: (actionId: string, from: 'focus' | 'queue') => void
  onReorderDrop: (sourceActionId: string, targetActionId: string, list: 'focus' | 'queue') => void
  planLabelByActionId?: Map<string, PlanReasonLabel>
  displayContextByActionId?: Map<string, { projectName: string; workstreamName: string | null }>
  anchorActionId?: string | null
}

export function TodayFocusActionsSection({
  focusActions,
  queuedActions,
  completedTodayActions,
  hasAnyToday,
  onComplete,
  onMoveUp,
  onMoveDown,
  onMoveAcross,
  onReorderDrop,
  planLabelByActionId,
  displayContextByActionId,
  anchorActionId,
}: TodayFocusActionsSectionProps) {
  const [queueOpen, setQueueOpen] = useState(false)

  return (
    <AnimatedCard index={3}>
      <h3 className="mb-3 font-semibold">
        Today&apos;s Actions ({focusActions.length}/{FOCUS_ACTIONS_MAX})
      </h3>
      {!hasAnyToday ? (
        <p className="text-sm text-white/60">
          No actions yet. Click &quot;Plan My Day&quot; to get started.
        </p>
      ) : (
        <>
          <TodayFocusActionRows
            actions={focusActions}
            onComplete={onComplete}
            variant="focus"
            onMoveUp={(actionId) => onMoveUp(actionId, 'focus')}
            onMoveDown={(actionId) => onMoveDown(actionId, 'focus')}
            onMoveAcross={onMoveAcross}
            onReorderDrop={onReorderDrop}
            planLabelByActionId={planLabelByActionId}
            displayContextByActionId={displayContextByActionId}
            anchorActionId={anchorActionId}
          />
          {completedTodayActions.length > 0 ? (
            <div className="mt-4 border-t border-white/10 pt-3">
              <p className="mb-2 text-xs font-medium uppercase tracking-wide text-emerald-200/80">
                Done today ({completedTodayActions.length})
              </p>
              <TodayFocusActionRows
                actions={completedTodayActions}
                onComplete={onComplete}
                variant="completed"
                planLabelByActionId={planLabelByActionId}
                displayContextByActionId={displayContextByActionId}
                anchorActionId={anchorActionId}
              />
            </div>
          ) : null}
          {queuedActions.length > 0 ? (
            <div className="mt-4 border-t border-white/10 pt-3">
              <button
                type="button"
                className="flex w-full items-center justify-between gap-2 text-left"
                onClick={() => setQueueOpen((o) => !o)}
                aria-expanded={queueOpen}
              >
                <span className="text-xs font-medium uppercase tracking-wide text-white/55">
                  Queued for today ({queuedActions.length})
                </span>
                <ChevronDown
                  size={18}
                  className={cn(
                    'shrink-0 text-white/45 transition-transform',
                    queueOpen && 'rotate-180'
                  )}
                />
              </button>
              {queueOpen ? (
                <>
                  <p className="mb-2 mt-2 text-xs text-white/40">
                    Complete focus items above or tick these off — the list stays at five until
                    you&apos;re done for the day.
                  </p>
                  <TodayFocusActionRows
                    actions={queuedActions}
                    onComplete={onComplete}
                    variant="queued"
                    onMoveUp={(actionId) => onMoveUp(actionId, 'queue')}
                    onMoveDown={(actionId) => onMoveDown(actionId, 'queue')}
                    onMoveAcross={onMoveAcross}
                    onReorderDrop={onReorderDrop}
                    planLabelByActionId={planLabelByActionId}
                    displayContextByActionId={displayContextByActionId}
                    anchorActionId={anchorActionId}
                  />
                </>
              ) : (
                <p className="mt-1 text-xs text-white/35">
                  Expand to see or complete — new slots open as you finish the focus list.
                </p>
              )}
            </div>
          ) : null}
        </>
      )}
    </AnimatedCard>
  )
}
