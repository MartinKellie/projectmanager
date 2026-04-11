import type { Action, PlanInterventionSummary, PlanReasonLabel, Project } from '@/types/database'
import {
  anchorNotQuickWin,
  createPlanLabelContext,
  selectComposedPlanCandidates,
  validatePlanComposition,
} from './plan-composition'
import { normalizePlanningTaskSources } from './normalize'
import { buildPlanningCandidates, rankPlanningCandidates } from './ranking'
import { reorderForStrongAnchor } from './plan-validation'
import { MAX_PLAN_TASKS, type PlanningCandidate, type TodayIntentInput } from './types'

export interface DeterministicProposedAction {
  id: string
  text: string
  projectId: string | null
  projectName: string
  workstreamName: string | null
  rationale: string
  planReasonLabel: PlanReasonLabel
  isAnchor: boolean
}

export interface DeterministicGenerationResult {
  proposedActions: DeterministicProposedAction[]
  tensionCallouts: string[]
  anchorProjectId: string | null
  anchorRationale: string
  intervention?: PlanInterventionSummary
  totalCandidatesEvaluated: number
  /** Present when the plan includes a project with a stored brief (Focus Hub dual ingestion). */
  planSummaryLines?: string[]
}

/** Prefer ≤2 heavy tasks when choosing among equal composition (legacy helper). */
export function selectPlanTasksWithEffortBalance(
  ranked: PlanningCandidate[],
  maxTasks: number
): PlanningCandidate[] {
  const out: PlanningCandidate[] = []
  let heavyCount = 0
  const pool = [...ranked]

  while (out.length < maxTasks && pool.length > 0) {
    let pickedIdx = -1
    for (let i = 0; i < pool.length; i++) {
      const c = pool[i]
      const eff = c.source.effort ?? 'medium'
      const wouldBeHeavy = eff === 'heavy'
      if (wouldBeHeavy && heavyCount >= 2) continue
      pickedIdx = i
      break
    }
    if (pickedIdx < 0) {
      const lighterIdx = pool.findIndex((c) => (c.source.effort ?? 'medium') !== 'heavy')
      pickedIdx = lighterIdx >= 0 ? lighterIdx : 0
    }

    const [next] = pool.splice(pickedIdx, 1)
    const eff = next.source.effort ?? 'medium'
    if (eff === 'heavy') heavyCount += 1
    out.push(next)
  }

  return out
}

function rationaleLine(
  label: PlanReasonLabel,
  signals: PlanningCandidate['signals'],
  placeholderNote: boolean
): string {
  const parts: string[] = [label]
  if (placeholderNote) {
    parts.push('no keyword intent — ranked workload')
  }
  if (signals.overdue) parts.push('overdue')
  else if (signals.dueSoon) parts.push('due soon')
  if (signals.blocking) parts.push('unblocks other work')
  if (signals.matchedIntent) parts.push('matches today’s focus')
  if (signals.matchesBriefPriority) parts.push('aligns with brief priorities')
  if (signals.quickWin) parts.push('quick momentum')
  return parts.join(' · ')
}

function buildIntervention(
  anchor: PlanningCandidate,
  intentSnapshot: string
): PlanInterventionSummary | undefined {
  const s = anchor.signals
  const snippet = intentSnapshot.trim() || 'your stated focus'

  if (!s.matchedIntent && s.overdue) {
    return {
      hasIntervention: true,
      reason: 'overdue',
      message: `You wanted to focus on «${snippet}», but overdue work needs attention first.`,
    }
  }
  if (!s.matchedIntent && s.dueSoon && !s.overdue) {
    return {
      hasIntervention: true,
      reason: 'due_soon',
      message: `You wanted to focus on «${snippet}», but a due-soon item takes priority today.`,
    }
  }
  if (!s.matchedIntent && s.blocking && s.actionableToday) {
    return {
      hasIntervention: true,
      reason: 'blocker',
      message: `You wanted to focus on «${snippet}», but clearing this blocker comes first.`,
    }
  }
  if (s.stageMisaligned && !s.matchedIntent) {
    return {
      hasIntervention: true,
      reason: 'stage_misalignment',
      message: `Priorities today lean on schedule and deadlines rather than only «${snippet}».`,
    }
  }
  return { hasIntervention: false }
}

function hasBriefBackedPlan(
  picked: PlanningCandidate[],
  projectById: Map<string, Project>
): boolean {
  return picked.some((c) => {
    const p = projectById.get(c.source.projectId)
    return Boolean(p?.projectBriefMarkdown?.trim())
  })
}

