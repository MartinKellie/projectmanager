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
  projectConfidenceHistoryCollection,
] as const

async function deleteUserScopedDocuments(userId: string, collectionName: string): Promise<void> {
  const docs = await getDocuments<DocumentData>(collectionName, [where('userId', '==', userId)])
  await Promise.all(docs.map((doc) => deleteDocument(collectionName, doc.id)))
}

export async function resetUserData(userId: string): Promise<ActionResponse<void>> {
  try {
    for (const collectionName of USER_SCOPED_COLLECTIONS) {
      await deleteUserScopedDocuments(userId, collectionName)
    }

    const userDoc = await getDocument<DocumentData>(usersCollection, userId)
    if (userDoc) await deleteDocument(usersCollection, userId)

    return { success: true, data: undefined }
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Failed to reset user data',
    }
  }
}
