'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'

export async function toggleClaim(
  claimId: string,
  isClaimed: boolean
): Promise<{ success: true } | { error: string }> {
  const supabase = createClient()

  const { error } = await supabase
    .from('wc_claims')
    .update({
      is_claimed: isClaimed,
      claimed_at: isClaimed ? new Date().toISOString() : null,
    })
    .eq('id', claimId)

  if (error) return { error: error.message }

  revalidatePath('/claims')
  revalidatePath('/')
  return { success: true }
}

export async function claimAllByName(
  participantName: string
): Promise<{ claimedCount: number } | { error: string }> {
  const supabase = createClient()

  // Find all participant IDs with this name across all periods
  const { data: participants, error: pErr } = await supabase
    .from('participants')
    .select('id')
    .eq('name', participantName)

  if (pErr) return { error: pErr.message }
  if (!participants || participants.length === 0) return { claimedCount: 0 }

  const participantIds = participants.map((p) => p.id)
  const now = new Date().toISOString()

  const { data: updated, error: uErr } = await supabase
    .from('wc_claims')
    .update({ is_claimed: true, claimed_at: now })
    .in('participant_id', participantIds)
    .eq('is_claimed', false)
    .select('id')

  if (uErr) return { error: uErr.message }

  revalidatePath('/claims')
  revalidatePath('/')
  return { claimedCount: (updated ?? []).length }
}
