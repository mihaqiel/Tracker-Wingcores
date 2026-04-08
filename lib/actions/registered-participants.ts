'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'

export async function createRegisteredParticipant(
  name: string
): Promise<{ success: true; id: string } | { error: string }> {
  const trimmed = name.trim()
  if (!trimmed) return { error: 'Nama tidak boleh kosong.' }

  const supabase = createClient()
  const { data, error } = await supabase
    .from('registered_participants')
    .insert({ name: trimmed })
    .select('id')
    .single()

  if (error) {
    if (error.code === '23505') return { error: 'Nama sudah terdaftar.' }
    return { error: error.message }
  }

  revalidatePath('/peserta')
  revalidatePath('/input')
  return { success: true, id: data.id }
}

export async function updateRegisteredParticipant(
  id: string,
  name: string
): Promise<{ success: true } | { error: string }> {
  const trimmed = name.trim()
  if (!trimmed) return { error: 'Nama tidak boleh kosong.' }

  const supabase = createClient()
  const { error } = await supabase
    .from('registered_participants')
    .update({ name: trimmed })
    .eq('id', id)

  if (error) {
    if (error.code === '23505') return { error: 'Nama sudah terdaftar.' }
    return { error: error.message }
  }

  revalidatePath('/peserta')
  revalidatePath('/input')
  return { success: true }
}

export async function deleteRegisteredParticipant(
  id: string
): Promise<{ success: true } | { error: string }> {
  const supabase = createClient()

  // Fetch name first to check usage in participants table
  const { data: rp } = await supabase
    .from('registered_participants')
    .select('name')
    .eq('id', id)
    .single()

  if (rp) {
    const { count } = await supabase
      .from('participants')
      .select('*', { count: 'exact', head: true })
      .eq('name', rp.name)

    if ((count ?? 0) > 0) {
      return { error: `"${rp.name}" masih digunakan di ${count} period dan tidak dapat dihapus.` }
    }
  }

  const { error } = await supabase
    .from('registered_participants')
    .delete()
    .eq('id', id)

  if (error) return { error: error.message }

  revalidatePath('/peserta')
  revalidatePath('/input')
  return { success: true }
}
