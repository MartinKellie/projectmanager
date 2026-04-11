import {
  actionsCollection,
  aiEventsCollection,
  businessesCollection,
  contactsCollection,
  dailyIntentCollection,
  dailyPlanCollection,
  dailyPlanRecordCollection,
  deleteDocument,
  getDocument,
  getDocuments,
  projectConfidenceHistoryCollection,
  projectsCollection,
  timeLogsCollection,
  usersCollection,
  where,
} from '@/lib/storage/firestore'
import type { DocumentData } from '@/types/database'
import type { ActionResponse } from '@/types/actions'

const SHARED_OWNER_ID = 'shared'

const USER_SCOPED_COLLECTIONS = [
  businessesCollection,
  contactsCollection,
  projectsCollection,
  actionsCollection,
  timeLogsCollection,
  dailyIntentCollection,
  dailyPlanCollection,
  dailyPlanRecordCollection,
  aiEventsCollection,
] as const

async function deleteUserScopedDocuments(userId: string, collectionName: string): Promise<void> {
  const docs = await getDocuments<DocumentData>(collectionName, [where('userId', '==', userId)])
  await Promise.all(docs.map((doc) => deleteDocument(collectionName, doc.id)))
}

async function deleteProjectConfidenceHistoryForUserProjects(userId: string): Promise<void> {
  const projects = await getDocuments<DocumentData>(projectsCollection, [where('userId', '==', userId)])
  for (const project of projects) {
    const historyRows = await getDocuments<DocumentData>(projectConfidenceHistoryCollection, [
      where('projectId', '==', project.id),
    ])
    await Promise.all(
      historyRows.map((row) => deleteDocument(projectConfidenceHistoryCollection, row.id))
    )
  }
}

export async function resetUserData(userId: string): Promise<ActionResponse<void>> {
  try {
    // Dataset is intentionally shared across authenticated sessions.
    const ownerId = userId === SHARED_OWNER_ID ? userId : SHARED_OWNER_ID

    for (const collectionName of USER_SCOPED_COLLECTIONS) {
      await deleteUserScopedDocuments(ownerId, collectionName)
    }
    await deleteProjectConfidenceHistoryForUserProjects(ownerId)

    const sharedUserDoc = await getDocument<DocumentData>(usersCollection, SHARED_OWNER_ID)
    if (sharedUserDoc) await deleteDocument(usersCollection, SHARED_OWNER_ID)

    return { success: true, data: undefined }
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to reset user data',
    }
  }
}
