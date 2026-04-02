import {
  actionsCollection,
  createDocument,
  dailyPlanRecordCollection,
  dateToTimestamp,
  getDocument,
  getDocuments,
  updateDocument,
  where,
} from '@/lib/storage/firestore'
import { FOCUS_ACTIONS_MAX } from '@/lib/today-focus-partition'
import { getTodayDateString } from '@/lib/utils/date'
import type { Action, DailyPlanRecord } from '@/types/database'
import type { ActionResponse } from '@/types/actions'

const DAILY_PLAN_RECORD_HISTORY_MAX = 50

function getTodayPlanRecordId(userId: string): string {
  return `${userId}_${getTodayDateString()}`
}

function isPlanRecordStatus(value: unknown): value is DailyPlanRecord['status'] {
  return value === 'draft' || value === 'skipped' || value === 'approved'
}

function normalizePlanRecordStatus(value: unknown): DailyPlanRecord['status'] {
  return isPlanRecordStatus(value) ? value : 'draft'
}

function normalizePlanRecordVersion(value: unknown): number {
  if (typeof value !== 'number') return 1
  if (!Number.isFinite(value)) return 1
  if (value < 1) return 1
  return Math.floor(value)
}

function normalizePlanRecord(record: DailyPlanRecord): DailyPlanRecord {
  const plannerContextValue = (record as unknown as { plannerContext?: unknown }).plannerContext
  const plannerContext =
    typeof plannerContextValue === 'string' && plannerContextValue.trim()
      ? {
          summary: plannerContextValue.trim(),
          inputSignals: [],
          planningFactors: [],
          selectionBasis: [],
          generationMeta: {
            source: 'manual' as const,
            generatedAt: dateToTimestamp(new Date()),
          },
        }
      : (plannerContextValue as DailyPlanRecord['plannerContext'] | null) ?? null

  return {
    ...record,
    status: normalizePlanRecordStatus((record as unknown as { status?: unknown }).status),
    version: normalizePlanRecordVersion((record as unknown as { version?: unknown }).version),
    plannerContext,
    history: Array.isArray((record as unknown as { history?: unknown }).history)
      ? ((record as unknown as { history: DailyPlanRecord['history'] }).history || [])
      : [],
  }
}

function getNextPlanRecordVersion(record: DailyPlanRecord): number {
  return normalizePlanRecordVersion(record.version) + 1
}

function appendPlanRecordHistory(
  record: DailyPlanRecord,
  event: DailyPlanRecord['history'][number]
): DailyPlanRecord['history'] {
  const next = [...record.history, event]
  if (next.length <= DAILY_PLAN_RECORD_HISTORY_MAX) return next
  return next.slice(next.length - DAILY_PLAN_RECORD_HISTORY_MAX)
}

async function getOrSyncTodayPlanRecord(
  userId: string
): Promise<ActionResponse<DailyPlanRecord>> {
  const docId = getTodayPlanRecordId(userId)
  const existing = await getDocument<DailyPlanRecord>(dailyPlanRecordCollection, docId)
  if (existing) return { success: true, data: normalizePlanRecord(existing) }
  return syncTodayPlanRecordFromActions(userId)
}

function splitActionIds(actions: Action[]): {
  focusActionIds: string[]
  queuedActionIds: string[]
} {
  const sorted = [...actions].sort((a, b) => a.orderIndex - b.orderIndex)
  return {
    focusActionIds: sorted.slice(0, FOCUS_ACTIONS_MAX).map((action) => action.id),
    queuedActionIds: sorted.slice(FOCUS_ACTIONS_MAX).map((action) => action.id),
  }
}

function splitOrderedActionIds(actionIds: string[]): {
  focusActionIds: string[]
  queuedActionIds: string[]
} {
  return {
    focusActionIds: actionIds.slice(0, FOCUS_ACTIONS_MAX),
    queuedActionIds: actionIds.slice(FOCUS_ACTIONS_MAX),
  }
}

export async function getTodayPlanRecord(
  userId: string
): Promise<ActionResponse<DailyPlanRecord | null>> {
  try {
    const record = await getDocument<DailyPlanRecord>(
      dailyPlanRecordCollection,
      getTodayPlanRecordId(userId)
    )
    if (!record) return { success: true, data: null }
    return { success: true, data: normalizePlanRecord(record) }
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to fetch daily plan record',
    }
  }
}

