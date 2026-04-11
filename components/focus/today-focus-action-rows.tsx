'use client'

import type { Action, PlanReasonLabel } from '@/types/database'
import { ArrowDown, ArrowUp, CheckCircle2, Circle, CornerDownRight, CornerUpLeft } from 'lucide-react'
import { anchorPillClassName, planReasonLabelPillClassName } from '@/lib/plan-reason-label-styles'
import { cn } from '@/lib/utils/cn'
import { Button } from '@/components/ui/button'

interface TodayFocusActionRowsProps {
  actions: Action[]
  onComplete: (actionId: string, projectId: string | null) => void
  variant?: 'focus' | 'queued' | 'completed'
  onMoveUp?: (actionId: string) => void
  onMoveDown?: (actionId: string) => void
  onMoveAcross?: (actionId: string, from: 'focus' | 'queue') => void
  onReorderDrop?: (
    sourceActionId: string,
    targetActionId: string,
    list: 'focus' | 'queue'
  ) => void
  planLabelByActionId?: Map<string, PlanReasonLabel>
  displayContextByActionId?: Map<string, { projectName: string; workstreamName: string | null }>
  anchorActionId?: string | null
}

export function TodayFocusActionRows({
  actions,
  onComplete,
  variant = 'focus',
  onMoveUp,
  onMoveDown,
  onMoveAcross,
  onReorderDrop,
  planLabelByActionId,
  displayContextByActionId,
  anchorActionId,
}: TodayFocusActionRowsProps) {
  const listKey: 'focus' | 'queue' = variant === 'queued' ? 'queue' : 'focus'
  const isCompletedStrip = variant === 'completed'
  const n = actions.length

  return (
    <div className="space-y-2">
      {actions.map((action, index) => {
        const ctx = displayContextByActionId?.get(action.id)
        const label = planLabelByActionId?.get(action.id)
        const isAnchor = Boolean(anchorActionId && action.id === anchorActionId)
        const isDone = action.status === 'completed'
        const showReorder = !isCompletedStrip && !isDone
        const showUp = showReorder && index > 0
        const showDown = showReorder && index < n - 1

        return (
          <div
            key={action.id}
            draggable={showReorder}
            className={cn(
              'flex items-start gap-3 rounded-lg p-3 transition-all',
              isCompletedStrip &&
                'border border-white/10 bg-emerald-950/25 opacity-95 ring-1 ring-emerald-500/15',
              !isCompletedStrip && variant === 'focus' && 'glass hover:glass-strong',
              !isCompletedStrip &&
                variant === 'queued' &&
                'border border-white/5 bg-white/[0.02] hover:bg-white/[0.04]',
              !isCompletedStrip &&
                isAnchor &&
                'border border-emerald-400/40 ring-1 ring-emerald-500/25'
            )}
            onDragStart={(e) => {
              if (!showReorder) return
              e.dataTransfer.setData('text/action-id', action.id)
            }}
            onDragOver={(e) => {
              if (!showReorder) return
              e.preventDefault()
            }}
            onDrop={(e) => {
              if (!showReorder) return
              e.preventDefault()
              const sourceActionId = e.dataTransfer.getData('text/action-id')
              if (!sourceActionId || sourceActionId === action.id) return
              onReorderDrop?.(sourceActionId, action.id, listKey)
            }}
          >
            <button
              type="button"
              className={cn('mt-0.5 shrink-0', showReorder && 'cursor-pointer', isDone && 'cursor-default')}
              aria-label={isDone ? 'Completed' : 'Mark complete'}
              disabled={isCompletedStrip || isDone}
              onClick={(e) => {
                e.stopPropagation()
                if (isDone || isCompletedStrip) return
                onComplete(action.id, action.projectId)
              }}
            >
              {isDone ? (
                <CheckCircle2 size={20} className="text-emerald-400" />
              ) : (
                <Circle size={20} className="text-white/55 hover:text-white/80" />
              )}
            </button>
            <div className="min-w-0 flex-1">
              {ctx ? (
                <p className="mb-1 text-xs font-medium leading-snug text-white/85">
                  {ctx.projectName}
                  {ctx.workstreamName ? ` — ${ctx.workstreamName}` : ''}
                </p>
              ) : null}
              <p
                className={cn(
                  'text-sm leading-snug text-white/95',
                  isDone && 'text-white/70 line-through decoration-white/35'
                )}
              >
                {action.text}
              </p>
              {label ? (
                <div className="mt-1.5 flex flex-wrap items-center gap-2">
                  <span className={planReasonLabelPillClassName(label)}>{label}</span>
                  {isAnchor && !isCompletedStrip ? (
                    <span className={anchorPillClassName()}>Anchor</span>
                  ) : null}
                </div>
              ) : isAnchor && !isCompletedStrip ? (
                <div className="mt-1.5">
                  <span className={anchorPillClassName()}>Anchor</span>
                </div>
              ) : null}
            </div>
            {showReorder ? (
              <div className="ml-1 flex items-center gap-0.5">
                {showUp ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 w-7 px-0 text-white/50 hover:text-white/80"
                    title="Move up"
                    onClick={(e) => {
                      e.stopPropagation()
                      onMoveUp?.(action.id)
                    }}
                  >
                    <ArrowUp size={14} />
                  </Button>
                ) : (
                  <span className="inline-flex h-7 w-7" aria-hidden />
                )}
                {showDown ? (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="h-7 w-7 px-0 text-white/50 hover:text-white/80"
                    title="Move down"
                    onClick={(e) => {
                      e.stopPropagation()
                      onMoveDown?.(action.id)
                    }}
                  >
                    <ArrowDown size={14} />
                  </Button>
                ) : (
                  <span className="inline-flex h-7 w-7" aria-hidden />
                )}
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-7 w-7 px-0 text-white/50 hover:text-white/80"
                  title={variant === 'focus' ? 'Send to queue' : 'Send to focus'}
                  onClick={(e) => {
                    e.stopPropagation()
                    onMoveAcross?.(action.id, variant === 'focus' ? 'focus' : 'queue')
                  }}
                >
                  {variant === 'focus' ? <CornerDownRight size={14} /> : <CornerUpLeft size={14} />}
                </Button>
              </div>
            ) : null}
          </div>
        )
      })}
    </div>
  )
}
