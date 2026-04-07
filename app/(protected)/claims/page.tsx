import { createClient } from '@/lib/supabase/server'
import { ClaimsTable } from '@/components/claims/claims-table'
import { StatusChip } from '@/components/ui/status-chip'
import { cn } from '@/lib/utils'
import type { WcClaimWithDetails } from '@/lib/types'

interface ClaimsPageProps {
  searchParams: Promise<{ tab?: string }>
}

const CLAIM_QUERY = `
  id, wc_amount, is_claimed, claimed_at, created_at, participant_id, period_id,
  participants!inner(id, name, period_id, created_at),
  periods!inner(id, schedule_label, is_archived, guild_id, week_number, period_number, wc_remainder, created_at, guilds!inner(id, name, created_at))
`

function buildGroups(claims: WcClaimWithDetails[]) {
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
  return Array.from(groupMap.entries())
    .map(([name, { totalUnclaimed, claims }]) => ({ name, totalUnclaimed, claims }))
    .sort((a, b) => b.totalUnclaimed - a.totalUnclaimed)
}

export default async function ClaimsPage({ searchParams }: ClaimsPageProps) {
  const supabase = createClient()
  const { tab } = await searchParams
  const showHistory = tab === 'history'

  const { data: rawClaims } = await supabase
    .from('wc_claims')
    .select(CLAIM_QUERY)
    .eq('is_claimed', showHistory ? true : false)
    .order('wc_amount', { ascending: false })

  const claims = (rawClaims ?? []) as unknown as WcClaimWithDetails[]
  const groups = buildGroups(claims)

  const totalWc = groups.reduce((s, g) => s + g.totalUnclaimed, 0)
  const participantCount = groups.length

  // Count for the other tab (badge in tab label)
  const { count: otherCount } = await supabase
    .from('wc_claims')
    .select('*', { count: 'exact', head: true })
    .eq('is_claimed', showHistory ? false : true)

  const unclaimedCount = showHistory ? (otherCount ?? 0) : groups.length
  const historyCount = showHistory ? groups.length : (otherCount ?? 0)

  return (
    <div className="flex-1 overflow-y-auto p-6">
      <div className="max-w-3xl space-y-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Claims</h1>
          <p className="text-sm text-muted-foreground">
            WC per peserta. Toggle untuk tandai sudah diklaim.
          </p>
        </div>

        {/* Tab navigation */}
        <div className="flex border-b border-border">
          <a
            href="/claims"
            className={cn(
              'px-4 py-2.5 text-sm font-medium border-b-2 transition-colors',
              !showHistory
                ? 'border-emerald-500 text-emerald-400'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            )}
          >
            Belum Klaim
            {unclaimedCount > 0 && (
              <span className={cn(
                'ml-1.5 text-xs px-1.5 py-0.5 rounded-full font-mono',
                !showHistory ? 'bg-amber-500/20 text-amber-400' : 'bg-muted text-muted-foreground'
              )}>
                {unclaimedCount}
              </span>
            )}
          </a>
          <a
            href="/claims?tab=history"
            className={cn(
              'px-4 py-2.5 text-sm font-medium border-b-2 transition-colors',
              showHistory
                ? 'border-emerald-500 text-emerald-400'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            )}
          >
            Riwayat
            {historyCount > 0 && (
              <span className={cn(
                'ml-1.5 text-xs px-1.5 py-0.5 rounded-full font-mono',
                showHistory ? 'bg-emerald-500/20 text-emerald-400' : 'bg-muted text-muted-foreground'
              )}>
                {historyCount}
              </span>
            )}
          </a>
        </div>

        {/* Summary banner (only for unclaimed tab) */}
        {!showHistory && groups.length > 0 && (
          <div className="flex items-center gap-3 p-3 bg-amber-500/5 border border-amber-500/20 rounded-lg text-sm flex-wrap">
            <StatusChip status="unclaimed" />
            <span className="text-muted-foreground">
              <span className="font-mono font-medium text-foreground">{participantCount}</span> peserta
              {' · '}
              <span className="font-mono font-medium text-foreground">
                {totalWc.toLocaleString()}
              </span>{' '}
              WC belum diklaim
            </span>
            <a
              href="/rekap"
              className="ml-auto text-xs text-muted-foreground hover:text-foreground transition-colors"
            >
              Lihat Rekap →
            </a>
          </div>
        )}

        <ClaimsTable groups={groups} showClaimed={showHistory} />
      </div>
    </div>
  )
}
