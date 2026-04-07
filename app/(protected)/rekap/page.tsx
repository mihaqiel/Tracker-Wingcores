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

interface RekapPageProps {
  searchParams: { week?: string }
}

export default async function RekapPage({ searchParams }: RekapPageProps) {
  const supabase = createClient()

  // Get available week numbers
  const { data: allPeriods } = await supabase
    .from('periods')
    .select('week_number')
    .eq('is_archived', true)
    .order('week_number')

  const weekNumbers = Array.from(new Set((allPeriods ?? []).map((p) => p.week_number))).sort(
    (a, b) => b - a
  )

  const selectedWeek = searchParams.week
    ? parseInt(searchParams.week, 10)
    : weekNumbers[0] ?? null

  let rows: {
    periodId: string
    guild: string
    label: string
    totalWc: number
    totalWing: number
    participantCount: number
    share: number
    remainder: number
  }[] = []

  if (selectedWeek !== null) {
    const { data: periods } = await supabase
      .from('periods')
      .select('*, guilds(name)')
      .eq('week_number', selectedWeek)
      .eq('is_archived', true)
      .order('period_number')

    rows = await Promise.all(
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

        return {
          periodId: period.id,
          guild: (period.guilds as { name: string }).name,
          label: period.schedule_label,
          totalWc,
          totalWing,
          participantCount,
          share,
          remainder: period.wc_remainder ?? remainder,
        }
      })
    )
  }

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Rekap</h1>
        <p className="text-sm text-muted-foreground">
          Total WC dan Wing per guild per period.
        </p>
      </div>

      {/* Week filter */}
      {weekNumbers.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {weekNumbers.map((w) => (
            <a
              key={w}
              href={`/rekap?week=${w}`}
              className={`px-3 py-1 rounded-md text-sm border transition-colors ${
                w === selectedWeek
                  ? 'bg-primary text-primary-foreground border-primary'
                  : 'border-border text-muted-foreground hover:text-foreground hover:bg-accent'
              }`}
            >
              Minggu {w}
            </a>
          ))}
        </div>
      )}

      {selectedWeek === null ? (
        <p className="text-sm text-muted-foreground">
          Belum ada period yang diarsipkan.
        </p>
      ) : rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Tidak ada data untuk Minggu {selectedWeek}.
        </p>
      ) : (
        <div className="border rounded-md overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Period</TableHead>
                <TableHead>Guild</TableHead>
                <TableHead className="text-right">Total WC</TableHead>
                <TableHead className="text-right">Wing</TableHead>
                <TableHead className="text-right">Peserta</TableHead>
                <TableHead className="text-right">Share/orang</TableHead>
                <TableHead className="text-right">Sisa</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((row) => (
                <TableRow key={row.periodId}>
                  <TableCell>
                    <Badge variant="outline" className="font-mono text-xs">
                      {row.label}
                    </Badge>
                  </TableCell>
                  <TableCell>{row.guild}</TableCell>
                  <TableCell className="text-right font-mono font-medium">
                    {row.totalWc.toLocaleString()}
                  </TableCell>
                  <TableCell className="text-right font-mono">
                    {row.totalWing}
                  </TableCell>
                  <TableCell className="text-right font-mono">
                    {row.participantCount}
                  </TableCell>
                  <TableCell className="text-right font-mono font-semibold">
                    {row.share.toLocaleString()}
                  </TableCell>
                  <TableCell className="text-right font-mono text-muted-foreground">
                    {row.remainder.toLocaleString()}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  )
}
