'use client'

import { useState, useMemo } from 'react'
import { Badge } from '@/components/ui/badge'
import { cn } from '@/lib/utils'
import type { ClaimGroup } from '@/lib/types'

interface ClaimsTabProps {
  unclaimedGroups: ClaimGroup[]
  claimedGroups: ClaimGroup[]
  progressByName: Record<string, number>
  selectedName: string | null
  onSelectName: (name: string | null) => void
}

export function ClaimsTab({
  unclaimedGroups,
  claimedGroups,
  progressByName,
  selectedName,
  onSelectName,
}: ClaimsTabProps) {
  const [activeFilter, setActiveFilter] = useState<'pending' | 'all'>('pending')

  const allGroups = useMemo(() => {
    const map = new Map<string, ClaimGroup>()
    for (const g of [...unclaimedGroups, ...claimedGroups]) {
      if (!map.has(g.name)) {
        map.set(g.name, { name: g.name, totalUnclaimed: 0, claims: [] })
      }
      const entry = map.get(g.name)!
      entry.totalUnclaimed += g.totalUnclaimed
      entry.claims = [...entry.claims, ...g.claims]
    }
    return Array.from(map.values()).sort((a, b) => b.totalUnclaimed - a.totalUnclaimed)
  }, [unclaimedGroups, claimedGroups])

  const displayGroups = activeFilter === 'pending' ? unclaimedGroups : allGroups

  if (unclaimedGroups.length === 0 && claimedGroups.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-border p-8 text-center flex-1 flex items-center justify-center">
        <p className="text-sm text-muted-foreground">Belum ada data klaim.</p>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-3">
      {/* Filter pills */}
      <div className="flex flex-wrap gap-1.5 shrink-0">
        <button
          onClick={() => setActiveFilter('pending')}
          className={cn(
            'px-3 py-1 rounded-full text-xs border transition-colors',
            activeFilter === 'pending'
              ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
              : 'border-border text-muted-foreground hover:text-foreground hover:bg-accent'
          )}
        >
          Pending ({unclaimedGroups.length})
        </button>
        <button
          onClick={() => setActiveFilter('all')}
          className={cn(
            'px-3 py-1 rounded-full text-xs border transition-colors',
            activeFilter === 'all'
              ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
              : 'border-border text-muted-foreground hover:text-foreground hover:bg-accent'
          )}
        >
          Semua ({allGroups.length})
        </button>
      </div>

      {displayGroups.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border p-8 text-center">
          <p className="text-sm text-muted-foreground">Tidak ada WC yang pending.</p>
        </div>
      ) : (
        <div className="border rounded-lg overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-muted/30">
                <th className="px-3 py-2 text-left text-xs font-medium text-muted-foreground">
                  Nama
                </th>
                <th className="px-3 py-2 text-right text-xs font-medium text-muted-foreground">
                  WC Pending
                </th>
                <th className="px-3 py-2 text-center text-xs font-medium text-muted-foreground">
                  Progress
                </th>
                <th className="px-3 py-2 text-center text-xs font-medium text-muted-foreground">
                  Guild
                </th>
                <th className="px-3 py-2 text-right text-xs font-medium text-muted-foreground">
                  Period
                </th>
              </tr>
            </thead>
            <tbody>
              {displayGroups.map((group) => {
                const isSelected = selectedName === group.name
                const pct = progressByName[group.name] ?? 0
                const guilds = Array.from(
                  new Set(group.claims.map((c) => c.periods.guilds.name))
                )
                return (
                  <tr
                    key={group.name}
                    onClick={() => onSelectName(isSelected ? null : group.name)}
                    className={cn(
                      'border-b cursor-pointer transition-colors select-none',
                      isSelected ? 'bg-emerald-500/10' : 'hover:bg-muted/10'
                    )}
                  >
                    <td
                      className={cn(
                        'px-3 py-2.5 font-medium',
                        isSelected && 'text-emerald-400'
                      )}
                    >
                      {group.name}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono text-amber-400">
                      {group.totalUnclaimed > 0
                        ? group.totalUnclaimed.toLocaleString()
                        : <span className="text-muted-foreground/40">—</span>}
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="h-1.5 rounded-full bg-muted overflow-hidden w-16 mx-auto">
                        <div
                          className="h-full bg-emerald-500 rounded-full transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="flex flex-wrap gap-0.5 justify-center">
                        {guilds.map((g) => (
                          <Badge
                            key={g}
                            variant="outline"
                            className="text-[10px] px-1.5 py-0 h-4"
                          >
                            {g}
                          </Badge>
                        ))}
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono text-muted-foreground text-xs">
                      {group.claims.length}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