export async function isTodayPlanRecordApproved(
  userId: string
): Promise<ActionResponse<boolean>> {
  try {
    const record = await getDocument<DailyPlanRecord>(
      dailyPlanRecordCollection,
      getTodayPlanRecordId(userId)
    )
    if (!record) return { success: true, data: false }
    const status = normalizePlanRecordStatus((record as unknown as { status?: unknown }).status)
    return { success: true, data: status === 'approved' }
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to inspect daily plan record state',
    }
  }
}

export async function upsertTodayPlanRecordDraftFromIntent(
  userId: string,
  intent: string | null
): Promise<ActionResponse<void>> {
  try {
    const docId = getTodayPlanRecordId(userId)
    const now = dateToTimestamp(new Date())
    const existingRaw = await getDocument<DailyPlanRecord>(dailyPlanRecordCollection, docId)
    const existing = existingRaw ? normalizePlanRecord(existingRaw) : null

    if (existing) {
      const currentStatus = normalizePlanRecordStatus(
        (existing as unknown as { status?: unknown }).status
      )

      if (currentStatus === 'approved') return { success: true, data: undefined }

      await updateDocument(dailyPlanRecordCollection, docId, {
        status: 'draft',
        intent,
        plannerContext: null,
        addedTodayActionIds: [],
        history:
          existing.intent !== intent || existing.status !== 'draft'
            ? appendPlanRecordHistory(existing, {
                at: now,
                type: existing.status === 'draft' ? 'draft_updated' : 'draft_created',
                note: 'Draft updated from daily intent.',
              })
            : existing.history,
        version: getNextPlanRecordVersion(existing),
        updatedAt: now,
      })
      return { success: true, data: undefined }
    }

    const record: Omit<DailyPlanRecord, 'id'> = {
      userId,
      version: 1,
      status: 'draft',
      intent,
      plannerContext: null,
      history: [
        {
          at: now,
          type: 'draft_created',
          note: 'Draft created from daily intent.',
        },
      ],
      focusActionIds: [],
      queuedActionIds: [],
      addedTodayActionIds: [],
      createdAt: now,
      updatedAt: now,
    }

    await createDocument<DailyPlanRecord>(dailyPlanRecordCollection, record, docId)
    return { success: true, data: undefined }
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to upsert daily plan record draft',
    }
  }
}

export async function setTodayPlanRecordSkipped(
  userId: string,
  intent: string | null
): Promise<ActionResponse<void>> {
  try {
    const docId = getTodayPlanRecordId(userId)
    const now = dateToTimestamp(new Date())
    const existingRaw = await getDocument<DailyPlanRecord>(dailyPlanRecordCollection, docId)
    const existing = existingRaw ? normalizePlanRecord(existingRaw) : null

    if (existing) {
      const currentStatus = normalizePlanRecordStatus(
        (existing as unknown as { status?: unknown }).status
      )

      if (currentStatus === 'approved') return { success: true, data: undefined }

      await updateDocument(dailyPlanRecordCollection, docId, {
        status: 'skipped',
        intent,
        plannerContext: null,
        addedTodayActionIds: [],
        history:
          existing.status !== 'skipped'
            ? appendPlanRecordHistory(existing, {
                at: now,
                type: 'skipped',
                note: 'User skipped planning for the day.',
              })
            : existing.history,
        version: getNextPlanRecordVersion(existing),
        updatedAt: now,
      })
      return { success: true, data: undefined }
    }

    const record: Omit<DailyPlanRecord, 'id'> = {
      userId,
      version: 1,
      status: 'skipped',
      intent,
      plannerContext: null,
      history: [
        {
          at: now,
          type: 'skipped',
          note: 'User skipped planning for the day.',
        },
      ],
      focusActionIds: [],
      queuedActionIds: [],
      addedTodayActionIds: [],
      createdAt: now,
      updatedAt: now,
    }

    await createDocument<DailyPlanRecord>(dailyPlanRecordCollection, record, docId)
    return { success: true, data: undefined }
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to set daily plan record as skipped',
    }
  }
}

