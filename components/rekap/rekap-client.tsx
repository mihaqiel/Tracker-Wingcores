'use client'

import { useState, useMemo } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { StatCard } from '@/components/ui/stat-card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { cn } from '@/lib/utils'
import { Download, Users, Wind, Zap, BarChart3, X } from 'lucide-react'
import type { ConsistencyRow } from '@/lib/types'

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
  consistencyRows: ConsistencyRow[]
}

export function RekapClient({
  weekNumbers,
  selectedWeek,
  summaryRows,
  guildsInWeek,
  selectedGuildId,
  comparisonPeriods,
  comparisonRows,
  consistencyRows,
}: RekapClientProps) {

  const [selectedPeriodId, setSelectedPeriodId] = useState<string | null>(null)

  // ── Derived stats ─────────────────────────────────────────────────────────
  const totalWcSum = summaryRows.reduce((s, r) => s + r.totalWc, 0)
  const totalWingSum = summaryRows.reduce((s, r) => s + r.totalWing, 0)
  const totalParticipantSum = summaryRows.reduce((s, r) => s + r.participantCount, 0)
  const avgShare = totalParticipantSum > 0 ? Math.floor(totalWcSum / totalParticipantSum) : 0

  const selectedPeriod = summaryRows.find((r) => r.periodId === selectedPeriodId) ?? null

  const guildWcData = useMemo(() => {
    const map = new Map<string, number>()
    summaryRows.forEach((r) => map.set(r.guild, (map.get(r.guild) ?? 0) + r.totalWc))
    return Array.from(map.entries())
      .map(([name, totalWc]) => ({ name, totalWc }))
      .sort((a, b) => b.totalWc - a.totalWc)
  }, [summaryRows])
  const maxWc = guildWcData[0]?.totalWc ?? 1

  // ── CSV exports ───────────────────────────────────────────────────────────
  function exportSummaryCsv() {
    if (summaryRows.length === 0) return
    const header = 'Period,Guild,Total WC,Wing,Peserta,Share/orang,Sisa'
    const lines = summaryRows.map((r) =>
      [r.label, r.guild, r.totalWc, r.totalWing, r.participantCount, r.share, r.remainder].join(',')
    )
    triggerDownload([header, ...lines].join('\n'), `rekap-w${selectedWeek}.csv`)
  }

  function exportComparisonCsv() {
    if (comparisonRows.length === 0) return
    const header = ['Anggota', ...comparisonPeriods.map((p) => p.label)].join(',')
    const lines = comparisonRows.map((r) =>
      [r.memberName, ...comparisonPeriods.map((p) => r.wcByPeriod[p.periodId] ?? 0)].join(',')
    )
    triggerDownload([header, ...lines].join('\n'), `perbandingan-w${selectedWeek}.csv`)
  }

  function exportConsistencyCsv() {
    if (consistencyRows.length === 0) return
    const header = 'Anggota,Period Ikut,Total Period,%,Total WC'
    const lines = consistencyRows.map((r) =>
      [r.memberName, r.periodsParticipated, r.periodsAvailable, r.participationPct, r.totalWcEarned].join(',')
    )
    triggerDownload([header, ...lines].join('\n'), `konsistensi.csv`)
  }

  function triggerDownload(content: string, filename: string) {
    const url = URL.createObjectURL(new Blob([content], { type: 'text/csv;charset=utf-8;' }))
    const a = document.createElement('a')
    a.href = url
    a.download = filename
    a.click()
    URL.revokeObjectURL(url)
  }

  // Shared pill classes — matches Arsip styling exactly
  const pillActive = 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
  const pillInactive = 'border-border text-muted-foreground hover:text-foreground hover:bg-accent'

  return (
    <div className="flex flex-col h-full p-6 gap-4">

      {/* Header — above split, matching Arsip */}
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Rekap</h1>
        <p className="text-sm text-muted-foreground">
          Total WC dan Wing per guild per period.
        </p>
      </div>

      {/* Split panel */}
      <div className="flex gap-6 flex-1 min-h-0 overflow-hidden">

        {/* ── LEFT PANEL ───────────────────────────────────────────────────── */}
        <div className="flex-1 flex flex-col gap-3 min-w-0 overflow-y-auto">

          {/* Week pills */}
          {weekNumbers.length > 0 && (
            <div className="flex flex-wrap gap-1.5 shrink-0">
              {weekNumbers.map((w) => (
                <a
                  key={w}
                  href={`/rekap?week=${w}`}
                  className={cn(
                    'px-3 py-1 rounded-full text-xs border transition-colors',
                    w === selectedWeek ? pillActive : pillInactive
                  )}
                >
                  Minggu {w}
                </a>
              ))}
            </div>
          )}

          {/* Tab content */}
          {selectedWeek === null ? (
            <div className="rounded-lg border border-dashed border-border p-8 text-center flex-1 flex items-center justify-center">
              <p className="text-sm text-muted-foreground">Belum ada period yang diarsipkan.</p>
            </div>
          ) : summaryRows.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border p-8 text-center flex-1 flex items-center justify-center">
              <p className="text-sm text-muted-foreground">
                Tidak ada data untuk Minggu {selectedWeek}.
              </p>
            </div>
          ) : (
            <Tabs
              defaultValue="ringkasan"
              onValueChange={() => setSelectedPeriodId(null)}
              className="flex flex-col gap-3 min-h-0"
            >
              <TabsList className="shrink-0">
                <TabsTrigger value="ringkasan">Ringkasan</TabsTrigger>
                <TabsTrigger value="perbandingan">Perbandingan</TabsTrigger>
                <TabsTrigger value="konsistensi">Konsistensi</TabsTrigger>
              </TabsList>

              {/* ── Ringkasan ─────────────────────────────────────────── */}
              <TabsContent value="ringkasan" className="space-y-3 mt-0">
                <div className="flex justify-end">
                  <Button type="button" variant="outline" size="sm" onClick={exportSummaryCsv} className="gap-1.5">
                    <Download className="h-4 w-4" />
                    Export CSV
                  </Button>
                </div>
                <div className="border rounded-lg overflow-hidden">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b bg-muted/30">
                        <th className="text-left px-3 py-2.5 text-xs font-medium text-muted-foreground uppercase tracking-wide">Period</th>
                        <th className="text-left px-3 py-2.5 text-xs font-medium text-muted-foreground uppercase tracking-wide">Guild</th>
                        <th className="text-right px-3 py-2.5 text-xs font-medium text-muted-foreground uppercase tracking-wide">Total WC</th>
                        <th className="text-right px-3 py-2.5 text-xs font-medium text-muted-foreground uppercase tracking-wide">Wing</th>
                        <th className="text-right px-3 py-2.5 text-xs font-medium text-muted-foreground uppercase tracking-wide">Peserta</th>
                        <th className="text-right px-3 py-2.5 text-xs font-medium text-muted-foreground uppercase tracking-wide">Share/orang</th>
                        <th className="text-right px-3 py-2.5 text-xs font-medium text-muted-foreground uppercase tracking-wide">Sisa</th>
                      </tr>
                    </thead>
                    <tbody>
                      {summaryRows.map((row) => {
                        const isSelected = selectedPeriodId === row.periodId
                        return (
                          <tr
                            key={row.periodId}
                            onClick={() => setSelectedPeriodId(isSelected ? null : row.periodId)}
                            className={cn(
                              'border-b cursor-pointer transition-colors select-none',
                              isSelected ? 'bg-emerald-500/10' : 'hover:bg-muted/10'
                            )}
                          >
                            <td className="px-3 py-2.5">
                              <span className={cn(
                                'font-mono text-xs px-1.5 py-0.5 rounded border',
                                isSelected
                                  ? 'border-emerald-500/30 text-emerald-400 bg-emerald-500/10'
                                  : 'border-border text-muted-foreground'
                              )}>
                                {row.label}
                              </span>
                            </td>
                            <td className={cn('px-3 py-2.5 font-medium', isSelected && 'text-emerald-400')}>
                              {row.guild}
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono font-semibold">{row.totalWc.toLocaleString()}</td>
                            <td className="px-3 py-2.5 text-right font-mono text-muted-foreground">{row.totalWing}</td>
                            <td className="px-3 py-2.5 text-right font-mono text-muted-foreground">{row.participantCount}</td>
                            <td className="px-3 py-2.5 text-right font-mono font-medium text-emerald-400">{row.share.toLocaleString()}</td>
                            <td className="px-3 py-2.5 text-right font-mono text-muted-foreground">{row.remainder.toLocaleString()}</td>
                          </tr>
                        )
                      })}
                    </tbody>
                    {summaryRows.length > 1 && (
                      <tfoot>
                        <tr className="border-t-2 border-primary/20 bg-muted/20">
                          <td colSpan={2} className="px-3 py-3 text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                            Total
                          </td>
                          <td className="px-3 py-3 text-right font-mono text-base font-bold text-foreground">
                            {totalWcSum.toLocaleString()}
                          </td>
                          <td className="px-3 py-3 text-right font-mono font-bold">{totalWingSum}</td>
                          <td className="px-3 py-3 text-right font-mono font-bold">{totalParticipantSum}</td>
                          <td colSpan={2} />
                        </tr>
                      </tfoot>
                    )}
                  </table>
                </div>
              </TabsContent>

              {/* ── Perbandingan ───────────────────────────────────────── */}
              <TabsContent value="perbandingan" className="space-y-3 mt-0">
                {guildsInWeek.length > 1 && (
                  <div className="flex gap-1.5 flex-wrap shrink-0">
                    {guildsInWeek.map((g) => (
                      <a
                        key={g.id}
                        href={`/rekap?week=${selectedWeek}&guild=${g.id}`}
                        className={cn(
                          'px-3 py-1 rounded-full text-xs border transition-colors',
                          g.id === selectedGuildId ? pillActive : pillInactive
                        )}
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
                      <Button type="button" variant="outline" size="sm" onClick={exportComparisonCsv} className="gap-1.5">
                        <Download className="h-4 w-4" />
                        Export CSV
                      </Button>
                    </div>
                    <div className="border rounded-lg overflow-hidden">
                      <div className="overflow-x-auto">
                        <Table>
                          <TableHeader className="sticky top-0 z-10 bg-background">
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
                                <TableRow key={row.memberName} className="hover:bg-muted/50 transition-colors">
                                  <TableCell className="font-medium">{row.memberName}</TableCell>
                                  {comparisonPeriods.map((p) => (
                                    <TableCell key={p.periodId} className="text-right font-mono">
                                      {row.wcByPeriod[p.periodId]
                                        ? row.wcByPeriod[p.periodId].toLocaleString()
                                        : <span className="text-muted-foreground/40">—</span>}
                                    </TableCell>
                                  ))}
                                  <TableCell className="text-right font-mono font-semibold">
                                    {rowTotal > 0
                                      ? rowTotal.toLocaleString()
                                      : <span className="text-muted-foreground/40">—</span>}
                                  </TableCell>
                                </TableRow>
                              )
                            })}
                          </TableBody>
                        </Table>
                      </div>
                    </div>
                  </>
                )}
              </TabsContent>

              {/* ── Konsistensi ────────────────────────────────────────── */}
              <TabsContent value="konsistensi" className="space-y-3 mt-0">
                <div className="flex items-center justify-between">
                  <p className="text-xs text-muted-foreground">
                    Partisipasi anggota di semua period yang diarsipkan untuk guild ini.
                  </p>
                  {consistencyRows.length > 0 && (
                    <Button type="button" variant="outline" size="sm" onClick={exportConsistencyCsv} className="gap-1.5 shrink-0">
                      <Download className="h-4 w-4" />
                      Export CSV
                    </Button>
                  )}
                </div>
                {consistencyRows.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    Tidak ada data. Pastikan guild memiliki roster anggota dan period yang sudah diarsipkan.
                  </p>
                ) : (
                  <div className="border rounded-lg overflow-hidden">
                    <Table>
                      <TableHeader className="sticky top-0 z-10 bg-background">
                        <TableRow>
                          <TableHead className="min-w-[160px]">Anggota</TableHead>
                          <TableHead className="text-right">Period Ikut</TableHead>
                          <TableHead className="text-right">Total Period</TableHead>
                          <TableHead className="text-right">%</TableHead>
                          <TableHead className="text-right">Total WC</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {consistencyRows.map((row) => (
                          <TableRow key={row.memberName} className="hover:bg-muted/50 transition-colors">
                            <TableCell className="font-medium">{row.memberName}</TableCell>
                            <TableCell className="text-right font-mono">{row.periodsParticipated}</TableCell>
                            <TableCell className="text-right font-mono text-muted-foreground">{row.periodsAvailable}</TableCell>
                            <TableCell className="text-right font-mono">
                              <span className={
                                row.participationPct >= 80 ? 'text-emerald-400' :
                                row.participationPct >= 50 ? 'text-amber-400' :
                                'text-muted-foreground'
                              }>
                                {row.participationPct}%
                              </span>
                            </TableCell>
                            <TableCell className="text-right font-mono font-semibold">
                              {row.totalWcEarned > 0
                                ? row.totalWcEarned.toLocaleString()
                                : <span className="text-muted-foreground/40">—</span>}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </TabsContent>
            </Tabs>
          )}
        </div>

        {/* ── RIGHT PANEL ──────────────────────────────────────────────────── */}
        <div className="hidden lg:flex w-80 shrink-0 flex-col gap-4 overflow-y-auto">

          {summaryRows.length === 0 ? (
            <p className="text-xs text-muted-foreground text-center mt-8">
              Pilih minggu untuk melihat statistik.
            </p>
          ) : (
            <>
              {/* Stat cards — always visible */}
              <div className="space-y-2">
                <p className="text-[10px] font-medium uppercase tracking-widest text-muted-foreground">
                  Minggu {selectedWeek}
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <StatCard title="Total WC" value={totalWcSum} icon={Zap}
                    iconColor="text-emerald-400" iconBg="bg-emerald-500/10" />
                  <StatCard title="Total Wing" value={totalWingSum} icon={Wind}
                    iconColor="text-sky-400" iconBg="bg-sky-500/10" />
                  <StatCard title="Peserta" value={totalParticipantSum} icon={Users}
                    iconColor="text-violet-400" iconBg="bg-violet-500/10" />
                  <StatCard title="Avg Share" value={avgShare} icon={BarChart3}
                    iconColor="text-amber-400" iconBg="bg-amber-500/10"
                    description="WC per peserta" />
                </div>
              </div>

              {/* Conditional: period detail OR guild bar */}
              {selectedPeriod !== null ? (
                /* ── Period detail card ─────────────────────────────── */
                <div className="rounded-lg border border-border bg-card p-4 space-y-4">
                  {/* Header */}
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold font-mono">{selectedPeriod.label}</p>
                      <Badge variant="secondary" className="mt-1 text-xs">
                        {selectedPeriod.guild}
                      </Badge>
                    </div>
                    <button
                      onClick={() => setSelectedPeriodId(null)}
                      className="text-muted-foreground hover:text-foreground transition-colors mt-0.5"
                      aria-label="Tutup detail"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  {/* Mini stats 2×2 */}
                  <div className="grid grid-cols-2 gap-2">
                    <div className="rounded-md border bg-muted/20 p-2">
                      <p className="text-[10px] text-muted-foreground">Total WC</p>
                      <p className="font-mono font-bold text-sm">{selectedPeriod.totalWc.toLocaleString()}</p>
                    </div>
                    <div className="rounded-md border bg-muted/20 p-2">
                      <p className="text-[10px] text-muted-foreground">Wing</p>
                      <p className="font-mono font-bold text-sm">{selectedPeriod.totalWing}</p>
                    </div>
                    <div className="rounded-md border bg-muted/20 p-2">
                      <p className="text-[10px] text-muted-foreground">Peserta</p>
                      <p className="font-mono font-bold text-sm">{selectedPeriod.participantCount}</p>
                    </div>
                    <div className="rounded-md border bg-muted/20 p-2">
                      <p className="text-[10px] text-muted-foreground">Share / Orang</p>
                      <p className="font-mono font-bold text-sm text-emerald-400">
                        {selectedPeriod.share.toLocaleString()}
                      </p>
                    </div>
                  </div>

                  {/* Sisa (remainder) */}
                  {selectedPeriod.remainder > 0 && (
                    <div className="flex items-center justify-between text-xs border-t border-border/50 pt-3">
                      <span className="text-muted-foreground">Sisa WC</span>
                      <span className="font-mono font-medium">{selectedPeriod.remainder.toLocaleString()}</span>
                    </div>
                  )}
                </div>
              ) : (
                /* ── WC per guild bar ───────────────────────────────── */
                guildWcData.length > 0 && (
                  <div className="space-y-3">
                    <p className="text-[10px] font-medium uppercase tracking-widest text-muted-foreground">
                      WC per Guild
                    </p>
                    <div className="space-y-3">
                      {guildWcData.map((g) => (
                        <div key={g.name} className="space-y-1">
                          <div className="flex justify-between text-xs">
                            <span className="text-muted-foreground truncate pr-2">{g.name}</span>
                            <span className="font-mono text-foreground shrink-0">
                              {g.totalWc.toLocaleString()}
                            </span>
                          </div>
                          <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                            <div
                              className="h-full bg-emerald-500 rounded-full transition-all"
                              style={{ width: `${Math.round((g.totalWc / maxWc) * 100)}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )
              )}
            </>
          )}
        </div>
      </div>
    </div>
  )
}
