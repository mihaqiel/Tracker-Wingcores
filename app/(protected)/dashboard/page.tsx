import { createClient } from '@/lib/supabase/server'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import type { PeriodWithGuild } from '@/lib/types'

export default async function DashboardPage() {
  const supabase = createClient()

  // Active periods with guild name
  const { data: activePeriods } = await supabase
    .from('periods')
    .select('*, guilds(*)')
    .eq('is_archived', false)
    .order('created_at', { ascending: false })

  // For each active period, get total WC and participant count
  const periodStats = await Promise.all(
    (activePeriods ?? []).map(async (period: PeriodWithGuild) => {
      const [{ data: entries }, { data: participants }] = await Promise.all([
        supabase
          .from('account_entries')
          .select('wc_value')
          .eq('period_id', period.id),
        supabase
          .from('participants')
          .select('id')
          .eq('period_id', period.id),
      ])

      const totalWc = (entries ?? []).reduce(
        (sum, e) => sum + (e.wc_value ?? 0),
        0
      )
      const participantCount = (participants ?? []).length
      const share =
        participantCount > 0 ? Math.floor(totalWc / participantCount) : 0

      return { period, totalWc, participantCount, share }
    })
  )

  // Unclaimed WC per participant name (across all periods)
  const { data: unclaimedClaims } = await supabase
    .from('wc_claims')
    .select('wc_amount, participants(name)')
    .eq('is_claimed', false)

  // Group unclaimed by participant name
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

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
        <p className="text-sm text-muted-foreground">
          Ringkasan periode aktif dan WC belum klaim
        </p>
      </div>

      {/* Active periods */}
      <section className="space-y-3">
        <h2 className="text-base font-medium">Periode Aktif</h2>
        {periodStats.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Tidak ada periode aktif. Buat periode baru di halaman Input.
          </p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {periodStats.map(({ period, totalWc, participantCount, share }) => (
              <Card key={period.id}>
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-sm font-semibold">
                      {period.guilds.name}
                    </CardTitle>
                    <Badge variant="outline" className="font-mono text-xs">
                      {period.schedule_label}
                    </Badge>
                  </div>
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
                    <span className="font-mono font-medium text-foreground">
                      {share.toLocaleString()}
                    </span>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>

      <Separator />

      {/* Unclaimed WC summary */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-medium">WC Belum Diklaim</h2>
          <span className="font-mono text-sm font-medium">
            Total: {totalUnclaimed.toLocaleString()}
          </span>
        </div>
        {unclaimedList.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            Semua WC sudah diklaim.
          </p>
        ) : (
          <div className="border rounded-md overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/40">
                  <th className="text-left px-4 py-2.5 font-medium text-muted-foreground">
                    Peserta
                  </th>
                  <th className="text-right px-4 py-2.5 font-medium text-muted-foreground">
                    WC Belum Klaim
                  </th>
                </tr>
              </thead>
              <tbody>
                {unclaimedList.map(({ name, total }) => (
                  <tr key={name} className="border-b last:border-0 hover:bg-muted/20">
                    <td className="px-4 py-2.5">{name}</td>
                    <td className="px-4 py-2.5 text-right font-mono font-medium">
                      {total.toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