export async function approveTodayPlanRecord(
  userId: string,
  approval: {
    intent: string | null
    plannerContext: DailyPlanRecord['plannerContext']
    approvedActionIds: string[]
  },
  expectedVersion?: number
): Promise<ActionResponse<void>> {
  try {
    const recordResult = await getOrSyncTodayPlanRecord(userId)
    if (!recordResult.success) return { success: false, error: recordResult.error }
    const existing = recordResult.data

    if (expectedVersion && existing.version !== expectedVersion) {
      return { success: false, error: 'stale_write_conflict' }
    }

    const docId = getTodayPlanRecordId(userId)
    const now = dateToTimestamp(new Date())
    const { focusActionIds, queuedActionIds } = splitOrderedActionIds(approval.approvedActionIds)

    await updateDocument(dailyPlanRecordCollection, docId, {
      status: 'approved',
      intent: approval.intent,
      plannerContext: approval.plannerContext,
      approvedAt: existing.approvedAt ?? now,
      focusActionIds,
      queuedActionIds,
      addedTodayActionIds: approval.approvedActionIds,
      initialPlanSnapshot: existing.initialPlanSnapshot ?? {
        intent: approval.intent,
        plannerContext: approval.plannerContext,
        focusActionIds,
        queuedActionIds,
        approvedAt: existing.approvedAt ?? now,
      },
      history: appendPlanRecordHistory(existing, {
        at: now,
        type: 'approved',
        note: `Plan approved with ${approval.approvedActionIds.length} action(s).`,
      }),
      version: getNextPlanRecordVersion(existing),
      updatedAt: now,
    })

    return { success: true, data: undefined }
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to approve daily plan record',
    }
  }
}

export async function syncTodayPlanRecordFromActions(
  userId: string
): Promise<ActionResponse<DailyPlanRecord>> {
  try {
    const actions = await getDocuments<Action>(actionsCollection, [
      where('userId', '==', userId),
      where('surfacedToday', '==', true),
      where('status', '==', 'active'),
    ])

    const docId = getTodayPlanRecordId(userId)
    const now = dateToTimestamp(new Date())
    const existingRaw = await getDocument<DailyPlanRecord>(dailyPlanRecordCollection, docId)
    const existing = existingRaw ? normalizePlanRecord(existingRaw) : null
    const { focusActionIds, queuedActionIds } = splitActionIds(actions)

    if (existing) {
      const updates: Partial<DailyPlanRecord> = {
        status: 'approved',
        focusActionIds,
        queuedActionIds,
        version: getNextPlanRecordVersion(existing),
        updatedAt: now,
      }
      await updateDocument(dailyPlanRecordCollection, docId, updates)
      return {
        success: true,
        data: {
          ...existing,
          ...updates,
        },
      }
    }

    const record: Omit<DailyPlanRecord, 'id'> = {
      userId,
      version: 1,
      status: 'approved',
      intent: null,
      plannerContext: null,
      history: [],
      focusActionIds,
      queuedActionIds,
      addedTodayActionIds: [],
      createdAt: now,
      updatedAt: now,
    }

    await createDocument<DailyPlanRecord>(dailyPlanRecordCollection, record, docId)
    return {
      success: true,
      data: {
        id: docId,
        ...record,
      },
    }
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to sync daily plan record',
    }
  }
}

export async function promoteQueuedAfterCompletion(
  userId: string,
  completedActionId: string
): Promise<ActionResponse<void>> {
  try {
    const docId = getTodayPlanRecordId(userId)
    const existingRaw = await getDocument<DailyPlanRecord>(dailyPlanRecordCollection, docId)
    const existing = existingRaw ? normalizePlanRecord(existingRaw) : null
    if (!existing) {
      const syncResult = await syncTodayPlanRecordFromActions(userId)
      if (!syncResult.success) return { success: false, error: syncResult.error }
      return { success: true, data: undefined }
    }

    const nextFocus = existing.focusActionIds.filter((id) => id !== completedActionId)
    const nextQueue = existing.queuedActionIds.filter((id) => id !== completedActionId)

    while (nextFocus.length < FOCUS_ACTIONS_MAX && nextQueue.length > 0) {
      const promoted = nextQueue.shift()
      if (promoted) nextFocus.push(promoted)
    }

    await updateDocument(dailyPlanRecordCollection, docId, {
      status: 'approved',
      focusActionIds: nextFocus,
      queuedActionIds: nextQueue,
      addedTodayActionIds: (existing.addedTodayActionIds || []).filter(
        (id) => id !== completedActionId
      ),
      version: getNextPlanRecordVersion(existing),
      updatedAt: dateToTimestamp(new Date()),
    })

    return { success: true, data: undefined }
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to promote queued action',
    }
  }
}

