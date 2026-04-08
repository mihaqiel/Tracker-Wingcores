import { createClient } from '@/lib/supabase/server'
import { ClaimsClient } from '@/components/claims/claims-client'
import type { WcClaimWithDetails, ClaimGroup } from '@/lib/types'

const CLAIM_QUERY = `
  id, wc_amount, is_claimed, claimed_at, created_at, participant_id, period_id,
  participants!inner(id, name, period_id, created_at),
  periods!inner(id, schedule_label, is_archived, guild_id, week_number, period_number, wc_remainder, created_at, guilds!inner(id, name, created_at))
`

function buildGroups(claims: WcClaimWithDetails[]): ClaimGroup[] {
  const groupMap = new Map<string, { totalUnclaimed: number; claims: WcClaimWithDetails[] }>()
  for (const claim of claims) {
    const name = claim.participants.name
    if (!groupMap.has(name)) groupMap.set(name, { totalUnclaimed: 0, claims: [] })
    const group = groupMap.get(name)!
    group.totalUnclaimed += claim.wc_amount
    group.claims.push(claim)
  }
  return Array.from(groupMap.entries())
    .map(([name, { totalUnclaimed, claims }]) => ({ name, totalUnclaimed, claims }))
    .sort((a, b) => b.totalUnclaimed - a.totalUnclaimed)
}

export default async function ClaimsPage() {
  const supabase = createClient()

  const [{ data: rawUnclaimed }, { data: rawClaimed }] = await Promise.all([
    supabase.from('wc_claims').select(CLAIM_QUERY).eq('is_claimed', false).order('wc_amount', { ascending: false }),
    supabase.from('wc_claims').select(CLAIM_QUERY).eq('is_claimed', true).order('claimed_at', { ascending: false }),
  ])

  const unclaimedClaims = (rawUnclaimed ?? []) as unknown as WcClaimWithDetails[]
  const claimedClaims   = (rawClaimed  ?? []) as unknown as WcClaimWithDetails[]

  const unclaimedGroups = buildGroups(unclaimedClaims)
  const claimedGroups   = buildGroups(claimedClaims)

  // ── Stat card values ────────────────────────────────────────
  const totalWcPending = unclaimedGroups.reduce((s, g) => s + g.totalUnclaimed, 0)
  const totalWcClaimed = claimedClaims.reduce((s, c) => s + c.wc_amount, 0)
  const totalWcAll     = totalWcPending + totalWcClaimed
  const progressPct    = totalWcAll > 0 ? Math.round((totalWcClaimed / totalWcAll) * 100) : 0

  // ── Per-person progress % (claimed / total) ──────────────────
  const totalByName:   Record<string, number> = {}
  const claimedByName: Record<string, number> = {}
  for (const c of [...unclaimedClaims, ...claimedClaims]) {
    totalByName[c.participants.name] = (totalByName[c.participants.name] ?? 0) + c.wc_amount
    if (c.is_claimed) {
      claimedByName[c.participants.name] = (claimedByName[c.participants.name] ?? 0) + c.wc_amount
    }
  }
  const progressByName: Record<string, number> = {}
  for (const name of Object.keys(totalByName)) {
    progressByName[name] = Math.round(((claimedByName[name] ?? 0) / totalByName[name]) * 100)
  }

  // ── Guild list + per-guild WC stats ──────────────────────────
  const guildMap = new Map<string, { name: string; totalUnclaimed: number; totalClaimed: number }>()
  for (const c of [...unclaimedClaims, ...claimedClaims]) {
    const g = c.periods.guilds
    if (!guildMap.has(g.id)) guildMap.set(g.id, { name: g.name, totalUnclaimed: 0, totalClaimed: 0 })
    const entry = guildMap.get(g.id)!
    if (c.is_claimed) entry.totalClaimed   += c.wc_amount
    else              entry.totalUnclaimed += c.wc_amount
  }

  const guildList = Array.from(guildMap.entries())
    .map(([id, v]) => ({ id, name: v.name }))
    .sort((a, b) => a.name.localeCompare(b.name))

  const guildStats = Array.from(guildMap.values())
    .sort((a, b) => a.name.localeCompare(b.name))

  return (
    <div className="flex-1 overflow-hidden">
      <ClaimsClient
        unclaimedGroups={unclaimedGroups}
        claimedGroups={claimedGroups}
        progressByName={progressByName}
        guildList={guildList}
        guildStats={guildStats}
        stats={{
          totalPesertaPending: unclaimedGroups.length,
          totalWcPending,
          totalWcClaimed,
          progressPct,
        }}
      />
    </div>
  )
}
