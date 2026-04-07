'use client'

import { useState, useTransition } from 'react'
import { toggleClaim } from '@/lib/actions/claims'
import { Switch } from '@/components/ui/switch'
import { Badge } from '@/components/ui/badge'
import type { WcClaimWithDetails } from '@/lib/types'

interface ClaimGroup {
  name: string
  totalUnclaimed: number
  claims: WcClaimWithDetails[]
}

interface ClaimsTableProps {
  groups: ClaimGroup[]
}

export function ClaimsTable({ groups: initialGroups }: ClaimsTableProps) {
  const [groups, setGroups] = useState(initialGroups)
  const [, startTransition] = useTransition()

  function handleToggle(claimId: string, newValue: boolean) {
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

    startTransition(async () => {
      await toggleClaim(claimId, newValue)
    })
  }

  if (groups.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        Semua WC sudah diklaim.
      </p>
    )
  }

  return (
    <div className="space-y-6">
      {groups.map((group) => (
        <div key={group.name} className="border rounded-lg overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3 bg-muted/30 border-b">
            <span className="font-medium text-sm">{group.name}</span>
            <div className="flex items-center gap-2">
              <span className="text-xs text-muted-foreground">Total unclaimed:</span>
              <Badge variant="outline" className="font-mono">
                {group.totalUnclaimed.toLocaleString()}
              </Badge>
            </div>
          </div>
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b bg-muted/10">
                <th className="text-left px-4 py-2 font-medium text-muted-foreground">
                  Period
                </th>
                <th className="text-left px-4 py-2 font-medium text-muted-foreground">
                  Guild
                </th>
                <th className="text-right px-4 py-2 font-medium text-muted-foreground">
                  WC
                </th>
                <th className="px-4 py-2 font-medium text-muted-foreground text-center">
                  Diklaim
                </th>
              </tr>
            </thead>
            <tbody>
              {group.claims.filter((c) => !c.is_claimed).map((claim) => (
                <tr key={claim.id} className="border-b last:border-0 hover:bg-muted/10">
                  <td className="px-4 py-2.5 font-mono text-xs">
                    {claim.periods.schedule_label}
                  </td>
                  <td className="px-4 py-2.5 text-muted-foreground">
                    {claim.periods.guilds.name}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono font-medium">
                    {claim.wc_amount.toLocaleString()}
                  </td>
                  <td className="px-4 py-2.5 text-center">
                    <Switch
                      checked={claim.is_claimed}
                      onCheckedChange={(v) => handleToggle(claim.id, v)}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
    </div>
  )
}
