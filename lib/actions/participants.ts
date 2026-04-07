'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'

export async function addParticipant(
  periodId: string,
  name: string
): Promise<{ id: string } | { error: string }> {
  const trimmed = name.trim()
  if (!trimmed) return { error: 'Nama tidak boleh kosong.' }

  const supabase = createClient()

  const { data, error } = await supabase
    .from('participants')
    .insert({ period_id: periodId, name: trimmed })
    .select('id')
    .single()

  if (error) return { error: error.message }

  revalidatePath('/input')
  return { id: data.id }
}

export async function updateParticipant(
  participantId: string,
  name: string
): Promise<{ success: true } | { error: string }> {
  const trimmed = name.trim()
  if (!trimmed) return { error: 'Nama tidak boleh kosong.' }

  const supabase = createClient()

  const { error } = await supabase
    .from('participants')
    .update({ name: trimmed })
    .eq('id', participantId)

  if (error) return { error: error.message }

  revalidatePath('/input')
  return { success: true }
}

export async function removeParticipant(
  participantId: string
): Promise<{ success: true } | { error: string }> {
  const supabase = createClient()

  const { error } = await supabase
    .from('participants')
    .delete()
    .eq('id', participantId)

  if (error) return { error: error.message }

  revalidatePath('/input')
  return { success: true }
}
