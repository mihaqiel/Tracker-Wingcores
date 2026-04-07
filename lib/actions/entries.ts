'use server'

import { createClient } from '@/lib/supabase/server'

export async function upsertEntry(
  periodId: string,
  accountName: string,
  dayNumber: 1 | 2 | 3 | 4,
  wcValue: number,
  hasWing: boolean
): Promise<{ success: true; id: string } | { error: string }> {
  const trimmedName = accountName.trim()
  if (!trimmedName) return { error: 'Nama akun tidak boleh kosong.' }
  if (wcValue < 0) return { error: 'Nilai WC tidak boleh negatif.' }

  const supabase = createClient()

  const { data, error } = await supabase.from('account_entries').upsert(
    {
      period_id: periodId,
      account_name: trimmedName,
      day_number: dayNumber,
      wc_value: wcValue,
      has_wing: hasWing,
    },
    { onConflict: 'period_id,account_name,day_number' }
  ).select('id').single()

  if (error) return { error: error.message }
  return { success: true, id: data.id }
}

export async function deleteEntry(
  entryId: string
): Promise<{ success: true } | { error: string }> {
  const supabase = createClient()

  const { error } = await supabase
    .from('account_entries')
    .delete()
    .eq('id', entryId)

  if (error) return { error: error.message }
  return { success: true }
}
