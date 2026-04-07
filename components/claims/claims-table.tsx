'use client'

import { useState, useTransition } from 'react'
import { toggleClaim } from '@/lib/actions/claims'
import { Switch } from '@/components/ui/switch'
import type { WcClaimWithDetails } from '@/lib/types'

interface ClaimGroup {
  name: string
  totalUnclaimed: number
  claims: WcClaimWithDetails[]
}

interface ClaimsTableProps {
  groups: ClaimGroup[]
  /** When true, shows all claims (including already-claimed). Used for history tab. */
  showClaimed?: boolean
}

export function ClaimsTable({ groups: initialGroups, showClaimed = false }: ClaimsTableProps) {
  const [groups, setGroups] = useState(initialGroups)
  const [loadingIds, setLoadingIds] = useState<Set<string>>(new Set())
  const [recentlyClaimed, setRecentlyClaimed] = useState<Set<string>>(new Set())
  const [, startTransition] = useTransition()

  function handleToggle(claimId: string, newValue: boolean) {
    setLoadingIds((prev) => new Set(prev).add(claimId))

    // Optimistic update
    setGroups((prev) =>
      prev
        .map((group) => ({
          ...group,
          claims: group.claims.map((c) =>
            c.id === claimId
              ? { ...c, is_claimed: newValue, claimed_at: newValue ? new Date().toISOString() : null }
              : c
          ),
          totalUnclaimed: group.claims
            .map((c) => (c.id === claimId ? { ...c, is_claimed: newValue } : c))
            .filter((c) => !c.is_claimed)
            .reduce((sum, c) => sum + c.wc_amount, 0),
        }))
        .filter((group) => group.claims.some((c) => !c.is_claimed))
    )

    if (newValue) {
      setRecentlyClaimed((prev) => new Set(prev).add(claimId))
      setTimeout(() => {
        setRecentlyClaimed((prev) => {
          const next = new Set(prev)
          next.delete(claimId)
          return next
        })
      }, 1500)
    }

    startTransition(async () => {
      await toggleClaim(claimId, newValue)
      setLoadingIds((prev) => {
        const next = new Set(prev)
        next.delete(claimId)
        return next
      })
    })
  }

  if (groups.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-border p-8 text-center">
        <p className="text-sm font-medium">Semua WC sudah diklaim</p>
        <p className="text-xs text-muted-foreground mt-1">
          Tidak ada klaim yang menunggu.
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-5">
      {groups.map((group) => {
        const unclaimed = showClaimed ? group.claims : group.claims.filter((c) => !c.is_claimed)
        return (
          <div key={group.name} className="border rounded-lg overflow-hidden">
            {/* Group header */}
            <div className="flex items-center justify-between px-4 py-3 bg-muted/20 border-b">
              <span className="font-medium text-sm">{group.name}</span>
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/20 bg-amber-500/10 px-2 py-0.5 text-xs font-medium text-amber-400">
                  {unclaimed.length} {showClaimed ? 'klaim' : 'belum klaim'}
                </span>
                <span className="font-mono text-sm font-semibold">
                  {group.totalUnclaimed.toLocaleString()}
                </span>
              </div>
            </div>

            {/* Claims table */}
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b bg-muted/10">
                  <th className="text-left px-4 py-2 text-xs font-medium text-muted-foreground uppercase tracking-wide">
                    Period
                  </th>
                  <th className="text-left px-4 py-2 text-xs font-medium text-muted-foreground uppercase tracking-wide">
                    Guild
                  </th>
                  <th className="text-right px-4 py-2 text-xs font-medium text-muted-foreground uppercase tracking-wide">
                    WC
                  </th>
                  <th className="px-4 py-2 text-xs font-medium text-muted-foreground uppercase tracking-wide text-center">
                    Diklaim
                  </th>
                </tr>
              </thead>
              <tbody>
                {unclaimed.map((claim) => {
                  const isLoading = loadingIds.has(claim.id)
                  const justClaimed = recentlyClaimed.has(claim.id)
                  return (
                    <tr
                      key={claim.id}
                      className={`border-b last:border-0 transition-colors ${
                        justClaimed ? 'bg-emerald-500/10' : 'hover:bg-muted/10'
                      }`}
                    >
                      <td className="px-4 py-2.5 font-mono text-xs text-muted-foreground">
                        {claim.periods.schedule_label}
                      </td>
                      <td className="px-4 py-2.5 text-muted-foreground">
                        {claim.periods.guilds.name}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono font-semibold">
                        {claim.wc_amount.toLocaleString()}
                      </td>
                      <td className="px-4 py-2.5 text-center">
                        <Switch
                          checked={claim.is_claimed}
                          onCheckedChange={(v) => handleToggle(claim.id, v)}
                          disabled={isLoading}
                          aria-label={`Tandai klaim ${claim.periods.schedule_label}`}
                        />
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )
      })}
    </div>
  )
}
