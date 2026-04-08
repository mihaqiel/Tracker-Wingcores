'use client'

import { Fragment, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { ChevronDown, ChevronRight, Loader2, RotateCcw } from 'lucide-react'
import { StatusChip } from '@/components/ui/status-chip'
import { Button } from '@/components/ui/button'
import { updatePeriodNotes, unarchivePeriod } from '@/lib/actions/periods'
import { cn } from '@/lib/utils'
export type { ArsipStat, ArsipClaim } from '@/lib/types'
import type { ArsipStat } from '@/lib/types'

interface ArsipTableProps {
  stats: ArsipStat[]
}

export function ArsipTable({ stats }: ArsipTableProps) {
  const router = useRouter()
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [notesById, setNotesById] = useState<Record<string, string>>(() => {
    const map: Record<string, string> = {}
    for (const s of stats) map[s.period.id] = s.period.notes ?? ''
    return map
  })
  const [notesSavingId, setNotesSavingId] = useState<string | null>(null)
  const [restoringId, setRestoringId] = useState<string | null>(null)
  const [, startTransition] = useTransition()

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
      router.refresh()
    })
  }

  if (stats.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-border p-8 text-center">
        <p className="text-sm text-muted-foreground">Tidak ada period yang diarsipkan.</p>
      </div>
    )
  }

  return (
    <div className="border rounded-lg overflow-hidden">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b bg-muted/30">
            <th className="w-8 px-3 py-2.5" />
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
            const isExpanded = expandedId === period.id
            const claimedCount = claims.filter((c) => c.is_claimed).length
            const totalClaims = claims.length
            const allClaimed = totalClaims > 0 && claimedCount === totalClaims
            const isRestoring = restoringId === period.id

            return (
              <Fragment key={period.id}>
                <tr
                  onClick={() => setExpandedId(isExpanded ? null : period.id)}
                  className={cn(
                    'border-b cursor-pointer transition-colors select-none',
                    isExpanded ? 'bg-muted/20' : 'hover:bg-muted/10'
                  )}
                >
                  <td className="px-3 py-2.5 text-muted-foreground">
                    {isExpanded
                      ? <ChevronDown className="h-3.5 w-3.5" />
                      : <ChevronRight className="h-3.5 w-3.5" />}
                  </td>
                  <td className="px-3 py-2.5 font-medium">{period.guilds.name}</td>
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
                    {totalClaims > 0 ? (
                      <span className={cn(
                        'font-mono text-xs',
                        allClaimed ? 'text-emerald-400' : 'text-amber-400'
                      )}>
                        {claimedCount}/{totalClaims}
                      </span>
                    ) : (
                      <span className="text-muted-foreground/40 text-xs">—</span>
                    )}
                  </td>
                </tr>

                {isExpanded && (
                  <tr className="border-b bg-muted/5">
                    <td colSpan={8} className="px-6 py-3 space-y-3">
                      {/* Claims sub-table */}
                      {claims.length === 0 ? (
                        <p className="text-xs text-muted-foreground py-1">
                          Tidak ada data klaim untuk period ini.
                        </p>
                      ) : (
                        <table className="w-full text-xs">
                          <thead>
                            <tr className="border-b border-border/50">
                              <th className="text-left py-1.5 font-medium text-muted-foreground">
                                Peserta
                              </th>
                              <th className="text-right py-1.5 font-medium text-muted-foreground">
                                WC
                              </th>
                              <th className="text-center py-1.5 font-medium text-muted-foreground">
                                Status
                              </th>
                            </tr>
                          </thead>
                          <tbody>
                            {claims.map((claim) => (
                              <tr key={claim.id} className="border-b border-border/30 last:border-0">
                                <td className="py-1.5">
                                  {claim.participants?.name ?? '—'}
                                </td>
                                <td className="py-1.5 text-right font-mono">
                                  {claim.wc_amount.toLocaleString()}
                                </td>
                                <td className="py-1.5 text-center">
                                  <StatusChip
                                    status={claim.is_claimed ? 'claimed' : 'unclaimed'}
                                  />
                                </td>
                              </tr>
                            ))}
                          </tbody>
                          {(period.wc_remainder ?? 0) > 0 && (
                            <tfoot>
                              <tr className="border-t border-border/50">
                                <td className="py-1.5 text-muted-foreground">Sisa</td>
                                <td className="py-1.5 text-right font-mono font-medium">
                                  {(period.wc_remainder ?? 0).toLocaleString()}
                                </td>
                                <td />
                              </tr>
                            </tfoot>
                          )}
                        </table>
                      )}

                      {/* Period notes */}
                      <div className="pt-2 border-t border-border/50 space-y-1">
                        <label className="text-xs text-muted-foreground">Catatan Period</label>
                        <div className="flex gap-2 items-start">
                          <textarea
                            value={notesById[period.id] ?? ''}
                            onChange={(e) =>
                              setNotesById((prev) => ({ ...prev, [period.id]: e.target.value }))
                            }
                            rows={2}
                            className="flex-1 rounded border bg-transparent px-2 py-1 text-xs resize-none focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                            placeholder="Catatan tentang period ini..."
                          />
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => saveNotes(period.id)}
                            disabled={notesSavingId === period.id}
                            className="h-7 text-xs shrink-0"
                          >
                            {notesSavingId === period.id
                              ? <Loader2 className="h-3 w-3 animate-spin" />
                              : 'Simpan'}
                          </Button>
                        </div>
                      </div>

                      {/* Restore from archive */}
                      <div className="pt-2 border-t border-border/50">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleRestore(period.id)}
                          disabled={isRestoring}
                          className="gap-1.5 h-7 text-xs text-amber-400 border-amber-500/30 hover:bg-amber-500/10"
                        >
                          {isRestoring
                            ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            : <RotateCcw className="h-3.5 w-3.5" />}
                          Kembalikan dari Arsip
                        </Button>
                        <p className="text-[10px] text-muted-foreground mt-1">
                          Mengembalikan period ke aktif dan menghapus klaim yang sudah dibuat.
                        </p>
                      </div>
                    </td>
                  </tr>
                )}
              </Fragment>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
