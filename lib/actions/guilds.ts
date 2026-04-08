'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'

export async function createGuild(
  name: string
): Promise<{ id: string } | { error: string }> {
  const supabase = createClient()

  const trimmed = name.trim()
  if (!trimmed) return { error: 'Nama guild tidak boleh kosong.' }

  const { data, error } = await supabase
    .from('guilds')
    .insert({ name: trimmed })
    .select('id')
    .single()

  if (error) {
    if (error.code === '23505') return { error: 'Guild dengan nama ini sudah ada.' }
    return { error: error.message }
  }

  revalidatePath('/input')
  return { id: data.id }
}

export async function updateGuild(
  id: string,
  name: string
): Promise<{ success: true } | { error: string }> {
  const supabase = createClient()

  const trimmed = name.trim()
  if (!trimmed) return { error: 'Nama guild tidak boleh kosong.' }

  const { error } = await supabase
    .from('guilds')
    .update({ name: trimmed })
    .eq('id', id)

  if (error) return { error: error.message }

  revalidatePath('/input')
  revalidatePath('/dashboard')
  revalidatePath('/rekap')
  return { success: true }
}

export async function deleteGuild(
  id: string
): Promise<{ success: true } | { error: string }> {
  const supabase = createClient()

  // periods.guild_id has no ON DELETE CASCADE, so manually cascade:
  // 1. Fetch all period IDs for this guild
  const { data: periodRows } = await supabase
    .from('periods')
    .select('id')
    .eq('guild_id', id)

  const periodIds = (periodRows ?? []).map((p) => p.id)

  // 2. Delete periods → cascades to account_entries, participants → wc_claims, account_notes
  if (periodIds.length > 0) {
    const { error: periodsErr } = await supabase
      .from('periods')
      .delete()
      .in('id', periodIds)
    if (periodsErr) return { error: periodsErr.message }
  }

  // 3. Delete guild members
  await supabase.from('guild_members').delete().eq('guild_id', id)

  // 4. Delete guild
  const { error } = await supabase.from('guilds').delete().eq('id', id)
  if (error) return { error: error.message }

  revalidatePath('/guilds')
  revalidatePath('/input')
  revalidatePath('/dashboard')
  revalidatePath('/rekap')
  revalidatePath('/claims')
  return { success: true }
}

export async function updateGuildNotes(
  id: string,
  notes: string
): Promise<{ success: true } | { error: string }> {
  const supabase = createClient()

  const { error } = await supabase
    .from('guilds')
    .update({ notes: notes.trim() || null })
    .eq('id', id)

  if (error) return { error: error.message }

  revalidatePath('/guilds')
  return { success: true }
}
