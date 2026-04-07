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
