import { createClient } from '@/lib/supabase/server'
import { RekapClient } from '@/components/rekap/rekap-client'
import type { ConsistencyRow } from '@/lib/types'

interface RekapPageProps {
  searchParams: Promise<{ week?: string; guild?: string }>
}

export default async function RekapPage({ searchParams }: RekapPageProps) {
  const supabase = createClient()
  const { week, guild: selectedGuildId } = await searchParams

  // Get available week numbers from archived periods
  const { data: allPeriods } = await supabase
    .from('periods')
    .select('week_number')
    .eq('is_archived', true)
    .order('week_number')

  const weekNumbers = Array.from(
    new Set((allPeriods ?? []).map((p) => p.week_number))
  ).sort((a, b) => b - a)

  const selectedWeek = week ? parseInt(week, 10) : (weekNumbers[0] ?? null)

  // Summary rows for selected week
  type SummaryRow = {
    periodId: string
    guildId: string
    guild: string
    label: string
    totalWc: number
    totalWing: number
    participantCount: number
    share: number
    remainder: number
  }
  let summaryRows: SummaryRow[] = []

  // Comparison data: per-member WC per period for a selected guild
  type ComparisonPeriod = { periodId: string; label: string }
  type ComparisonRow = { memberName: string; wcByPeriod: Record<string, number> }
  let comparisonPeriods: ComparisonPeriod[] = []
  let comparisonRows: ComparisonRow[] = []
  let guildsInWeek: { id: string; name: string }[] = []
  let consistencyRows: ConsistencyRow[] = []

  if (selectedWeek !== null) {
    const { data: periods } = await supabase
      .from('periods')
      .select('*, guilds(id, name)')
      .eq('week_number', selectedWeek)
      .eq('is_archived', true)
      .order('period_number')

    // Collect unique guilds for the comparison filter
    const guildMap = new Map<string, string>()
    for (const p of periods ?? []) {
      const g = p.guilds as { id: string; name: string }
      guildMap.set(g.id, g.name)
    }
    guildsInWeek = Array.from(guildMap.entries()).map(([id, name]) => ({ id, name }))

    summaryRows = await Promise.all(
      (periods ?? []).map(async (period) => {
        const [{ data: entries }, { data: participants }] = await Promise.all([
          supabase
            .from('account_entries')
            .select('wc_value, has_wing')
            .eq('period_id', period.id),
          supabase
            .from('participants')
            .select('id')
            .eq('period_id', period.id),
        ])

        const totalWc = (entries ?? []).reduce((s, e) => s + e.wc_value, 0)
        const totalWing = (entries ?? []).filter((e) => e.has_wing).length
        const participantCount = (participants ?? []).length
        const share = participantCount > 0 ? Math.floor(totalWc / participantCount) : 0
        const remainder = participantCount > 0 ? totalWc % participantCount : 0
        const g = period.guilds as { id: string; name: string }

        return {
          periodId: period.id,
          guildId: g.id,
          guild: g.name,
          label: period.schedule_label,
          totalWc,
          totalWing,
          participantCount,
          share,
          remainder: period.wc_remainder ?? remainder,
        }
      })
    )

    // Build comparison data for the selected (or first) guild
    const guildIdForComparison = selectedGuildId ?? guildsInWeek[0]?.id
    if (guildIdForComparison) {
      const guildPeriods = (periods ?? []).filter(
        (p) => (p.guilds as { id: string }).id === guildIdForComparison
      )
      comparisonPeriods = guildPeriods.map((p) => ({
        periodId: p.id,
        label: p.schedule_label,
      }))

      // Fetch guild members (roster order) and entries for each period
      const [{ data: members }, ...entriesResults] = await Promise.all([
        supabase
          .from('guild_members')
          .select('position, name')
          .eq('guild_id', guildIdForComparison)
          .order('position'),
        ...guildPeriods.map((p) =>
          supabase
            .from('account_entries')
            .select('account_name, wc_value')
            .eq('period_id', p.id)
        ),
      ])

      // Build per-period WC map: periodId → { accountName → totalWc }
      const periodWcMap = new Map<string, Map<string, number>>()
      guildPeriods.forEach((p, i) => {
        const periodEntries = entriesResults[i].data ?? []
        const nameMap = new Map<string, number>()
        for (const e of periodEntries) {
          nameMap.set(e.account_name, (nameMap.get(e.account_name) ?? 0) + e.wc_value)
        }
        periodWcMap.set(p.id, nameMap)
      })

      // Rows from guild roster; fall back to union of entry names if no roster
      const rosterNames = (members ?? []).map((m) => m.name)
      const allNames = rosterNames.length > 0
        ? rosterNames
        : Array.from(
            new Set(
              Array.from(periodWcMap.values()).flatMap((m) => Array.from(m.keys()))
            )
          ).sort()

      comparisonRows = allNames.map((name) => ({
        memberName: name,
        wcByPeriod: Object.fromEntries(
          comparisonPeriods.map((cp) => [
            cp.periodId,
            periodWcMap.get(cp.periodId)?.get(name) ?? 0,
          ])
        ),
      }))

      // ── Consistency tab data ──────────────────────────────────────────────
      // All archived periods for this guild (across all weeks)
      const { data: allGuildPeriods } = await supabase
        .from('periods')
        .select('id')
        .eq('guild_id', guildIdForComparison)
        .eq('is_archived', true)

      const allGuildPeriodIds = (allGuildPeriods ?? []).map((p) => p.id)
      const totalPeriodsAvailable = allGuildPeriodIds.length

      if (totalPeriodsAvailable > 0 && rosterNames.length > 0) {
        const [{ data: allParticipants }, { data: allClaims }] = await Promise.all([
          supabase
            .from('participants')
            .select('name, period_id')
            .in('period_id', allGuildPeriodIds),
          supabase
            .from('wc_claims')
            .select('wc_amount, participants!inner(name)')
            .in('period_id', allGuildPeriodIds),
        ])

        // name → Set of period_ids they appeared in
        const nameParticipationMap = new Map<string, Set<string>>()
        for (const p of (allParticipants ?? []) as { name: string; period_id: string }[]) {
          if (!nameParticipationMap.has(p.name)) nameParticipationMap.set(p.name, new Set())
          nameParticipationMap.get(p.name)!.add(p.period_id)
        }

        // name → total WC earned
        const nameWcMap = new Map<string, number>()
        for (const c of (allClaims ?? []) as unknown as { wc_amount: number; participants: { name: string } }[]) {
          const n = c.participants.name
          nameWcMap.set(n, (nameWcMap.get(n) ?? 0) + c.wc_amount)
        }

        consistencyRows = rosterNames.map((name) => {
          const periodsParticipated = nameParticipationMap.get(name)?.size ?? 0
          return {
            memberName: name,
            periodsParticipated,
            periodsAvailable: totalPeriodsAvailable,
            participationPct: Math.round((periodsParticipated / totalPeriodsAvailable) * 100),
            totalWcEarned: nameWcMap.get(name) ?? 0,
          }
        }).sort((a, b) => b.participationPct - a.participationPct)
      }
    }
  }

  return (
    <div className="flex-1 overflow-hidden">
      <RekapClient
        weekNumbers={weekNumbers}
        selectedWeek={selectedWeek}
        summaryRows={summaryRows}
        guildsInWeek={guildsInWeek}
        selectedGuildId={selectedGuildId ?? guildsInWeek[0]?.id ?? null}
        comparisonPeriods={comparisonPeriods}
        comparisonRows={comparisonRows}
        consistencyRows={consistencyRows}
      />
    </div>
  )
}
