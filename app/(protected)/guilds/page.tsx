import { createClient } from '@/lib/supabase/server'
import { GuildManager } from '@/components/input/guild-manager'
import { StatCard } from '@/components/ui/stat-card'
import { ArrowRight, Users, UserCheck, Calendar, Coins } from 'lucide-react'
import type { GuildMember } from '@/lib/types'

export default async function GuildsPage() {
  const supabase = createClient()

  const [
    { data: guilds },
    { data: allMembers },
    { data: participationRaw },
    { data: allPeriods },
    { data: allClaims },
    { data: allParticipantsRaw },
  ] = await Promise.all([
    supabase.from('guilds').select('*').order('name'),
    supabase.from('guild_members').select('*').order('position'),
    // Join participants → periods to get guild_id per participant entry
    supabase.from('participants').select('name, periods!inner(guild_id)'),
    // All periods (archived + active) for history and WC aggregation
    supabase
      .from('periods')
      .select('id, guild_id, schedule_label, is_archived, created_at')
      .order('created_at', { ascending: false }),
    // WC claims for per-guild and per-period totals
    supabase.from('wc_claims').select('period_id, wc_amount'),
    // Participant counts per period
    supabase.from('participants').select('period_id'),
  ])

  // ── membersByGuild ─────────────────────────────────────────────
  const membersByGuild: Record<string, GuildMember[]> = {}
  for (const m of (allMembers ?? []) as GuildMember[]) {
    if (!membersByGuild[m.guild_id]) membersByGuild[m.guild_id] = []
    membersByGuild[m.guild_id].push(m)
  }

  // ── participationByGuild ───────────────────────────────────────
  const participationByGuild: Record<string, Record<string, number>> = {}
  for (const row of (participationRaw ?? []) as unknown as { name: string; periods: { guild_id: string } }[]) {
    const guildId = row.periods.guild_id
    if (!participationByGuild[guildId]) participationByGuild[guildId] = {}
    participationByGuild[guildId][row.name] = (participationByGuild[guildId][row.name] ?? 0) + 1
  }

  // ── totalPeriodsByGuild ────────────────────────────────────────
  const totalPeriodsByGuild: Record<string, number> = {}
  for (const p of (allPeriods ?? []) as { guild_id: string }[]) {
    totalPeriodsByGuild[p.guild_id] = (totalPeriodsByGuild[p.guild_id] ?? 0) + 1
  }

  // ── periodsByGuild (sorted desc — already sorted from query) ───
  interface PeriodSummary {
    id: string
    guild_id: string
    schedule_label: string
    is_archived: boolean
    created_at: string
  }
  const periodsByGuild: Record<string, PeriodSummary[]> = {}
  for (const p of (allPeriods ?? []) as PeriodSummary[]) {
    if (!periodsByGuild[p.guild_id]) periodsByGuild[p.guild_id] = []
    periodsByGuild[p.guild_id].push(p)
  }

  // ── wcByPeriod + wcByGuild ─────────────────────────────────────
  const wcByPeriod: Record<string, number> = {}
  for (const c of (allClaims ?? []) as { period_id: string; wc_amount: number }[]) {
    wcByPeriod[c.period_id] = (wcByPeriod[c.period_id] ?? 0) + c.wc_amount
  }
  const wcByGuild: Record<string, number> = {}
  for (const p of (allPeriods ?? []) as PeriodSummary[]) {
    const wc = wcByPeriod[p.id] ?? 0
    if (wc > 0) wcByGuild[p.guild_id] = (wcByGuild[p.guild_id] ?? 0) + wc
  }

  // ── participantsByPeriod ───────────────────────────────────────
  const participantsByPeriod: Record<string, number> = {}
  for (const p of (allParticipantsRaw ?? []) as { period_id: string }[]) {
    participantsByPeriod[p.period_id] = (participantsByPeriod[p.period_id] ?? 0) + 1
  }

  // ── global stats ──────────────────────────────────────────────
  const guildList = guilds ?? []
  const guildCount = guildList.length
  const totalMembers = (allMembers ?? []).length
  const globalTotalPeriods = (allPeriods ?? []).length
  const globalTotalWc = (allClaims ?? []).reduce(
    (s, c) => s + (c as { wc_amount: number }).wc_amount,
    0
  )

  return (
    <div className="flex flex-col h-full">
      {/* ── Header + banner + stat cards ── */}
      <div className="px-6 py-4 space-y-3 shrink-0">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Guild</h1>
          <p className="text-sm text-muted-foreground">
            Kelola guild dan roster anggota sebelum membuat period.
          </p>
        </div>

        {/* Next-step hint banner */}
        {guildCount > 0 && totalMembers > 0 && (
          <a
            href="/input"
            className="flex items-center justify-between gap-3 p-3 rounded-lg border border-emerald-500/20 bg-emerald-500/5 text-sm hover:bg-emerald-500/10 transition-colors group"
          >
            <div className="flex items-center gap-2.5">
              <div className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500/20 shrink-0">
                <Users className="h-3.5 w-3.5 text-emerald-400" />
              </div>
              <span className="text-muted-foreground">
                Roster sudah terisi —{' '}
                <span className="text-emerald-400 font-medium">
                  buat period di halaman Input
                </span>
              </span>
            </div>
            <ArrowRight className="h-4 w-4 text-emerald-400 shrink-0 group-hover:translate-x-0.5 transition-transform" />
          </a>
        )}

        {/* Global stat cards */}
        {guildCount > 0 && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatCard
              title="Total Guild"
              value={guildCount}
              icon={Users}
              iconColor="text-violet-400"
              iconBg="bg-violet-500/10"
            />
            <StatCard
              title="Total Anggota"
              value={totalMembers}
              icon={UserCheck}
              iconColor="text-blue-400"
              iconBg="bg-blue-500/10"
            />
            <StatCard
              title="Total Period"
              value={globalTotalPeriods}
              icon={Calendar}
              iconColor="text-amber-400"
              iconBg="bg-amber-500/10"
            />
            <StatCard
              title="Total WC Dibagi"
              value={globalTotalWc}
              icon={Coins}
              iconColor="text-emerald-400"
              iconBg="bg-emerald-500/10"
            />
          </div>
        )}
      </div>

      {/* ── GuildManager split panel ── */}
      <div className="flex-1 overflow-hidden border-t">
        <GuildManager
          initialGuilds={guildList}
          initialMembersByGuild={membersByGuild}
          participationByGuild={participationByGuild}
          totalPeriodsByGuild={totalPeriodsByGuild}
          wcByGuild={wcByGuild}
          periodsByGuild={periodsByGuild}
          participantsByPeriod={participantsByPeriod}
          wcByPeriod={wcByPeriod}
        />
      </div>
    </div>
  )
}
