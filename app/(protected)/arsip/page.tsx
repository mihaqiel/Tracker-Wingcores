import { createClient } from '@/lib/supabase/server'
import { ArsipClient } from '@/components/arsip/arsip-client'
import type { PeriodWithGuild, ArsipStat, ArsipClaim } from '@/lib/types'

interface ArsipPageProps {
  searchParams: { guild?: string; week?: string }
}

export default async function ArsipPage({ searchParams }: ArsipPageProps) {
  const supabase = createClient()

  let query = supabase
    .from('periods')
    .select('*, guilds(id, name, notes, created_at)')
    .eq('is_archived', true)
    .order('week_number', { ascending: false })
    .order('period_number')

  if (searchParams.guild) {
    query = query.eq('guild_id', searchParams.guild)
  }
  if (searchParams.week) {
    query = query.eq('week_number', parseInt(searchParams.week, 10))
  }

  // Stage 1 — parallel: filtered periods + global stats + guilds + week numbers
  const [
    { data: periods },
    { data: allClaimStats },
    { count: archivedPeriodCount },
    { data: guilds },
    { data: allArchivedWeeks },
  ] = await Promise.all([
    query,
    supabase.from('wc_claims').select('wc_amount, is_claimed'),
    supabase.from('periods').select('id', { count: 'exact', head: true }).eq('is_archived', true),
    supabase.from('guilds').select('id, name').order('name'),
    supabase
      .from('periods')
      .select('week_number')
      .eq('is_archived', true)
      .order('week_number', { ascending: false }),
  ])

  const archivedPeriods = (periods ?? []) as PeriodWithGuild[]
  const periodIds = archivedPeriods.map((p) => p.id)

  // Stage 2 — bulk fetch all per-period data at once (eliminates N+1)
  const [{ data: allEntries }, { data: allParticipants }, { data: allClaims }] =
    await Promise.all([
      periodIds.length > 0
        ? supabase
            .from('account_entries')
            .select('period_id, wc_value, has_wing')
            .in('period_id', periodIds)
        : Promise.resolve({ data: [] as { period_id: string; wc_value: number; has_wing: boolean }[] }),
      periodIds.length > 0
        ? supabase
            .from('participants')
            .select('period_id, id, name')
            .in('period_id', periodIds)
        : Promise.resolve({ data: [] as { period_id: string; id: string; name: string }[] }),
      periodIds.length > 0
        ? supabase
            .from('wc_claims')
            .select('period_id, id, wc_amount, is_claimed, participants(name)')
            .in('period_id', periodIds)
        : Promise.resolve({ data: [] as { period_id: string; id: string; wc_amount: number; is_claimed: boolean; participants: unknown }[] }),
    ])

  // Stage 3 — group by period_id in JS (zero extra queries)
  type EntryRow = { wc_value: number; has_wing: boolean }
  type ParticipantRow = { id: string; name: string }
  type ClaimRow = { period_id: string; id: string; wc_amount: number; is_claimed: boolean; participants: unknown }

  const entriesByPeriod: Record<string, EntryRow[]> = {}
  for (const e of (allEntries ?? []) as (EntryRow & { period_id: string })[]) {
    if (!entriesByPeriod[e.period_id]) entriesByPeriod[e.period_id] = []
    entriesByPeriod[e.period_id].push({ wc_value: e.wc_value, has_wing: e.has_wing })
  }

  const participantsByPeriod: Record<string, ParticipantRow[]> = {}
  for (const p of (allParticipants ?? []) as (ParticipantRow & { period_id: string })[]) {
    if (!participantsByPeriod[p.period_id]) participantsByPeriod[p.period_id] = []
    participantsByPeriod[p.period_id].push({ id: p.id, name: p.name })
  }

  const claimsByPeriod: Record<string, ArsipClaim[]> = {}
  for (const c of (allClaims ?? []) as ClaimRow[]) {
    if (!claimsByPeriod[c.period_id]) claimsByPeriod[c.period_id] = []
    claimsByPeriod[c.period_id].push({
      id: c.id,
      wc_amount: c.wc_amount,
      is_claimed: c.is_claimed,
      participants: c.participants as { name: string } | null,
    })
  }

  const stats: ArsipStat[] = archivedPeriods.map((period) => {
    const entries = entriesByPeriod[period.id] ?? []
    const participants = participantsByPeriod[period.id] ?? []
    const claims = claimsByPeriod[period.id] ?? []
    const totalWc = entries.reduce((s, e) => s + e.wc_value, 0)
    const totalWing = entries.filter((e) => e.has_wing).length
    const participantCount = participants.length
    const share = participantCount > 0 ? Math.floor(totalWc / participantCount) : 0
    return { period, totalWc, totalWing, participantCount, share, claims }
  })

  // Distinct week numbers (descending)
  const weekNumbers: number[] = Array.from(
    new Set((allArchivedWeeks ?? []).map((p) => p.week_number))
  ).sort((a, b) => b - a)

  // Global stats
  const totalDistributed = (allClaimStats ?? []).reduce((s, c) => s + c.wc_amount, 0)
  const totalClaimed = (allClaimStats ?? [])
    .filter((c) => c.is_claimed)
    .reduce((s, c) => s + c.wc_amount, 0)
  const totalUnclaimed = totalDistributed - totalClaimed

  const globalStats = {
    archivedPeriodCount: archivedPeriodCount ?? 0,
    totalDistributed,
    totalClaimed,
    totalUnclaimed,
  }

  return (
    <div className="flex-1 overflow-hidden">
      <ArsipClient
        stats={stats}
        guilds={guilds ?? []}
        weekNumbers={weekNumbers}
        globalStats={globalStats}
        selectedGuild={searchParams.guild ?? null}
        selectedWeek={searchParams.week ? parseInt(searchParams.week, 10) : null}
      />
    </div>
  )
}