function runPlanningPass(args: {
  projects: Project[]
  actions: Action[]
  todayIntent: TodayIntentInput
  todayLocalDay: string
  now: Date
  strictVerb: boolean
}): DeterministicGenerationResult | null {
  const { projects, actions, todayIntent, todayLocalDay, now, strictVerb } = args

  const sources = normalizePlanningTaskSources(projects, actions, { strictVerb })
  if (sources.length === 0) return null

  const projectById = new Map(projects.map((p) => [p.id, p]))
  const candidates = buildPlanningCandidates(
    sources,
    projectById,
    todayIntent,
    todayLocalDay,
    now
  )
  const rankedFull = rankPlanningCandidates(candidates)
  const ranked = reorderForStrongAnchor(rankedFull)

  const raw = todayIntent.rawText

  let focusSoft = 3
  let picked = selectComposedPlanCandidates({
    ranked,
    todayIntentRaw: raw,
    focusSoftMax: focusSoft,
  })

  let labelOf = createPlanLabelContext(raw, ranked, focusSoft).labelOf

  let issues = validatePlanComposition({
    selected: picked,
    rankedPool: ranked,
    todayIntentRaw: raw,
    labelOf,
  })

  if (issues.length > 0) {
    focusSoft = 2
    const retry = selectComposedPlanCandidates({
      ranked,
      todayIntentRaw: raw,
      focusSoftMax: focusSoft,
    })
    const ctx2 = createPlanLabelContext(raw, ranked, focusSoft)
    labelOf = ctx2.labelOf
    const issues2 = validatePlanComposition({
      selected: retry,
      rankedPool: ranked,
      todayIntentRaw: raw,
      labelOf,
    })
    if (issues2.length <= issues.length) {
      picked = retry
      issues = issues2
    }
  }

  if (issues.length > 0 && picked.length > 0) {
    focusSoft = 1
    const retry = selectComposedPlanCandidates({
      ranked,
      todayIntentRaw: raw,
      focusSoftMax: focusSoft,
    })
    const ctx3 = createPlanLabelContext(raw, ranked, focusSoft)
    labelOf = ctx3.labelOf
    picked = retry
  }

  const finalCtx = createPlanLabelContext(raw, ranked, focusSoft)
  labelOf = finalCtx.labelOf
  picked = anchorNotQuickWin(picked, labelOf)

  const proposedActions: DeterministicProposedAction[] = picked.map((c, index) => {
    const label = labelOf(c)
    const ph = finalCtx.isPlaceholderFocus(c)
    return {
      id: c.source.id,
      text: c.source.title,
      projectId: c.source.projectId || null,
      projectName: c.source.projectName,
      workstreamName: c.source.workstreamName ?? null,
      rationale: rationaleLine(label, c.signals, ph),
      planReasonLabel: label,
      isAnchor: index === 0,
    }
  })

  const anchor = picked[0]
  const intervention = anchor ? buildIntervention(anchor, todayIntent.rawText) : undefined
  const tensionCallouts: string[] = []
  if (intervention?.hasIntervention && intervention.message) {
    tensionCallouts.push(intervention.message)
  }

  const planSummaryLines =
    picked.length > 0 &&
    proposedActions.length > 0 &&
    hasBriefBackedPlan(picked, projectById)
      ? [
          "Based on deadline and priorities, these are today's tasks.",
          'These tasks move the project toward defined success criteria.',
          'Lower priority work has been deferred.',
        ]
      : undefined

  return {
    proposedActions,
    tensionCallouts,
    anchorProjectId: proposedActions[0]?.projectId ?? null,
    anchorRationale: proposedActions[0]?.rationale ?? 'Top-ranked task for today',
    intervention,
    totalCandidatesEvaluated: candidates.length,
    planSummaryLines,
  }
}

export function runDeterministicPlanner(args: {
  projects: Project[]
  actions: Action[]
  todayIntent: TodayIntentInput
  todayLocalDay: string
  now: Date
}): DeterministicGenerationResult {
  const base = {
    proposedActions: [] as DeterministicProposedAction[],
    tensionCallouts: [] as string[],
    anchorProjectId: null as string | null,
    anchorRationale: 'No open actionable tasks',
    intervention: { hasIntervention: false } as PlanInterventionSummary,
    totalCandidatesEvaluated: 0,
  }

  let out =
    runPlanningPass({ ...args, strictVerb: false }) ??
    runPlanningPass({ ...args, strictVerb: true })

  if (!out) {
    return {
      ...base,
      tensionCallouts: [
        'No actionable tasks passed validation. Use clear task titles with a verb (e.g. “Fix failing test for X”).',
      ],
    }
  }

  return out
}
