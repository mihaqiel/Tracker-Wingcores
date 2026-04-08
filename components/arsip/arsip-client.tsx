'use client'

import { useState, useMemo, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Archive, Coins, CheckCircle2, Clock, Loader2, RotateCcw, X } from 'lucide-react'
import { StatCard } from '@/components/ui/stat-card'
import { StatusChip } from '@/components/ui/status-chip'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { updatePeriodNotes, unarchivePeriod } from '@/lib/actions/periods'
import { cn } from '@/lib/utils'
import type { ArsipStat } from '@/lib/types'

interface GlobalStats {
  archivedPeriodCount: number
  totalDistributed: number
  totalClaimed: number
  totalUnclaimed: number
}

interface ArsipClientProps {
  stats: ArsipStat[]
  guilds: { id: string; name: string }[]
  weekNumbers: number[]
  globalStats: GlobalStats
  selectedGuild: string | null
  selectedWeek: number | null
}

export function ArsipClient({
  stats,
  guilds,
  weekNumbers,
  globalStats,
  selectedGuild,
  selectedWeek,
}: ArsipClientProps) {
  const router = useRouter()
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [notesById, setNotesById] = useState<Record<string, string>>(() => {
    const map: Record<string, string> = {}
    for (const s of stats) map[s.period.id] = s.period.notes ?? ''
    return map
  })
  const [notesSavingId, setNotesSavingId] = useState<string | null>(null)
  const [restoringId, setRestoringId] = useState<string | null>(null)
  const [, startTransition] = useTransition()

  const selectedStat = stats.find((s) => s.period.id === selectedId) ?? null

  // ── Per-guild summary ─────────────────────────────────────────────────────
  const guildSummaries = useMemo(() => {
    const map = new Map<string, {
      guildId: string
      guildName: string
      periodCount: number
      totalWc: number
      claimedCount: number
      totalClaimCount: number
    }>()
    for (const s of stats) {
      const gid = s.period.guild_id
      if (!map.has(gid)) {
        map.set(gid, {
          guildId: gid,
          guildName: s.period.guilds.name,
          periodCount: 0,
          totalWc: 0,
          claimedCount: 0,
          totalClaimCount: 0,
        })
      }
      const e = map.get(gid)!
      e.periodCount++
      e.totalWc += s.totalWc
      e.claimedCount += s.claims.filter((c) => c.is_claimed).length
      e.totalClaimCount += s.claims.length
    }
    return Array.from(map.values()).sort((a, b) => a.guildName.localeCompare(b.guildName))
  }, [stats])

  // ── Action handlers ───────────────────────────────────────────────────────
  function saveNotes(periodId: string) {
    setNotesSavingId(periodId)
    startTransition(async () => {
      await updatePeriodNotes(periodId, notesById[periodId] ?? '')
      setNotesSavingId(null)
    })
  }

  function handleRestore(periodId: string) {
    setRestoringId(periodId)
    startTransition(async () => {
      await unarchivePeriod(periodId)
      setRestoringId(null)
      setSelectedId(null)
      router.refresh()
    })
  }

  // ── Pill shared classes ───────────────────────────────────────────────────
  const pillActive = 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
  const pillInactive = 'border-border text-muted-foreground hover:text-foreground hover:bg-accent'

  return (
    <div className="flex flex-col h-full p-6 gap-4">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Arsip</h1>
        <p className="text-sm text-muted-foreground">Semua period yang sudah diarsipkan.</p>
      </div>

      {/* Split panel */}
      <div className="flex gap-6 flex-1 min-h-0 overflow-hidden">

        {/* ── LEFT PANEL ───────────────────────────────────────────────── */}
        <div className="flex-1 flex flex-col gap-3 min-w-0 overflow-y-auto">

          {/* Week filter pills */}
          {weekNumbers.length > 1 && (
            <div className="flex flex-wrap gap-1.5 shrink-0">
              <a
                href={selectedGuild ? `/arsip?guild=${selectedGuild}` : '/arsip'}
                className={cn('px-3 py-1 rounded-full text-xs border transition-colors',
                  selectedWeek === null ? pillActive : pillInactive)}
              >
                Semua Minggu
              </a>
              {weekNumbers.map((wn) => (
                <a
                  key={wn}
                  href={`/arsip?week=${wn}${selectedGuild ? `&guild=${selectedGuild}` : ''}`}
                  className={cn('px-3 py-1 rounded-full text-xs border transition-colors',
                    selectedWeek === wn ? pillActive : pillInactive)}
                >
                  W{wn}
                </a>
              ))}
            </div>
          )}

          {/* Guild filter pills */}
          <div className="flex flex-wrap gap-1.5 shrink-0">
            <a
              href={selectedWeek ? `/arsip?week=${selectedWeek}` : '/arsip'}
              className={cn('px-3 py-1 rounded-full text-xs border transition-colors',
                selectedGuild === null ? pillActive : pillInactive)}
            >
              Semua Guild
            </a>
            {guilds.map((g) => (
              <a
                key={g.id}
                href={`/arsip?guild=${g.id}${selectedWeek ? `&week=${selectedWeek}` : ''}`}
                className={cn('px-3 py-1 rounded-full text-xs border transition-colors',
                  selectedGuild === g.id ? pillActive : pillInactive)}
              >
                {g.name}
              </a>
            ))}
          </div>

          {/* Table or empty state */}
          {stats.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border p-8 text-center flex-1 flex items-center justify-center">
              <p className="text-sm text-muted-foreground">Tidak ada period yang diarsipkan.</p>
            </div>
          ) : (
            <div className="border rounded-lg overflow-hidden">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/30">
                    <th className="text-left px-3 py-2.5 text-xs font-medium text-muted-foreground uppercase tracking-wide">
                      Guild
                    </th>
                    <th className="text-left px-3 py-2.5 text-xs font-medium text-muted-foreground uppercase tracking-wide">
                      Period
                    </th>
                    <th className="text-right px-3 py-2.5 text-xs font-medium text-muted-foreground uppercase tracking-wide">
                      WC
                    </th>
                    <th className="text-right px-3 py-2.5 text-xs font-medium text-muted-foreground uppercase tracking-wide">
                      Wing
                    </th>
                    <th className="text-right px-3 py-2.5 text-xs font-medium text-muted-foreground uppercase tracking-wide">
                      Peserta
                    </th>
                    <th className="text-right px-3 py-2.5 text-xs font-medium text-muted-foreground uppercase tracking-wide">
                      Share
                    </th>
                    <th className="text-center px-3 py-2.5 text-xs font-medium text-muted-foreground uppercase tracking-wide">
                      Klaim
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {stats.map(({ period, totalWc, totalWing, participantCount, share, claims }) => {
                    const isSelected = selectedId === period.id
                    const claimedCount = claims.filter((c) => c.is_claimed).length
                    const allClaimed = claims.length > 0 && claimedCount === claims.length

                    return (
                      <tr
                        key={period.id}
                        onClick={() => setSelectedId(isSelected ? null : period.id)}
                        className={cn(
                          'border-b cursor-pointer transition-colors select-none',
                          isSelected ? 'bg-emerald-500/10' : 'hover:bg-muted/10'
                        )}
                      >
                        <td className={cn('px-3 py-2.5 font-medium', isSelected && 'text-emerald-400')}>
                          {period.guilds.name}
                        </td>
                        <td className="px-3 py-2.5 font-mono text-xs text-muted-foreground">
                          {period.schedule_label}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono font-semibold">
                          {totalWc.toLocaleString()}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono text-muted-foreground">
                          {totalWing}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono text-muted-foreground">
                          {participantCount}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono font-medium text-emerald-400">
                          {share.toLocaleString()}
                        </td>
                        <td className="px-3 py-2.5 text-center">
                          {claims.length > 0 ? (
                            <span className={cn('font-mono text-xs', allClaimed ? 'text-emerald-400' : 'text-amber-400')}>
                              {claimedCount}/{claims.length}
                            </span>
                          ) : (
                            <span className="text-muted-foreground/40 text-xs">—</span>
                          )}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* ── RIGHT PANEL ──────────────────────────────────────────────── */}
        <div className="hidden lg:flex w-80 shrink-0 flex-col gap-4 overflow-y-auto">

          {/* Stat cards — always visible */}
          <div className="grid grid-cols-2 gap-2">
            <StatCard
              title="Total Period Arsip"
              value={globalStats.archivedPeriodCount}
              icon={Archive}
              iconColor="text-blue-400"
              iconBg="bg-blue-500/10"
            />
            <StatCard
              title="Total WC Dibagi"
              value={globalStats.totalDistributed}
              icon={Coins}
              iconColor="text-emerald-400"
              iconBg="bg-emerald-500/10"
            />
            <StatCard
              title="Sudah Diklaim"
              value={globalStats.totalClaimed}
              icon={CheckCircle2}
              iconColor="text-emerald-400"
              iconBg="bg-emerald-500/10"
            />
            <StatCard
              title="Belum Diklaim"
              value={globalStats.totalUnclaimed}
              icon={Clock}
              iconColor="text-amber-400"
              iconBg="bg-amber-500/10"
            />
          </div>

          {/* Conditional: period detail OR guild summary */}
          {selectedStat !== null ? (
            /* ── Period detail panel ─────────────────────────────────── */
            <div className="rounded-lg border border-border bg-card p-4 space-y-4">

              {/* Header */}
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold font-mono">{selectedStat.period.schedule_label}</p>
                  <Badge variant="secondary" className="mt-1 text-xs">
                    {selectedStat.period.guilds.name}
                  </Badge>
                </div>
                <button
                  onClick={() => setSelectedId(null)}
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
                  <p className="font-mono font-bold text-sm">{selectedStat.totalWc.toLocaleString()}</p>
                </div>
                <div className="rounded-md border bg-muted/20 p-2">
                  <p className="text-[10px] text-muted-foreground">Wing</p>
                  <p className="font-mono font-bold text-sm">{selectedStat.totalWing}</p>
                </div>
                <div className="rounded-md border bg-muted/20 p-2">
                  <p className="text-[10px] text-muted-foreground">Peserta</p>
                  <p className="font-mono font-bold text-sm">{selectedStat.participantCount}</p>
                </div>
                <div className="rounded-md border bg-muted/20 p-2">
                  <p className="text-[10px] text-muted-foreground">Share / Orang</p>
                  <p className="font-mono font-bold text-sm text-emerald-400">
                    {selectedStat.share.toLocaleString()}
                  </p>
                </div>
              </div>

              {/* Claims sub-table */}
              {selectedStat.claims.length === 0 ? (
                <p className="text-xs text-muted-foreground py-1">
                  Tidak ada data klaim untuk period ini.
                </p>
              ) : (
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-border/50">
                      <th className="text-left py-1.5 font-medium text-muted-foreground">Peserta</th>
                      <th className="text-right py-1.5 font-medium text-muted-foreground">WC</th>
                      <th className="text-center py-1.5 font-medium text-muted-foreground">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedStat.claims.map((claim) => (
                      <tr key={claim.id} className="border-b border-border/30 last:border-0">
                        <td className="py-1.5">{claim.participants?.name ?? '—'}</td>
                        <td className="py-1.5 text-right font-mono">{claim.wc_amount.toLocaleString()}</td>
                        <td className="py-1.5 text-center">
                          <StatusChip status={claim.is_claimed ? 'claimed' : 'unclaimed'} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  {(selectedStat.period.wc_remainder ?? 0) > 0 && (
                    <tfoot>
                      <tr className="border-t border-border/50">
                        <td className="py-1.5 text-muted-foreground">Sisa</td>
                        <td className="py-1.5 text-right font-mono font-medium">
                          {(selectedStat.period.wc_remainder ?? 0).toLocaleString()}
                        </td>
                        <td />
                      </tr>
                    </tfoot>
                  )}
                </table>
              )}

              {/* Notes */}
              <div className="space-y-1 border-t border-border/50 pt-3">
                <label className="text-xs text-muted-foreground">Catatan Period</label>
                <div className="flex gap-2 items-start">
                  <textarea
                    value={notesById[selectedStat.period.id] ?? ''}
                    onChange={(e) =>
                      setNotesById((prev) => ({ ...prev, [selectedStat.period.id]: e.target.value }))
                    }
                    rows={2}
                    className="flex-1 rounded border bg-transparent px-2 py-1 text-xs resize-none focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                    placeholder="Catatan tentang period ini..."
                  />
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => saveNotes(selectedStat.period.id)}
                    disabled={notesSavingId === selectedStat.period.id}
                    className="h-7 text-xs shrink-0"
                  >
                    {notesSavingId === selectedStat.period.id
                      ? <Loader2 className="h-3 w-3 animate-spin" />
                      : 'Simpan'}
                  </Button>
                </div>
              </div>

              {/* Restore */}
              <div className="border-t border-border/50 pt-3">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => handleRestore(selectedStat.period.id)}
                  disabled={restoringId === selectedStat.period.id}
                  className="w-full gap-1.5 h-7 text-xs text-amber-400 border-amber-500/30 hover:bg-amber-500/10"
                >
                  {restoringId === selectedStat.period.id
                    ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    : <RotateCcw className="h-3.5 w-3.5" />}
                  Kembalikan dari Arsip
                </Button>
                <p className="text-[10px] text-muted-foreground mt-1 text-center">
                  Mengembalikan period ke aktif dan menghapus klaim yang sudah dibuat.
                </p>
              </div>
            </div>
          ) : (
            /* ── Per-guild summary ───────────────────────────────────── */
            <div className="space-y-2">
              <p className="text-[10px] font-medium uppercase tracking-widest text-muted-foreground">
                Ringkasan per Guild
              </p>
              {guildSummaries.length === 0 ? (
                <p className="text-xs text-muted-foreground">Pilih period untuk melihat detail.</p>
              ) : (
                <div className="space-y-2">
                  {guildSummaries.map((gs) => (
                    <div key={gs.guildId} className="rounded-lg border border-border bg-card p-3 space-y-1.5">
                      <div className="flex items-center justify-between">
                        <p className="text-sm font-medium">{gs.guildName}</p>
                        <span className="text-xs text-muted-foreground font-mono">
                          {gs.periodCount} period
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-muted-foreground">Total WC</span>
                        <span className="font-mono font-semibold">{gs.totalWc.toLocaleString()}</span>
                      </div>
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-muted-foreground">Klaim</span>
                        <span className={cn(
                          'font-mono font-semibold',
                          gs.totalClaimCount > 0 && gs.claimedCount === gs.totalClaimCount
                            ? 'text-emerald-400'
                            : gs.totalClaimCount > 0
                              ? 'text-amber-400'
                              : 'text-muted-foreground/40'
                        )}>
                          {gs.totalClaimCount > 0
                            ? `${gs.claimedCount}/${gs.totalClaimCount}`
                            : '—'}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
