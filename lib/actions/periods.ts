'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'

function makeScheduleLabel(weekNumber: number, periodNumber: 1 | 2): string {
  const schedule = periodNumber === 1 ? 'Rabu–Jum' : 'Sab–Sen'
  return `W${weekNumber} P${periodNumber} (${schedule})`
}

export async function createPeriod(
  guildId: string,
  weekNumber: number,
  periodNumber: 1 | 2
): Promise<{ id: string } | { error: string }> {
  const supabase = createClient()

  const scheduleLabel = makeScheduleLabel(weekNumber, periodNumber)

  const { data, error } = await supabase
    .from('periods')
    .insert({
      guild_id: guildId,
      week_number: weekNumber,
      period_number: periodNumber,
      schedule_label: scheduleLabel,
    })
    .select('id')
    .single()

  if (error) {
    if (error.code === '23505') {
      return { error: 'Period ini sudah ada untuk guild dan minggu tersebut.' }
    }
    return { error: error.message }
  }

  // Pre-populate account entries from guild roster (all 4 days, WC = 0)
  const { data: members } = await supabase
    .from('guild_members')
    .select('position, name')
    .eq('guild_id', guildId)
    .order('position')

  if (members && members.length > 0) {
    const entries = members.flatMap((m) =>
      ([1, 2, 3, 4] as const).map((day) => ({
        period_id: data.id,
        account_name: m.name,
        day_number: day,
        wc_value: 0,
        has_wing: false,
      }))
    )
    // Best-effort insert — ignore conflicts if entries somehow already exist
    await supabase.from('account_entries').insert(entries)
  }

  revalidatePath('/')
  return { id: data.id }
}

export async function archivePeriod(
  periodId: string
): Promise<{ success: true } | { error: string }> {
  const supabase = createClient()

  // Verify period exists and is not already archived
  const { data: period, error: periodError } = await supabase
    .from('periods')
    .select('id, is_archived')
    .eq('id', periodId)
    .single()

  if (periodError || !period) {
    return { error: 'Period tidak ditemukan.' }
  }
  if (period.is_archived) {
    return { error: 'Period sudah diarsipkan.' }
  }

  // Get total WC from all account entries
  const { data: entries, error: entriesError } = await supabase
    .from('account_entries')
    .select('wc_value')
    .eq('period_id', periodId)

  if (entriesError) {
    return { error: entriesError.message }
  }

  const totalWc = (entries ?? []).reduce((sum, e) => sum + (e.wc_value ?? 0), 0)

  // Get participants
  const { data: participants, error: participantsError } = await supabase
    .from('participants')
    .select('id')
    .eq('period_id', periodId)

  if (participantsError) {
    return { error: participantsError.message }
  }

  if (!participants || participants.length === 0) {
    return { error: 'Tidak ada peserta. Tambahkan peserta sebelum mengarsipkan.' }
  }

  const count = participants.length
  const share = Math.floor(totalWc / count)
  const remainder = totalWc % count

  // Update period: set remainder and mark archived
  const { error: updateError } = await supabase
    .from('periods')
    .update({ wc_remainder: remainder, is_archived: true })
    .eq('id', periodId)

  if (updateError) {
    return { error: updateError.message }
  }

  // Insert one wc_claim per participant
  const claims = participants.map((p) => ({
    participant_id: p.id,
    period_id: periodId,
    wc_amount: share,
    is_claimed: false,
  }))

  const { error: claimsError } = await supabase.from('wc_claims').insert(claims)

  if (claimsError) {
    return { error: claimsError.message }
  }

  revalidatePath('/')
  revalidatePath('/claims')
  revalidatePath('/rekap')
  revalidatePath('/arsip')
  revalidatePath('/input')
  return { success: true }
}

export async function updatePeriodNotes(
  periodId: string,
  notes: string
): Promise<{ success: true } | { error: string }> {
  const supabase = createClient()

  const { error } = await supabase
    .from('periods')
    .update({ notes: notes.trim() || null })
    .eq('id', periodId)

  if (error) return { error: error.message }

  revalidatePath('/arsip')
  return { success: true }
}

export async function unarchivePeriod(
  periodId: string
): Promise<{ success: true } | { error: string }> {
  const supabase = createClient()

  const { data: period, error: pErr } = await supabase
    .from('periods')
    .select('id, is_archived')
    .eq('id', periodId)
    .single()

  if (pErr || !period) return { error: 'Period tidak ditemukan.' }
  if (!period.is_archived) return { error: 'Period belum diarsipkan.' }

  // Delete claims first (they reference participants which reference this period)
  const { error: deleteErr } = await supabase
    .from('wc_claims')
    .delete()
    .eq('period_id', periodId)

  if (deleteErr) return { error: deleteErr.message }

  const { error: updateErr } = await supabase
    .from('periods')
    .update({ is_archived: false, wc_remainder: null })
    .eq('id', periodId)

  if (updateErr) return { error: updateErr.message }

  revalidatePath('/arsip')
  revalidatePath('/claims')
  revalidatePath('/input')
  revalidatePath('/')
  return { success: true }
}
