import { createClient } from '@/lib/supabase/server'
import { ClaimsTable } from '@/components/claims/claims-table'
import type { WcClaimWithDetails } from '@/lib/types'

export default async function ClaimsPage() {
  const supabase = createClient()

  const { data: rawClaims } = await supabase
    .from('wc_claims')
    .select(`
      id, wc_amount, is_claimed, claimed_at, created_at, participant_id, period_id,
      participants!inner(id, name, period_id, created_at),
      periods!inner(id, schedule_label, is_archived, guild_id, week_number, period_number, wc_remainder, created_at, guilds!inner(id, name, created_at))
    `)
    .eq('is_claimed', false)
    .order('wc_amount', { ascending: false })

  const claims = (rawClaims ?? []) as unknown as WcClaimWithDetails[]

  // Group by participant name
  const groupMap = new Map<string, { totalUnclaimed: number; claims: WcClaimWithDetails[] }>()
  for (const claim of claims) {
    const name = claim.participants.name
    if (!groupMap.has(name)) {
      groupMap.set(name, { totalUnclaimed: 0, claims: [] })
    }
    const group = groupMap.get(name)!
    group.totalUnclaimed += claim.wc_amount
    group.claims.push(claim)
  }

  const groups = Array.from(groupMap.entries())
    .map(([name, { totalUnclaimed, claims }]) => ({ name, totalUnclaimed, claims }))
    .sort((a, b) => b.totalUnclaimed - a.totalUnclaimed)

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Claims</h1>
        <p className="text-sm text-muted-foreground">
          WC belum diklaim per peserta. Toggle untuk tandai sudah diklaim.
        </p>
      </div>

      <ClaimsTable groups={groups} />
    </div>
  )
}
