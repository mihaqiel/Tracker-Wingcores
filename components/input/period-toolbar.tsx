'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { StatusChip } from '@/components/ui/status-chip'
import { CreatePeriodDialog } from '@/components/input/create-period-dialog'
import { Users } from 'lucide-react'
import type { Guild, PeriodWithGuild } from '@/lib/types'

interface PeriodToolbarProps {
  guilds: Guild[]
  activePeriods: PeriodWithGuild[]
  selectedPeriod: PeriodWithGuild | null
}

export function PeriodToolbar({
  guilds,
  activePeriods,
  selectedPeriod,
}: PeriodToolbarProps) {
  const router = useRouter()
  const [filterGuildId, setFilterGuildId] = useState<string>(
    selectedPeriod?.guild_id ?? ''
  )

  const filteredPeriods = filterGuildId
    ? activePeriods.filter((p) => p.guild_id === filterGuildId)
    : activePeriods

  function handleGuildChange(value: string | null) {
    setFilterGuildId(!value || value === '__all__' ? '' : value)
  }

  function handlePeriodChange(periodId: string | null) {
    if (periodId) router.push(`/input?periodId=${periodId}`)
  }

  return (
    <div className="flex items-center gap-2 px-4 py-2.5 border-b bg-card/50 flex-wrap">
      {/* Guild filter */}
      <Select
        value={filterGuildId || '__all__'}
        onValueChange={handleGuildChange}
      >
        <SelectTrigger className="h-8 w-40 text-xs">
          <SelectValue placeholder="Semua Guild" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="__all__">Semua Guild</SelectItem>
          {guilds.map((g) => (
            <SelectItem key={g.id} value={g.id}>
              {g.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      {/* Period selector */}
      <Select
        value={selectedPeriod?.id ?? '__none__'}
        onValueChange={handlePeriodChange}
      >
        <SelectTrigger className="h-8 w-52 text-xs">
          <SelectValue placeholder="Pilih period…" />
        </SelectTrigger>
        <SelectContent>
          {filteredPeriods.length === 0 ? (
            <div className="px-3 py-2 text-xs text-muted-foreground">
              Tidak ada period aktif
            </div>
          ) : (
            filteredPeriods.map((p) => (
              <SelectItem key={p.id} value={p.id}>
                <span className="flex items-center gap-2">
                  <span>{p.guilds.name}</span>
                  <span className="font-mono text-muted-foreground">{p.schedule_label}</span>
                </span>
              </SelectItem>
            ))
          )}
        </SelectContent>
      </Select>

      {/* Selected period badge */}
      {selectedPeriod && (
        <div className="flex items-center gap-1.5">
          <Badge variant="outline" className="font-mono text-xs h-6">
            {selectedPeriod.schedule_label}
          </Badge>
          <StatusChip
            status={selectedPeriod.is_archived ? 'archived' : 'active'}
          />
        </div>
      )}

      {/* Spacer */}
      <div className="flex-1" />

      {/* Actions */}
      <CreatePeriodDialog guilds={guilds} activePeriods={activePeriods} />

      {/* Guild management shortcut */}
      <a
        href="/guilds"
        className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors"
      >
        <Users className="h-3.5 w-3.5" />
        Guild
      </a>
    </div>
  )
}
