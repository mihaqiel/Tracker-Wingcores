'use client'

import { useState, useMemo } from 'react'
import { Users, Clock, CheckCircle2, BarChart2, X } from 'lucide-react'
import { StatCard } from '@/components/ui/stat-card'
import { cn } from '@/lib/utils'
import { DaftarTab } from './daftar-tab'
import { ClaimsTab } from './claims-tab'
import type { RegisteredParticipant, ClaimGroup } from '@/lib/types'

// ─── Right-panel sub-components ──────────────────────────────────────────────

function ParticipantDetailPanel({
  group,
  progressByName,
  onClose,
}: {
  group: ClaimGroup
  progressByName: Record<string, number>
  onClose: () => void
}) {
  const pct = progressByName[group.name] ?? 0

  return (
    <div className="rounded-lg border bg-card p-4 space-y-3">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <span className="font-medium text-sm">{group.name}</span>
        <button
          onClick={onClose}
          className="text-muted-foreground hover:text-foreground transition-colors"
          aria-label="Tutup detail"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Progress bar */}
      <div className="space-y-1">
        <div className="h-1.5 rounded-full bg-muted overflow-hidden">
          <div
            className="h-full bg-emerald-500 rounded-full transition-all"
            style={{ width: `${pct}%` }}
          />
        </div>
        <p className="text-xs text-muted-foreground">{pct}% diklaim</p>
      </div>

      {/* Per-period claim list */}
      <div className="space-y-0.5">
        {group.claims.map((c) => (
          <div
            key={c.id}
            className="flex items-center gap-2 text-xs py-1 border-b border-border/50 last:border-0"
          >
            <span className="font-mono text-muted-foreground flex-1 truncate">
              {c.periods.schedule_label}
            </span>
            <span className="text-muted-foreground text-[10px] shrink-0">
              {c.periods.guilds.name}
            </span>
            <span className="font-mono font-medium shrink-0">
              {c.wc_amount.toLocaleString()}
            </span>
            <span
              className={cn(
                'shrink-0 font-medium',
                c.is_claimed ? 'text-emerald-400' : 'text-amber-400'
              )}
            >
              {c.is_claimed ? 'Diklaim' : 'Pending'}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}

function GuildSummaryPanel({
  guildStats,
}: {
  guildStats: { name: string; totalUnclaimed: number; totalClaimed: number }[]
}) {
  if (guildStats.length === 0) return null

  return (
    <div className="space-y-2">
      <p className="text-[10px] uppercase tracking-widest text-muted-foreground font-medium">
        Ringkasan per Guild
      </p>
      <div className="space-y-2">
        {guildStats.map((gs) => (
          <div key={gs.name} className="rounded-lg border bg-muted/20 p-3 space-y-1.5">
            <p className="text-xs font-medium">{gs.name}</p>
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Pending</span>
              <span className="font-mono text-amber-400">
                {gs.totalUnclaimed.toLocaleString()}
              </span>
            </div>
            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <span>Diklaim</span>
              <span className="font-mono text-emerald-400">
                {gs.totalClaimed.toLocaleString()}
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

// ─── Main component ───────────────────────────────────────────────────────────

interface PesertaClientProps {
  registeredParticipants: RegisteredParticipant[]
  unclaimedGroups: ClaimGroup[]
  claimedGroups: ClaimGroup[]
  progressByName: Record<string, number>
  guildList: { id: string; name: string }[]
  guildStats: { name: string; totalUnclaimed: number; totalClaimed: number }[]
  stats: {
    totalPesertaPending: number
    totalWcPending: number
    totalWcClaimed: number
    progressPct: number
  }
}

export function PesertaClient({
  registeredParticipants,
  unclaimedGroups,
  claimedGroups,
  progressByName,
  guildStats,
  stats,
}: PesertaClientProps) {
  const [activeTab, setActiveTab] = useState<'daftar' | 'claims'>('daftar')
  const [selectedName, setSelectedName] = useState<string | null>(null)

  function switchTab(tab: 'daftar' | 'claims') {
    setActiveTab(tab)
    setSelectedName(null)
  }

  // Merge unclaimed + claimed into one list for lookup in detail panel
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
    return Array.from(map.values())
  }, [unclaimedGroups, claimedGroups])

  const selectedGroup =
    selectedName !== null
      ? (allGroups.find((g) => g.name === selectedName) ?? null)
      : null

  const TAB_LABELS = { daftar: 'Daftar Peserta', claims: 'Claims' } as const

  return (
    <div className="flex flex-col h-full p-6 gap-4">
      {/* Header with inline tab switcher */}
      <div className="flex items-start justify-between gap-4 shrink-0">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Peserta</h1>
          <p className="text-sm text-muted-foreground">
            Kelola daftar peserta dan pantau status klaim.
          </p>
        </div>
        <div className="flex gap-1.5 shrink-0">
          {(['daftar', 'claims'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => switchTab(tab)}
              className={cn(
                'px-3 py-1 rounded-full text-xs border transition-colors',
                activeTab === tab
                  ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                  : 'border-border text-muted-foreground hover:text-foreground hover:bg-accent'
              )}
            >
              {TAB_LABELS[tab]}
            </button>
          ))}
        </div>
      </div>

      {/* Split panel */}
      <div className="flex gap-6 flex-1 min-h-0 overflow-hidden">
        {/* LEFT — content changes per tab */}
        <div className="flex-1 flex flex-col gap-3 min-w-0 overflow-y-auto">
          {activeTab === 'daftar' ? (
            <DaftarTab initialParticipants={registeredParticipants} />
          ) : (
            <ClaimsTab
              unclaimedGroups={unclaimedGroups}
              claimedGroups={claimedGroups}
              progressByName={progressByName}
              selectedName={selectedName}
              onSelectName={setSelectedName}
            />
          )}
        </div>

        {/* RIGHT — stat cards always + conditional detail */}
        <div className="hidden lg:flex w-80 shrink-0 flex-col gap-4 overflow-y-auto">
          {/* Stat cards 2×2 */}
          <div className="grid grid-cols-2 gap-2">
            <StatCard
              title="Terdaftar"
              value={registeredParticipants.length}
              icon={Users}
              iconColor="text-blue-400"
              iconBg="bg-blue-500/10"
            />
            <StatCard
              title="WC Pending"
              value={stats.totalWcPending}
              icon={Clock}
              iconColor="text-amber-400"
              iconBg="bg-amber-500/10"
            />
            <StatCard
              title="WC Diklaim"
              value={stats.totalWcClaimed}
              icon={CheckCircle2}
              iconColor="text-emerald-400"
              iconBg="bg-emerald-500/10"
            />
            <StatCard
              title="Progress"
              value={`${stats.progressPct}%`}
              icon={BarChart2}
              iconColor="text-blue-400"
              iconBg="bg-blue-500/10"
            />
          </div>

          {/* Participant detail OR guild summary */}
          {selectedGroup !== null ? (
            <ParticipantDetailPanel
              group={selectedGroup}
              progressByName={progressByName}
              onClose={() => setSelectedName(null)}
            />
          ) : (
            <GuildSummaryPanel guildStats={guildStats} />
          )}
        </div>
      </div>
    </div>
  )
}
