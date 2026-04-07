'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/lib/supabase/server'

/**
 * Upsert the full roster for a guild.
 * members array may be sparse — only non-empty names are saved.
 * Positions not in the array are left unchanged.
 */
export async function saveGuildMembers(
  guildId: string,
  members: { position: number; name: string }[]
): Promise<{ success: true } | { error: string }> {
  const supabase = createClient()

  const filtered = members.filter((m) => m.name.trim())
  if (filtered.length === 0) return { success: true }

  const rows = filtered.map((m) => ({
    guild_id: guildId,
    position: m.position,
    name: m.name.trim(),
  }))

  const { error } = await supabase
    .from('guild_members')
    .upsert(rows, { onConflict: 'guild_id,position' })

  if (error) return { error: error.message }

  revalidatePath('/input')
  return { success: true }
}

/**
 * Sync guild roster from an ordered list of account names (from entry table Day 1).
 * Replaces entire roster for the guild.
 * Empty strings are skipped (those positions are deleted).
 */
export async function syncRosterFromEntries(
  guildId: string,
  names: string[]
): Promise<{ success: true } | { error: string }> {
  const supabase = createClient()

  // Delete existing roster for this guild
  const { error: deleteError } = await supabase
    .from('guild_members')
    .delete()
    .eq('guild_id', guildId)

  if (deleteError) return { error: deleteError.message }

  // Insert non-empty names with their positions
  const rows = names
    .map((name, i) => ({ guild_id: guildId, position: i + 1, name: name.trim() }))
    .filter((r) => r.name)

  if (rows.length === 0) return { success: true }

  const { error: insertError } = await supabase.from('guild_members').insert(rows)

  if (insertError) return { error: insertError.message }

  revalidatePath('/input')
  return { success: true }
}
