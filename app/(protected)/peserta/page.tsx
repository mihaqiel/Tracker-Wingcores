import { createClient } from '@/lib/supabase/server'
import { PesertaClient } from '@/components/peserta/peserta-client'
import type { WcClaimWithDetails, ClaimGroup } from '@/lib/types'

const CLAIM_SELECT =
  'id,wc_amount,is_claimed,claimed_at,created_at,participant_id,period_id,' +
  'participants!inner(id,name,period_id,created_at),' +
  'periods!inner(id,schedule_label,guild_id,wc_remainder,is_archived,notes,week_number,period_number,created_at,guilds!inner(id,name,notes,created_at))'

function buildGroups(claims: WcClaimWithDetails[]): ClaimGroup[] {
  const map = new Map<string, ClaimGroup>()
  for (const c of claims) {
    const name = c.participants.name
    if (!map.has(name)) map.set(name, { name, totalUnclaimed: 0, claims: [] })
    const g = map.get(name)!
    g.claims.push(c)
    if (!c.is_claimed) g.totalUnclaimed += c.wc_amount
  }
  return Array.from(map.values()).sort((a, b) => b.totalUnclaimed - a.totalUnclaimed)
}

export default async function PesertaPage() {
  const supabase = createClient()

  const [
    { data: registeredParticipants },
    { data: rawUnclaimed },
    { data: rawClaimed },
  ] = await Promise.all([
    supabase.from('registered_participants').select('*').order('name'),
    supabase
      .from('wc_claims')
      .select(CLAIM_SELECT)
      .eq('is_claimed', false)
      .order('wc_amount', { ascending: false }),
    supabase
      .from('wc_claims')
      .select(CLAIM_SELECT)
      .eq('is_claimed', true)
      .order('claimed_at', { ascending: false }),
  ])

  const unclaimedGroups = buildGroups(
    (rawUnclaimed ?? []) as unknown as WcClaimWithDetails[]
  )
  const claimedGroups = buildGroups(
    (rawClaimed ?? []) as unknown as WcClaimWithDetails[]
  )

  // Per-person progress %
  const totalByName: Record<string, number> = {}
  const claimedByName: Record<string, number> = {}
  for (const c of [
    ...((rawUnclaimed ?? []) as unknown as WcClaimWithDetails[]),
    ...((rawClaimed ?? []) as unknown as WcClaimWithDetails[]),
  ]) {
    totalByName[c.participants.name] = (totalByName[c.participants.name] ?? 0) + c.wc_amount
    if (c.is_claimed)
      claimedByName[c.participants.name] =
        (claimedByName[c.participants.name] ?? 0) + c.wc_amount
  }
  const progressByName: Record<string, number> = {}
  for (const name of Object.keys(totalByName)) {
    progressByName[name] = Math.round(
      ((claimedByName[name] ?? 0) / totalByName[name]) * 100
    )
  }

  // Guild stats
  const guildMap = new Map<
    string,
    { name: string; totalUnclaimed: number; totalClaimed: number }
  >()
  for (const c of [
    ...((rawUnclaimed ?? []) as unknown as WcClaimWithDetails[]),
    ...((rawClaimed ?? []) as unknown as WcClaimWithDetails[]),
  ]) {
    const g = c.periods.guilds
    if (!guildMap.has(g.id))
      guildMap.set(g.id, { name: g.name, totalUnclaimed: 0, totalClaimed: 0 })
    const entry = guildMap.get(g.id)!
    if (c.is_claimed) entry.totalClaimed += c.wc_amount
    else entry.totalUnclaimed += c.wc_amount
  }
  const guildList = Array.from(guildMap.entries())
    .map(([id, v]) => ({ id, name: v.name }))
    .sort((a, b) => a.name.localeCompare(b.name))
  const guildStats = Array.from(guildMap.values()).sort((a, b) =>
    a.name.localeCompare(b.name)
  )

  // Summary stats
  const totalWcPending = unclaimedGroups.reduce((s, g) => s + g.totalUnclaimed, 0)
  const totalWcClaimed = ((rawClaimed ?? []) as unknown as WcClaimWithDetails[]).reduce(
    (s, c) => s + c.wc_amount,
    0
  )
  const totalWcAll = totalWcPending + totalWcClaimed
  const progressPct = totalWcAll > 0 ? Math.round((totalWcClaimed / totalWcAll) * 100) : 0

  return (
    <div className="flex-1 overflow-hidden">
      <PesertaClient
        registeredParticipants={registeredParticipants ?? []}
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
