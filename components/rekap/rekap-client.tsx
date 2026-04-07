'use client'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Download } from 'lucide-react'

interface SummaryRow {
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

interface ComparisonPeriod {
  periodId: string
  label: string
}

interface ComparisonRow {
  memberName: string
  wcByPeriod: Record<string, number>
}

interface RekapClientProps {
  weekNumbers: number[]
  selectedWeek: number | null
  summaryRows: SummaryRow[]
  guildsInWeek: { id: string; name: string }[]
  selectedGuildId: string | null
  comparisonPeriods: ComparisonPeriod[]
  comparisonRows: ComparisonRow[]
}

export function RekapClient({
  weekNumbers,
  selectedWeek,
  summaryRows,
  guildsInWeek,
  selectedGuildId,
  comparisonPeriods,
  comparisonRows,
}: RekapClientProps) {

  function exportSummaryCsv() {
    if (summaryRows.length === 0) return
    const header = 'Period,Guild,Total WC,Wing,Peserta,Share/orang,Sisa'
    const lines = summaryRows.map((r) =>
      [r.label, r.guild, r.totalWc, r.totalWing, r.participantCount, r.share, r.remainder].join(',')
    )
    const csv = [header, ...lines].join('\n')
    triggerDownload(csv, `rekap-w${selectedWeek}.csv`)
  }

  function exportComparisonCsv() {
    if (comparisonRows.length === 0) return
    const header = ['Anggota', ...comparisonPeriods.map((p) => p.label)].join(',')
    const lines = comparisonRows.map((r) =>
      [r.memberName, ...comparisonPeriods.map((p) => r.wcByPeriod[p.periodId] ?? 0)].join(',')
    )
    const csv = [header, ...lines].join('\n')
    triggerDownload(csv, `perbandingan-w${selectedWeek}.csv`)
  }

  function triggerDownload(content: string, filename: string) {
    const url = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8;' }))
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-4">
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
      ) : summaryRows.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Tidak ada data untuk Minggu {selectedWeek}.
        </p>
      ) : (
        <Tabs defaultValue="ringkasan">
          <TabsList>
            <TabsTrigger value="ringkasan">Ringkasan</TabsTrigger>
            <TabsTrigger value="perbandingan">Perbandingan</TabsTrigger>
          </TabsList>

          {/* Summary tab */}
          <TabsContent value="ringkasan" className="space-y-3">
            <div className="flex justify-end">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={exportSummaryCsv}
                className="gap-1.5"
              >
                <Download className="h-4 w-4" />
                Export CSV
              </Button>
            </div>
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
                  {summaryRows.map((row) => (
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
          </TabsContent>

          {/* Comparison tab */}
          <TabsContent value="perbandingan" className="space-y-3">
            {/* Guild filter for comparison */}
            {guildsInWeek.length > 1 && (
              <div className="flex gap-2 flex-wrap">
                {guildsInWeek.map((g) => (
                  <a
                    key={g.id}
                    href={`/rekap?week=${selectedWeek}&guild=${g.id}`}
                    className={`px-3 py-1 rounded-md text-sm border transition-colors ${
                      g.id === selectedGuildId
                        ? 'bg-primary text-primary-foreground border-primary'
                        : 'border-border text-muted-foreground hover:text-foreground hover:bg-accent'
                    }`}
                  >
                    {g.name}
                  </a>
                ))}
              </div>
            )}

            {comparisonRows.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Tidak ada data perbandingan. Pastikan guild memiliki roster anggota.
              </p>
            ) : (
              <>
                <div className="flex justify-end">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={exportComparisonCsv}
                    className="gap-1.5"
                  >
                    <Download className="h-4 w-4" />
                    Export CSV
                  </Button>
                </div>
                <div className="border rounded-md overflow-hidden overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead className="min-w-[160px]">Anggota</TableHead>
                        {comparisonPeriods.map((p) => (
                          <TableHead key={p.periodId} className="text-right font-mono text-xs whitespace-nowrap">
                            {p.label}
                          </TableHead>
                        ))}
                        <TableHead className="text-right">Total</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {comparisonRows.map((row) => {
                        const rowTotal = Object.values(row.wcByPeriod).reduce((s, v) => s + v, 0)
                        return (
                          <TableRow key={row.memberName}>
                            <TableCell className="font-medium">{row.memberName}</TableCell>
                            {comparisonPeriods.map((p) => (
                              <TableCell key={p.periodId} className="text-right font-mono">
                                {row.wcByPeriod[p.periodId]
                                  ? row.wcByPeriod[p.periodId].toLocaleString()
                                  : <span className="text-muted-foreground/40">—</span>}
                              </TableCell>
                            ))}
                            <TableCell className="text-right font-mono font-semibold">
                              {rowTotal > 0 ? rowTotal.toLocaleString() : <span className="text-muted-foreground/40">—</span>}
                            </TableCell>
                          </TableRow>
                        )
                      })}
                    </TableBody>
                  </Table>
                </div>
              </>
            )}
          </TabsContent>
        </Tabs>
      )}
    </div>
  )
}
