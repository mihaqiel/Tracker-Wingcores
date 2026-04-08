import { createClient } from '@/lib/supabase/server'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { StatCard } from '@/components/ui/stat-card'
import { StatusChip } from '@/components/ui/status-chip'
import { Calendar, Zap, Clock, Users, CheckCircle2, Circle } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { PeriodWithGuild } from '@/lib/types'

export default async function DashboardPage() {
  const supabase = createClient()

  // Stage 1 — parallel: active periods + global counts
  const [
    { data: activePeriods },
    { count: guildCount },
    { count: unclaimedCount },
    { count: memberCount },
    { count: entryCount },
  ] = await Promise.all([
    supabase
      .from('periods')
      .select('id, guild_id, schedule_label, week_number, period_number, wc_remainder, is_archived, notes, created_at, guilds(id, name, notes, created_at)')
      .eq('is_archived', false)
      .order('created_at', { ascending: false }),
    supabase.from('guilds').select('id', { count: 'exact', head: true }),
    supabase.from('wc_claims').select('id', { count: 'exact', head: true }).eq('is_claimed', false),
    supabase.from('guild_members').select('id', { count: 'exact', head: true }),
    supabase.from('account_entries').select('id', { count: 'exact', head: true }),
  ])

  const periodIds = (activePeriods ?? []).map((p) => p.id)

  // Stage 2 — bulk fetch for ALL periods at once (eliminates N+1)
  const [{ data: allEntries }, { data: allParticipants }, { data: unclaimedClaims }] =
    await Promise.all([
      periodIds.length > 0
        ? supabase
            .from('account_entries')
            .select('period_id, wc_value')
            .in('period_id', periodIds)
        : Promise.resolve({ data: [] as { period_id: string; wc_value: number }[] }),
      periodIds.length > 0
        ? supabase
            .from('participants')
            .select('period_id')
            .in('period_id', periodIds)
        : Promise.resolve({ data: [] as { period_id: string }[] }),
      supabase
        .from('wc_claims')
        .select('wc_amount, participants(name)')
        .eq('is_claimed', false),
    ])

  // Stage 3 — derive per-period stats in JS (zero extra queries)
  const wcByPeriod: Record<string, number> = {}
  for (const e of allEntries ?? []) {
    wcByPeriod[e.period_id] = (wcByPeriod[e.period_id] ?? 0) + e.wc_value
  }

  const participantCountByPeriod: Record<string, number> = {}
  for (const p of allParticipants ?? []) {
    participantCountByPeriod[p.period_id] = (participantCountByPeriod[p.period_id] ?? 0) + 1
  }

  const periodStats = ((activePeriods ?? []) as unknown as PeriodWithGuild[]).map((period) => {
    const totalWc = wcByPeriod[period.id] ?? 0
    const participantCount = participantCountByPeriod[period.id] ?? 0
    const share = participantCount > 0 ? Math.floor(totalWc / participantCount) : 0
    return { period, totalWc, participantCount, share }
  })

  // Unclaimed WC grouped by participant name
  const unclaimedMap = new Map<string, number>()
  for (const claim of unclaimedClaims ?? []) {
    const name = (claim.participants as unknown as { name: string } | null)?.name
    if (!name) continue
    unclaimedMap.set(name, (unclaimedMap.get(name) ?? 0) + claim.wc_amount)
  }
  const unclaimedList = Array.from(unclaimedMap.entries())
    .map(([name, total]) => ({ name, total }))
    .sort((a, b) => b.total - a.total)

  const totalUnclaimed = unclaimedList.reduce((s, u) => s + u.total, 0)
  const totalActiveWc = periodStats.reduce((s, p) => s + p.totalWc, 0)

  // Setup checklist — shown only while setup is incomplete
  const setupSteps = [
    { label: 'Buat guild pertama', done: (guildCount ?? 0) > 0, href: '/guilds' },
    { label: 'Tambah roster anggota', done: (memberCount ?? 0) > 0, href: '/guilds' },
    { label: 'Buat period pertama', done: periodStats.length > 0, href: '/input' },
    { label: 'Input WC hari pertama', done: (entryCount ?? 0) > 0, href: '/input' },
  ]
  const setupComplete = setupSteps.every((s) => s.done)

  return (
    <div className="flex-1 overflow-y-auto p-6">
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
        <p className="text-sm text-muted-foreground">
          Ringkasan periode aktif dan WC belum diklaim
        </p>
      </div>

      {/* Setup checklist — auto-hides when all steps done */}
      {!setupComplete && (
        <Card className="border-emerald-500/20 bg-emerald-500/5">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-semibold flex items-center gap-2">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500/20 text-emerald-400 text-[10px] font-bold shrink-0">
                {setupSteps.filter((s) => s.done).length}/{setupSteps.length}
              </span>
              Mulai di sini
            </CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="space-y-1.5">
              {setupSteps.map((step) => (
                <li key={step.label}>
                  <a
                    href={step.href}
                    className={cn(
                      'flex items-center gap-2.5 text-sm transition-colors',
                      step.done
                        ? 'text-muted-foreground line-through pointer-events-none'
                        : 'text-foreground hover:text-emerald-400'
                    )}
                  >
                    {step.done ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-500" />
                    ) : (
                      <Circle className="h-4 w-4 shrink-0 text-muted-foreground/40" />
                    )}
                    {step.label}
                  </a>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      {/* KPI Stat Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <StatCard
          title="Periode Aktif"
          value={periodStats.length}
          icon={Calendar}
          iconColor="text-emerald-400"
          iconBg="bg-emerald-500/10"
        />
        <StatCard
          title="Total WC (Aktif)"
          value={totalActiveWc}
          icon={Zap}
          iconColor="text-amber-400"
          iconBg="bg-amber-500/10"
        />
        <StatCard
          title="WC Belum Klaim"
          value={totalUnclaimed}
          icon={Clock}
          iconColor="text-orange-400"
          iconBg="bg-orange-500/10"
          description={unclaimedCount ? `${unclaimedCount} klaim` : undefined}
        />
        <StatCard
          title="Total Guild"
          value={guildCount ?? 0}
          icon={Users}
          iconColor="text-violet-400"
          iconBg="bg-violet-500/10"
        />
      </div>

      {/* Active Periods */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-medium text-muted-foreground uppercase tracking-widest">
            Periode Aktif
          </h2>
          <a
            href="/input"
            className="text-xs text-emerald-400 hover:text-emerald-300 transition-colors"
          >
            + Buat Baru
          </a>
        </div>

        {periodStats.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border p-8 text-center">
            <p className="text-sm text-muted-foreground">Tidak ada periode aktif.</p>
            <a
              href="/input"
              className="mt-2 inline-block text-xs text-emerald-400 hover:underline underline-offset-2"
            >
              Buat periode baru →
            </a>
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {periodStats.map(({ period, totalWc, participantCount, share }) => (
              <a key={period.id} href={`/input?periodId=${period.id}`} className="block group">
                <Card className="border-l-[3px] border-l-emerald-500/40 group-hover:border-l-emerald-500 transition-all group-hover:bg-accent/20">
                  <CardHeader className="pb-2">
                    <div className="flex items-center justify-between gap-2">
                      <CardTitle className="text-sm font-semibold">
                        {period.guilds.name}
                      </CardTitle>
                      <StatusChip status="active" />
                    </div>
                    <Badge variant="outline" className="font-mono text-xs w-fit">
                      {period.schedule_label}
                    </Badge>
                  </CardHeader>
                  <CardContent className="space-y-1.5">
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Total WC</span>
                      <span className="font-mono font-medium">{totalWc.toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Peserta</span>
                      <span className="font-mono">{participantCount}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-muted-foreground">Share/orang</span>
                      <span className="font-mono font-medium text-emerald-400">
                        {share.toLocaleString()}
                      </span>
                    </div>
                  </CardContent>
                </Card>
              </a>
            ))}
          </div>
        )}
      </section>

      {/* Unclaimed WC */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-medium text-muted-foreground uppercase tracking-widest">
            WC Belum Diklaim
          </h2>
          {unclaimedList.length > 0 && (
            <a
              href="/peserta"
              className="text-xs text-emerald-400 hover:text-emerald-300 transition-colors"
            >
              Lihat semua →
            </a>
          )}
        </div>

        {unclaimedList.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border p-6 text-center">
            <p className="text-sm text-muted-foreground">Semua WC sudah diklaim. 🎉</p>
          </div>
        ) : (
          <div className="border rounded-lg overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/30">
                  <th className="text-left px-4 py-2.5 font-medium text-muted-foreground text-xs uppercase tracking-wide">
                    Peserta
                  </th>
                  <th className="text-right px-4 py-2.5 font-medium text-muted-foreground text-xs uppercase tracking-wide">
                    WC Belum Klaim
                  </th>
                </tr>
              </thead>
              <tbody>
                {unclaimedList.map(({ name, total }) => (
                  <tr key={name} className="border-b last:border-0 hover:bg-muted/20 transition-colors">
                    <td className="px-4 py-2.5">
                      <a
                        href="/peserta"
                        className="hover:text-emerald-400 transition-colors"
                      >
                        {name}
                      </a>
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono font-medium text-amber-400">
                      {total.toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t bg-muted/20">
                  <td className="px-4 py-2 text-xs text-muted-foreground font-medium">
                    Total
                  </td>
                  <td className="px-4 py-2 text-right font-mono font-bold text-sm">
                    {totalUnclaimed.toLocaleString()}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </section>
    </div>
    </div>
  )
}
