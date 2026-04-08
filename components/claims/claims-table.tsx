'use client'

import { useState, useTransition } from 'react'
import { toggleClaim, claimAllByName } from '@/lib/actions/claims'
import { Switch } from '@/components/ui/switch'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { ChevronDown, ChevronRight, Loader2 } from 'lucide-react'
import type { ClaimGroup } from '@/lib/types'

interface ClaimsTableProps {
  groups: ClaimGroup[]
  showClaimed?: boolean
  progressByName: Record<string, number>
}

export function ClaimsTable({ groups: initialGroups, showClaimed = false, progressByName }: ClaimsTableProps) {
  const [groups, setGroups] = useState(initialGroups)
  const [loadingIds, setLoadingIds] = useState<Set<string>>(new Set())
  const [recentlyClaimed, setRecentlyClaimed] = useState<Set<string>>(new Set())
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(new Set())
  const [claimAllLoadingNames, setClaimAllLoadingNames] = useState<Set<string>>(new Set())
  const [, startTransition] = useTransition()

  function toggleExpand(name: string) {
    setExpandedGroups((prev) => {
      const next = new Set(prev)
      if (next.has(name)) { next.delete(name) } else { next.add(name) }
      return next
    })
  }

  function handleToggle(claimId: string, newValue: boolean, groupName: string) {
    setLoadingIds((prev) => new Set(prev).add(claimId))

    setGroups((prev) =>
      prev
        .map((group) => {
          if (group.name !== groupName) return group
          const updatedClaims = group.claims.map((c) =>
            c.id === claimId
              ? { ...c, is_claimed: newValue, claimed_at: newValue ? new Date().toISOString() : null }
              : c
          )
          return {
            ...group,
            claims: updatedClaims,
            totalUnclaimed: updatedClaims
              .filter((c) => !c.is_claimed)
              .reduce((sum, c) => sum + c.wc_amount, 0),
          }
        })
        .filter((group) => showClaimed || group.claims.some((c) => !c.is_claimed))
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

  function handleClaimAll(name: string) {
    setClaimAllLoadingNames((prev) => new Set(prev).add(name))
    setGroups((prev) => prev.filter((g) => g.name !== name))

    startTransition(async () => {
      await claimAllByName(name)
      setClaimAllLoadingNames((prev) => {
        const next = new Set(prev)
        next.delete(name)
        return next
      })
    })
  }

  if (groups.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-border p-8 text-center">
        <p className="text-sm font-medium">
          {showClaimed ? 'Belum ada riwayat klaim.' : 'Semua WC sudah diklaim'}
        </p>
        <p className="text-xs text-muted-foreground mt-1">
          {showClaimed ? 'Klaim pertama akan muncul di sini.' : 'Tidak ada klaim yang menunggu.'}
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      {groups.map((group) => {
        const isExpanded = expandedGroups.has(group.name)
        const isClaimingAll = claimAllLoadingNames.has(group.name)
        const visibleClaims = showClaimed
          ? group.claims
          : group.claims.filter((c) => !c.is_claimed)
        const unclaimedPeriodCount = group.claims.filter((c) => !c.is_claimed).length
        const pct = progressByName[group.name] ?? 0

        // Unique guilds for this group's claims
        const guildNames = Array.from(new Set(group.claims.map((c) => c.periods.guilds.name)))

        // For history tab: find most recent claimed_at
        const lastClaimedAt = showClaimed
          ? group.claims
              .map((c) => c.claimed_at ?? '')
              .filter(Boolean)
              .sort()
              .at(-1)
          : null

        return (
          <div key={group.name} className="border rounded-lg overflow-hidden">
            {/* Group header */}
            <div
              className="flex items-center gap-2 px-4 py-3 bg-muted/20 border-b cursor-pointer select-none hover:bg-muted/30 transition-colors"
              onClick={() => toggleExpand(group.name)}
            >
              {isExpanded
                ? <ChevronDown className="h-4 w-4 text-muted-foreground shrink-0" />
                : <ChevronRight className="h-4 w-4 text-muted-foreground shrink-0" />}

              {/* Name + guild badges + progress bar */}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="font-medium text-sm">{group.name}</span>
                  {guildNames.map((gName) => (
                    <Badge
                      key={gName}
                      variant="outline"
                      className="text-[10px] h-4 px-1.5 font-normal shrink-0"
                    >
                      {gName}
                    </Badge>
                  ))}
                  {showClaimed && lastClaimedAt && (
                    <span className="text-xs text-muted-foreground">
                      · {new Date(lastClaimedAt).toLocaleDateString('id-ID')}
                    </span>
                  )}
                </div>
                {/* Progress bar */}
                <div className="flex items-center gap-2 mt-1.5">
                  <div className="flex-1 h-1 bg-muted rounded-full overflow-hidden max-w-[120px]">
                    <div
                      className="h-full bg-emerald-500 rounded-full transition-all duration-300"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="text-[10px] font-mono text-muted-foreground">{pct}%</span>
                </div>
              </div>

              {!showClaimed && (
                <span className="text-xs text-muted-foreground shrink-0">
                  {unclaimedPeriodCount} periode
                </span>
              )}

              <span className="font-mono text-base font-bold shrink-0">
                {group.totalUnclaimed.toLocaleString()} WC
              </span>

              {!showClaimed && (
                <Button
                  size="sm"
                  className="shrink-0 h-7 text-xs"
                  onClick={(e) => { e.stopPropagation(); handleClaimAll(group.name) }}
                  disabled={isClaimingAll}
                >
                  {isClaimingAll && <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" />}
                  Klaim Semua
                </Button>
              )}
            </div>

            {/* Expandable claims breakdown */}
            {isExpanded && (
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
                  {visibleClaims.map((claim) => {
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
                            onCheckedChange={(v) => handleToggle(claim.id, v, group.name)}
                            disabled={isLoading}
                            aria-label={`Tandai klaim ${claim.periods.schedule_label}`}
                          />
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            )}
          </div>
        )
      })}
    </div>
  )
}
