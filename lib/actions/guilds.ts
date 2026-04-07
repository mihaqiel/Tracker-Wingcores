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
