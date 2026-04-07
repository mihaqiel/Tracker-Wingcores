import { createClient } from '@/lib/supabase/server'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import type { PeriodWithGuild } from '@/lib/types'

interface ArsipPageProps {
  searchParams: { guild?: string; week?: string }
}

export default async function ArsipPage({ searchParams }: ArsipPageProps) {
  const supabase = createClient()

  // Fetch all archived periods with guild info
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

  // For each period, get stats
  const stats = await Promise.all(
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

      return { period, totalWc, totalWing, participantCount, share, claims: claims ?? [] }
    })
  )

  // Fetch guilds for filter
  const { data: guilds } = await supabase.from('guilds').select('id, name').order('name')

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Arsip</h1>
        <p className="text-sm text-muted-foreground">
          Semua period yang sudah diarsipkan.
        </p>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-4 text-sm">
        <div className="flex items-center gap-2">
          <span className="text-muted-foreground">Guild:</span>
          <a
            href="/arsip"
            className={`px-2 py-0.5 rounded transition-colors ${
              !searchParams.guild
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            Semua
          </a>
          {(guilds ?? []).map((g) => (
            <a
              key={g.id}
              href={`/arsip?guild=${g.id}${searchParams.week ? `&week=${searchParams.week}` : ''}`}
              className={`px-2 py-0.5 rounded transition-colors ${
                searchParams.guild === g.id
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {g.name}
            </a>
          ))}
        </div>
      </div>

      {/* Period list */}
      {stats.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Tidak ada period yang diarsipkan{searchParams.guild ? ' untuk guild ini' : ''}.
        </p>
      ) : (
        <div className="space-y-4">
          {stats.map(({ period, totalWc, totalWing, participantCount, share, claims }) => (
            <Card key={period.id}>
              <CardHeader className="pb-2">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-sm font-semibold flex items-center gap-2">
                    {period.guilds.name}
                    <Badge variant="outline" className="font-mono text-xs">
                      {period.schedule_label}
                    </Badge>
                  </CardTitle>
                  <div className="text-xs text-muted-foreground font-mono">
                    Total: {totalWc.toLocaleString()} WC · {totalWing} Wing
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-3">
                <div className="flex gap-6 text-xs text-muted-foreground">
                  <span>
                    Peserta:{' '}
                    <span className="font-mono text-foreground">{participantCount}</span>
                  </span>
                  <span>
                    Share:{' '}
                    <span className="font-mono text-foreground font-medium">
                      {share.toLocaleString()}
                    </span>
                  </span>
                  <span>
                    Sisa:{' '}
                    <span className="font-mono text-foreground">
                      {(period.wc_remainder ?? 0).toLocaleString()}
                    </span>
                  </span>
                </div>

                {claims.length > 0 && (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="h-8 text-xs">Peserta</TableHead>
                        <TableHead className="h-8 text-xs text-right">WC</TableHead>
                        <TableHead className="h-8 text-xs text-center">Status</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {claims.map((claim) => (
                        <TableRow key={claim.id}>
                          <TableCell className="py-1.5 text-sm">
                            {(claim.participants as unknown as { name: string } | null)?.name ?? '—'}
                          </TableCell>
                          <TableCell className="py-1.5 text-right font-mono text-sm">
                            {claim.wc_amount.toLocaleString()}
                          </TableCell>
                          <TableCell className="py-1.5 text-center">
                            <Badge
                              variant={claim.is_claimed ? 'default' : 'secondary'}
                              className="text-xs"
                            >
                              {claim.is_claimed ? 'Klaim ✓' : 'Belum'}
                            </Badge>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
