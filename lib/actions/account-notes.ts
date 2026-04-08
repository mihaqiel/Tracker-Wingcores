'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'

export async function upsertAccountNote(
  periodId: string,
  accountName: string,
  notes: string
): Promise<{ success: true } | { error: string }> {
  const trimmedName = accountName.trim()
  if (!trimmedName) return { error: 'Nama akun tidak boleh kosong.' }

  const supabase = createClient()

  const { error } = await supabase.from('account_notes').upsert(
    {
      period_id: periodId,
      account_name: trimmedName,
      notes: notes.trim(),
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'period_id,account_name' }
  )

  if (error) return { error: error.message }
  revalidatePath('/input')
  return { success: true }
}
