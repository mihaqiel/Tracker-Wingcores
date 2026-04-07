'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { createPeriod } from '@/lib/actions/periods'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import type { Guild, PeriodWithGuild } from '@/lib/types'

interface PeriodFormProps {
  guilds: Guild[]
  activePeriods: PeriodWithGuild[]
}

export function PeriodForm({ guilds, activePeriods }: PeriodFormProps) {
  const router = useRouter()
  const [guildId, setGuildId] = useState('')
  const [weekNumber, setWeekNumber] = useState('')
  const [periodNumber, setPeriodNumber] = useState<'1' | '2'>('1')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!guildId || !weekNumber) return

    const week = parseInt(weekNumber, 10)
    if (isNaN(week) || week < 1) {
      setError('Nomor minggu tidak valid.')
      return
    }

    setLoading(true)
    setError(null)

    const result = await createPeriod(guildId, week, parseInt(periodNumber, 10) as 1 | 2)

    if ('error' in result) {
      setError(result.error)
      setLoading(false)
      return
    }

    router.push(`/input?periodId=${result.id}`)
  }

  return (
    <div className="space-y-4">
      {/* Active period switcher */}
      {activePeriods.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
            Periode Aktif
          </p>
          <div className="flex flex-wrap gap-2">
            {activePeriods.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => router.push(`/input?periodId=${p.id}`)}
                className="flex items-center gap-2 px-3 py-1.5 rounded-md border border-border bg-muted/30 hover:bg-accent hover:border-accent-foreground/20 transition-colors text-sm"
              >
                <span className="font-medium">{p.guilds.name}</span>
                <Badge variant="outline" className="font-mono text-xs">
                  {p.schedule_label}
                </Badge>
              </button>
            ))}
          </div>
          <Separator />
        </div>
      )}

      {activePeriods.length === 0 && (
        <p className="text-xs text-muted-foreground">
          Belum ada periode aktif. Buat periode baru di bawah.
        </p>
      )}

      {/* Create new period form */}
      <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
        Buat Period Baru
      </p>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-3 gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="guild">Guild</Label>
            <Select value={guildId} onValueChange={(v) => setGuildId(v ?? '')}>
              <SelectTrigger id="guild">
                <SelectValue placeholder="Pilih guild" />
              </SelectTrigger>
              <SelectContent>
                {guilds.map((g) => (
                  <SelectItem key={g.id} value={g.id}>
                    {g.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="week">Minggu ke-</Label>
            <Input
              id="week"
              type="number"
              min={1}
              max={52}
              value={weekNumber}
              onChange={(e) => setWeekNumber(e.target.value)}
              placeholder="mis. 12"
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="period">Periode</Label>
            <Select
              value={periodNumber}
              onValueChange={(v) => { if (v) setPeriodNumber(v as '1' | '2') }}
            >
              <SelectTrigger id="period">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="1">P1 (Rabu–Jum)</SelectItem>
                <SelectItem value="2">P2 (Sab–Sen)</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {error && <p className="text-sm text-destructive">{error}</p>}

        <Button type="submit" disabled={loading || !guildId || !weekNumber}>
          {loading ? 'Membuat...' : 'Buat Period'}
        </Button>
      </form>
    </div>
  )
}
