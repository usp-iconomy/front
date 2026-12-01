'use server'

import { revalidatePath } from 'next/cache'
import {
  getIntentStatus,
  sendCirculation as sendCirculationSource,
  type IntentStatus,
} from './source'

export async function sendCirculationAction(payload: {
  toMemberEmail: string
  amount: number
  message: string
}): Promise<{ intentId: string }> {
  const result = await sendCirculationSource(payload)
  return { intentId: result.intentId }
}

export async function getIntentStatusAction(intentId: string): Promise<IntentStatus> {
  const status = await getIntentStatus(intentId)
  // Once the indexer has it, the feed and the balance both changed.
  if (status.status === 'confirmed') {
    revalidatePath('/circulation')
    revalidatePath('/profile')
  }
  return status
}
