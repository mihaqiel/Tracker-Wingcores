'use client'

import { useState, useMemo } from 'react'
import { ClaimsTable } from '@/components/claims/claims-table'
import { StatCard } from '@/components/ui/stat-card'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'
import { Users, Clock, CheckCircle2, TrendingUp } from 'lucide-react'
import type { ClaimGroup } from '@/lib/types'

interface GuildStat {
  name: string
  totalUnclaimed: number
  totalClaimed: number
}

interface ClaimsStats {
  totalPesertaPending: number
  totalWcPending: number
  totalWcClaimed: number
  progressPct: number
}

interface ClaimsClientProps {
  unclaimedGroups: ClaimGroup[]
  claimedGroups: ClaimGroup[]
  progressByName: Record<string, number>
  guildList: { id: string; name: string }[]
  guildStats: GuildStat[]
  stats: ClaimsStats
}

export function ClaimsClient({
  unclaimedGroups,
  claimedGroups,
  progressByName,
  guildList,
  guildStats,
  stats,
}: ClaimsClientProps) {
  const [activeTab, setActiveTab] = useState<'pending' | 'history'>('pending')
  const [activeGuildId, setActiveGuildId] = useState<string | null>(null)
  const [searchQuery, setSearchQuery] = useState('')

  const baseGroups = activeTab === 'pending' ? unclaimedGroups : claimedGroups

  const filteredGroups = useMemo(
    () =>
      baseGroups
        .filter((g) =>
          !searchQuery || g.name.toLowerCase().includes(searchQuery.toLowerCase())
        )
        .filter((g) =>
          !activeGuildId || g.claims.some((c) => c.periods.guilds.id === activeGuildId)
        ),
    [baseGroups, searchQuery, activeGuildId]
  )

  function toggleGuild(id: string) {
    setActiveGuildId((prev) => (prev === id ? null : id))
  }

  return (
    <div className="flex flex-col h-full p-6 gap-4">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Claims</h1>
        <p className="text-sm text-muted-foreground">
          WC per peserta. Toggle untuk tandai sudah diklaim.
        </p>
      </div>

      {/* Split panel */}
      <div className="flex gap-6 flex-1 min-h-0 overflow-hidden">

        {/* ── LEFT: claims list ────────────────────────── */}
        <div className="flex-1 flex flex-col gap-3 min-w-0 overflow-y-auto">
          {/* Tab strip */}
          <div className="flex border-b border-border shrink-0">
            <button
              onClick={() => setActiveTab('pending')}
              className={cn(
                'px-4 py-2.5 text-sm font-medium border-b-2 transition-colors',
                activeTab === 'pending'
                  ? 'border-emerald-500 text-emerald-400'
                  : 'border-transparent text-muted-foreground hover:text-foreground'
              )}
            >
              Belum Klaim
              {unclaimedGroups.length > 0 && (
                <span className={cn(
                  'ml-1.5 text-xs px-1.5 py-0.5 rounded-full font-mono',
                  activeTab === 'pending'
                    ? 'bg-amber-500/20 text-amber-400'
                    : 'bg-muted text-muted-foreground'
                )}>
                  {unclaimedGroups.length}
                </span>
              )}
            </button>
            <button
              onClick={() => setActiveTab('history')}
              className={cn(
                'px-4 py-2.5 text-sm font-medium border-b-2 transition-colors',
                activeTab === 'history'
                  ? 'border-emerald-500 text-emerald-400'
                  : 'border-transparent text-muted-foreground hover:text-foreground'
              )}
            >
              Riwayat
              {claimedGroups.length > 0 && (
                <span className={cn(
                  'ml-1.5 text-xs px-1.5 py-0.5 rounded-full font-mono',
                  activeTab === 'history'
                    ? 'bg-emerald-500/20 text-emerald-400'
                    : 'bg-muted text-muted-foreground'
                )}>
                  {claimedGroups.length}
                </span>
              )}
            </button>
          </div>

          {/* Search */}
          <Input
            placeholder="Cari nama peserta…"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="h-8 text-sm shrink-0"
          />

          {/* Claims accordion */}
          <ClaimsTable
            key={`${activeTab}-${activeGuildId ?? 'all'}`}
            groups={filteredGroups}
            showClaimed={activeTab === 'history'}
            progressByName={progressByName}
          />
        </div>

        {/* ── RIGHT: sidebar ───────────────────────────── */}
        <div className="hidden lg:flex w-72 shrink-0 flex-col gap-5 overflow-y-auto">

          {/* Stat cards */}
          <div className="grid grid-cols-2 gap-3">
            <StatCard
              title="Peserta Pending"
              value={stats.totalPesertaPending}
              icon={Users}
              iconColor="text-amber-400"
              iconBg="bg-amber-500/10"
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
              icon={TrendingUp}
              iconColor="text-sky-400"
              iconBg="bg-sky-500/10"
            />
          </div>

          {/* Guild filter pills */}
          {guildList.length > 1 && (
            <div className="space-y-2">
              <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-widest">
                Filter Guild
              </p>
              <div className="flex flex-wrap gap-1.5">
                <button
                  onClick={() => setActiveGuildId(null)}
                  className={cn(
                    'px-2.5 py-1 text-xs rounded-md font-medium transition-colors',
                    !activeGuildId
                      ? 'bg-primary text-primary-foreground'
                      : 'text-muted-foreground hover:text-foreground hover:bg-accent'
                  )}
                >
                  Semua
                </button>
                {guildList.map((g) => (
                  <button
                    key={g.id}
                    onClick={() => toggleGuild(g.id)}
                    className={cn(
                      'px-2.5 py-1 text-xs rounded-md font-medium transition-colors',
                      activeGuildId === g.id
                        ? 'bg-primary text-primary-foreground'
                        : 'text-muted-foreground hover:text-foreground hover:bg-accent'
                    )}
                  >
                    {g.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Per-guild WC breakdown */}
          {guildStats.length > 0 && (
            <div className="space-y-2">
              <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-widest">
                WC per Guild
              </p>
              <div className="border rounded-md overflow-hidden">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b bg-muted/30">
                      <th className="text-left px-3 py-2 font-medium text-muted-foreground">Guild</th>
                      <th className="text-right px-3 py-2 font-medium text-muted-foreground">Pending</th>
                      <th className="text-right px-3 py-2 font-medium text-muted-foreground">Diklaim</th>
                    </tr>
                  </thead>
                  <tbody>
                    {guildStats.map((s) => (
                      <tr key={s.name} className="border-b last:border-0 hover:bg-muted/10">
                        <td className="px-3 py-2 font-medium">{s.name}</td>
                        <td className="px-3 py-2 text-right font-mono text-amber-400">
                          {s.totalUnclaimed > 0 ? s.totalUnclaimed.toLocaleString() : '—'}
                        </td>
                        <td className="px-3 py-2 text-right font-mono text-emerald-400">
                          {s.totalClaimed > 0 ? s.totalClaimed.toLocaleString() : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
