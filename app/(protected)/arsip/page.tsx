import { createClient } from '@/lib/supabase/server'
import { ArsipTable } from '@/components/arsip/arsip-table'
import { cn } from '@/lib/utils'
import type { PeriodWithGuild } from '@/lib/types'
import type { ArsipStat } from '@/components/arsip/arsip-table'

interface ArsipPageProps {
  searchParams: { guild?: string; week?: string }
}

export default async function ArsipPage({ searchParams }: ArsipPageProps) {
  const supabase = createClient()

  let query = supabase
    .from('periods')
    .select('*, guilds(*)')
    .eq('is_archived', true)
    .order('week_number', { ascending: false })
    .order('period_number')

  if (searchParams.guild) {
    query = query.eq('guild_id', searchParams.guild)
  }
  if (searchParams.week) {
    query = query.eq('week_number', parseInt(searchParams.week, 10))
  }

  const { data: periods } = await query
  const archivedPeriods = (periods ?? []) as PeriodWithGuild[]

  const stats: ArsipStat[] = await Promise.all(
    archivedPeriods.map(async (period) => {
      const [{ data: entries }, { data: participants }, { data: claims }] =
        await Promise.all([
          supabase
            .from('account_entries')
            .select('wc_value, has_wing')
            .eq('period_id', period.id),
          supabase
            .from('participants')
            .select('id, name')
            .eq('period_id', period.id),
          supabase
            .from('wc_claims')
            .select('id, wc_amount, is_claimed, participants(name)')
            .eq('period_id', period.id),
        ])

      const totalWc = (entries ?? []).reduce((s, e) => s + e.wc_value, 0)
      const totalWing = (entries ?? []).filter((e) => e.has_wing).length
      const participantCount = (participants ?? []).length
      const share = participantCount > 0 ? Math.floor(totalWc / participantCount) : 0
      const typedClaims = (claims ?? []).map((c) => ({
        id: c.id,
        wc_amount: c.wc_amount,
        is_claimed: c.is_claimed,
        participants: (c.participants as unknown as { name: string } | null),
      }))

      return { period, totalWc, totalWing, participantCount, share, claims: typedClaims }
    })
  )

  const { data: guilds } = await supabase.from('guilds').select('id, name').order('name')

  return (
    <div className="flex-1 overflow-y-auto p-6">
      <div className="max-w-4xl space-y-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Arsip</h1>
          <p className="text-sm text-muted-foreground">
            Semua period yang sudah diarsipkan.
          </p>
        </div>

        {/* Guild filter pills */}
        <div className="flex flex-wrap gap-2">
          <a
            href="/arsip"
            className={cn(
              'px-3 py-1 rounded-full text-xs border transition-colors',
              !searchParams.guild
                ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                : 'border-border text-muted-foreground hover:text-foreground hover:bg-accent'
            )}
          >
            Semua Guild
          </a>
          {(guilds ?? []).map((g) => (
            <a
              key={g.id}
              href={`/arsip?guild=${g.id}${searchParams.week ? `&week=${searchParams.week}` : ''}`}
              className={cn(
                'px-3 py-1 rounded-full text-xs border transition-colors',
                searchParams.guild === g.id
                  ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                  : 'border-border text-muted-foreground hover:text-foreground hover:bg-accent'
              )}
            >
              {g.name}
            </a>
          ))}
        </div>

        <ArsipTable stats={stats} />
      </div>
    </div>
  )
}
