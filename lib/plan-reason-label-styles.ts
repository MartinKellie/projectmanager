import type { PlanReasonLabel } from '@/types/database'
import { cn } from '@/lib/utils/cn'

/** Shared size, weight, and padding for plan reason pills and the Anchor pill. */
export const planPillBaseClassName =
  'inline-flex shrink-0 items-center rounded px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide'

/**
 * Colour layer only (border / background / text). Combine with {@link planPillBaseClassName}.
 */
export function getPlanReasonLabelBadgeClassName(label: PlanReasonLabel): string {
  switch (label) {
    case 'Overdue':
      return 'border border-rose-300/70 bg-rose-600/60 text-rose-50 shadow-sm'
    case 'Due':
      return 'border border-amber-300/65 bg-amber-600/55 text-amber-50 shadow-sm'
    case 'Blocker':
      return 'border border-violet-300/60 bg-violet-600/55 text-violet-50 shadow-sm'
    case 'Focus':
      return 'border border-sky-300/60 bg-sky-600/50 text-sky-50 shadow-sm'
    case 'Quick win':
      return 'border border-emerald-300/65 bg-emerald-600/50 text-emerald-50 shadow-sm'
    default:
      return 'border border-white/30 bg-zinc-600/55 text-zinc-100 shadow-sm'
  }
}

/** Teal so Anchor reads distinctly from “Quick win” (emerald) at the same pill size. */
function anchorPillColourClassName(): string {
  return 'border border-teal-300/65 bg-teal-600/50 text-teal-50 shadow-sm'
}

export function planReasonLabelPillClassName(label: PlanReasonLabel): string {
  return cn(planPillBaseClassName, getPlanReasonLabelBadgeClassName(label))
}

export function anchorPillClassName(): string {
  return cn(planPillBaseClassName, anchorPillColourClassName())
}
