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

export async function fillFromRoster(
  periodId: string,
  guildId: string
): Promise<{ addedCount: number } | { error: string }> {
  const supabase = createClient()

  const [{ data: members, error: mErr }, { data: existing, error: eErr }] = await Promise.all([
    supabase.from('guild_members').select('name').eq('guild_id', guildId).order('position'),
    supabase.from('participants').select('name').eq('period_id', periodId),
  ])

  if (mErr) return { error: mErr.message }
  if (eErr) return { error: eErr.message }

  const existingNames = new Set((existing ?? []).map((p) => p.name))
  const toAdd = (members ?? [])
    .map((m) => m.name.trim())
    .filter((name) => name && !existingNames.has(name))

  if (toAdd.length === 0) return { addedCount: 0 }

  const { error: insertErr } = await supabase
    .from('participants')
    .insert(toAdd.map((name) => ({ period_id: periodId, name })))

  if (insertErr) return { error: insertErr.message }

  revalidatePath('/input')
  return { addedCount: toAdd.length }
}

export async function copyFromPreviousPeriod(
  periodId: string,
  guildId: string
): Promise<{ addedCount: number } | { error: string }> {
  const supabase = createClient()

  const { data: currentPeriod, error: cpErr } = await supabase
    .from('periods')
    .select('created_at')
    .eq('id', periodId)
    .single()

  if (cpErr || !currentPeriod) return { error: 'Period tidak ditemukan.' }

  const { data: prevPeriods, error: ppErr } = await supabase
    .from('periods')
    .select('id')
    .eq('guild_id', guildId)
    .neq('id', periodId)
    .lt('created_at', currentPeriod.created_at)
    .order('created_at', { ascending: false })
    .limit(1)

  if (ppErr) return { error: ppErr.message }
  if (!prevPeriods || prevPeriods.length === 0) {
    return { error: 'Tidak ada period sebelumnya untuk guild ini.' }
  }

  const prevPeriodId = prevPeriods[0].id

  const [{ data: prevParticipants, error: pvErr }, { data: existing, error: eErr }] =
    await Promise.all([
      supabase.from('participants').select('name').eq('period_id', prevPeriodId),
      supabase.from('participants').select('name').eq('period_id', periodId),
    ])

  if (pvErr) return { error: pvErr.message }
  if (eErr) return { error: eErr.message }

  const existingNames = new Set((existing ?? []).map((p) => p.name))
  const toAdd = (prevParticipants ?? [])
    .map((p) => p.name.trim())
    .filter((name) => name && !existingNames.has(name))

  if (toAdd.length === 0) return { addedCount: 0 }

  const { error: insertErr } = await supabase
    .from('participants')
    .insert(toAdd.map((name) => ({ period_id: periodId, name })))

  if (insertErr) return { error: insertErr.message }

  revalidatePath('/input')
  return { addedCount: toAdd.length }
}