export async function moveActionWithinTodayPlan(
  userId: string,
  actionId: string,
  list: 'focus' | 'queue',
  direction: 'up' | 'down',
  expectedVersion?: number
): Promise<ActionResponse<void>> {
  try {
    const recordResult = await getOrSyncTodayPlanRecord(userId)
    if (!recordResult.success) return { success: false, error: recordResult.error }
    const record = recordResult.data
    if (expectedVersion && record.version !== expectedVersion) {
      return { success: false, error: 'stale_write_conflict' }
    }
    const nextFocus = [...record.focusActionIds]
    const nextQueue = [...record.queuedActionIds]
    const target = list === 'focus' ? nextFocus : nextQueue
    const index = target.findIndex((id) => id === actionId)
    if (index < 0) return { success: true, data: undefined }

    const swapWith = direction === 'up' ? index - 1 : index + 1
    if (swapWith < 0 || swapWith >= target.length) return { success: true, data: undefined }

    const current = target[index]
    target[index] = target[swapWith]
    target[swapWith] = current

    await updateDocument(dailyPlanRecordCollection, getTodayPlanRecordId(userId), {
      status: 'approved',
      focusActionIds: nextFocus,
      queuedActionIds: nextQueue,
      version: getNextPlanRecordVersion(record),
      updatedAt: dateToTimestamp(new Date()),
    })

    return { success: true, data: undefined }
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to move action',
    }
  }
}

export async function reorderActionWithinTodayPlan(
  userId: string,
  list: 'focus' | 'queue',
  sourceActionId: string,
  targetActionId: string,
  expectedVersion?: number
): Promise<ActionResponse<void>> {
  try {
    const recordResult = await getOrSyncTodayPlanRecord(userId)
    if (!recordResult.success) return { success: false, error: recordResult.error }
    const record = recordResult.data
    if (expectedVersion && record.version !== expectedVersion) {
      return { success: false, error: 'stale_write_conflict' }
    }

    const nextFocus = [...record.focusActionIds]
    const nextQueue = [...record.queuedActionIds]
    const targetList = list === 'focus' ? nextFocus : nextQueue

    const fromIndex = targetList.indexOf(sourceActionId)
    const toIndex = targetList.indexOf(targetActionId)
    if (fromIndex < 0 || toIndex < 0 || fromIndex === toIndex) {
      return { success: true, data: undefined }
    }

    const [moved] = targetList.splice(fromIndex, 1)
    targetList.splice(toIndex, 0, moved)

    await updateDocument(dailyPlanRecordCollection, getTodayPlanRecordId(userId), {
      status: 'approved',
      focusActionIds: nextFocus,
      queuedActionIds: nextQueue,
      version: getNextPlanRecordVersion(record),
      updatedAt: dateToTimestamp(new Date()),
    })

    return { success: true, data: undefined }
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to reorder action',
    }
  }
}

export async function moveActionAcrossTodayPlanLists(
  userId: string,
  actionId: string,
  from: 'focus' | 'queue',
  expectedVersion?: number
): Promise<ActionResponse<void>> {
  try {
    const recordResult = await getOrSyncTodayPlanRecord(userId)
    if (!recordResult.success) return { success: false, error: recordResult.error }
    const record = recordResult.data
    if (expectedVersion && record.version !== expectedVersion) {
      return { success: false, error: 'stale_write_conflict' }
    }
    const nextFocus = [...record.focusActionIds]
    const nextQueue = [...record.queuedActionIds]

    if (from === 'focus') {
      const index = nextFocus.findIndex((id) => id === actionId)
      if (index < 0) return { success: true, data: undefined }
      nextFocus.splice(index, 1)
      nextQueue.unshift(actionId)
      if (nextQueue.length > 0 && nextFocus.length < FOCUS_ACTIONS_MAX) {
        const promoted = nextQueue.shift()
        if (promoted) nextFocus.push(promoted)
      }
    } else {
      const index = nextQueue.findIndex((id) => id === actionId)
      if (index < 0) return { success: true, data: undefined }
      nextQueue.splice(index, 1)
      nextFocus.push(actionId)
      while (nextFocus.length > FOCUS_ACTIONS_MAX) {
        const overflow = nextFocus.pop()
        if (overflow) nextQueue.unshift(overflow)
      }
    }

    await updateDocument(dailyPlanRecordCollection, getTodayPlanRecordId(userId), {
      status: 'approved',
      focusActionIds: nextFocus,
      queuedActionIds: nextQueue,
      version: getNextPlanRecordVersion(record),
      updatedAt: dateToTimestamp(new Date()),
    })

    return { success: true, data: undefined }
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to move action between lists',
    }
  }
}

