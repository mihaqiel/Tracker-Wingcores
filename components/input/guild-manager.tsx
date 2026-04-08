'use client'

import { useState, useTransition, useRef } from 'react'
import { createGuild, updateGuild, updateGuildNotes, deleteGuild } from '@/lib/actions/guilds'
import { saveGuildMembers } from '@/lib/actions/guild-members'
import { RosterImportDialog } from '@/components/input/roster-import-dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Check, Loader2, Pencil, Trash2, Users } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { Guild, GuildMember } from '@/lib/types'

interface PeriodSummary {
  id: string
  schedule_label: string
  is_archived: boolean
  created_at: string
}

interface GuildManagerProps {
  initialGuilds: Guild[]
  initialMembersByGuild: Record<string, GuildMember[]>
  participationByGuild?: Record<string, Record<string, number>>
  totalPeriodsByGuild?: Record<string, number>
  wcByGuild?: Record<string, number>
  periodsByGuild?: Record<string, PeriodSummary[]>
  participantsByPeriod?: Record<string, number>
  wcByPeriod?: Record<string, number>
}

type RosterSaveState = 'idle' | 'saving' | 'saved'

function computeAvgParticipation(
  participation: Record<string, number> | undefined,
  totalPeriods: number,
  filledSlots: string[]
): number | null {
  if (!participation || totalPeriods === 0 || filledSlots.length === 0) return null
  const total = filledSlots.reduce((sum, name) => sum + (participation[name] ?? 0), 0)
  return Math.round((total / filledSlots.length / totalPeriods) * 100)
}

export function GuildManager({
  initialGuilds,
  initialMembersByGuild,
  participationByGuild,
  totalPeriodsByGuild,
  wcByGuild,
  periodsByGuild,
  participantsByPeriod,
  wcByPeriod,
}: GuildManagerProps) {
  const [guilds, setGuilds] = useState(initialGuilds)
  const [membersByGuild, setMembersByGuild] = useState<Record<string, string[]>>(() => {
    const map: Record<string, string[]> = {}
    for (const [guildId, members] of Object.entries(initialMembersByGuild)) {
      const slots = Array(30).fill('') as string[]
      for (const m of members) {
        if (m.position >= 1 && m.position <= 30) slots[m.position - 1] = m.name
      }
      map[guildId] = slots
    }
    return map
  })
  const [notesByGuild, setNotesByGuild] = useState<Record<string, string>>(() => {
    const map: Record<string, string> = {}
    for (const g of initialGuilds) map[g.id] = g.notes ?? ''
    return map
  })
  const [notesSavingId, setNotesSavingId] = useState<string | null>(null)
  const [selectedGuildId, setSelectedGuildId] = useState<string | null>(
    initialGuilds.length === 1 ? initialGuilds[0].id : null
  )
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editingName, setEditingName] = useState('')
  const [newGuildName, setNewGuildName] = useState('')
  const [addError, setAddError] = useState<string | null>(null)
  const [rosterSaveStates, setRosterSaveStates] = useState<Record<string, RosterSaveState>>({})
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [, startTransition] = useTransition()
  const editInputRef = useRef<HTMLInputElement>(null)

  // ── Derived values for selected guild ────────────────────────
  const selectedGuild = guilds.find((g) => g.id === selectedGuildId) ?? null
  const slots = selectedGuildId ? (membersByGuild[selectedGuildId] ?? Array(30).fill('')) : []
  const filledSlots = slots.filter(Boolean) as string[]
  const guildParticipation = selectedGuildId ? participationByGuild?.[selectedGuildId] : undefined
  const totalPeriods = selectedGuildId ? (totalPeriodsByGuild?.[selectedGuildId] ?? 0) : 0
  const rosterState = selectedGuildId ? (rosterSaveStates[selectedGuildId] ?? 'idle') : 'idle'
  const guildPeriods = selectedGuildId ? (periodsByGuild?.[selectedGuildId] ?? []) : []

  // ── Handlers ─────────────────────────────────────────────────
  function startEdit(guild: Guild) {
    setEditingId(guild.id)
    setEditingName(guild.name)
    setTimeout(() => editInputRef.current?.select(), 0)
  }

  function commitEdit(guildId: string) {
    if (!editingName.trim()) { setEditingId(null); return }
    const original = guilds.find((g) => g.id === guildId)
    if (original?.name === editingName.trim()) { setEditingId(null); return }
    startTransition(async () => {
      const result = await updateGuild(guildId, editingName.trim())
      if ('error' in result) { setEditingId(null); return }
      setGuilds((prev) => prev.map((g) => g.id === guildId ? { ...g, name: editingName.trim() } : g))
      setEditingId(null)
    })
  }

  function handleEditKeyDown(e: React.KeyboardEvent, guildId: string) {
    if (e.key === 'Enter') { e.preventDefault(); commitEdit(guildId) }
    else if (e.key === 'Escape') setEditingId(null)
  }

  function handleAdd(e: React.FormEvent) {
    e.preventDefault()
    if (!newGuildName.trim()) return
    setAddError(null)
    startTransition(async () => {
      const result = await createGuild(newGuildName.trim())
      if ('error' in result) { setAddError(result.error); return }
      const newGuild: Guild = {
        id: result.id,
        name: newGuildName.trim(),
        notes: null,
        created_at: new Date().toISOString(),
      }
      setGuilds((prev) => [...prev, newGuild])
      setMembersByGuild((prev) => ({ ...prev, [result.id]: Array(30).fill('') }))
      setNotesByGuild((prev) => ({ ...prev, [result.id]: '' }))
      setNewGuildName('')
      setSelectedGuildId(result.id)
    })
  }

  function handleDelete(guildId: string) {
    setDeletingId(guildId)
    startTransition(async () => {
      const result = await deleteGuild(guildId)
      if ('error' in result) { setDeletingId(null); return }
      setGuilds((prev) => prev.filter((g) => g.id !== guildId))
      setMembersByGuild((prev) => { const n = { ...prev }; delete n[guildId]; return n })
      setNotesByGuild((prev) => { const n = { ...prev }; delete n[guildId]; return n })
      setSelectedGuildId(null)
      setDeletingId(null)
      setConfirmDeleteId(null)
    })
  }

  function handleRosterChange(guildId: string, index: number, value: string) {
    setMembersByGuild((prev) => {
      const s = [...(prev[guildId] ?? Array(30).fill(''))]
      s[index] = value
      return { ...prev, [guildId]: s }
    })
  }

  function handleRosterImport(guildId: string, names: string[]) {
    const s = Array(30).fill('') as string[]
    names.forEach((name, i) => { if (i < 30) s[i] = name })
    setMembersByGuild((prev) => ({ ...prev, [guildId]: s }))
    setSelectedGuildId(guildId)
  }

  function saveRoster(guildId: string) {
    setRosterSaveStates((prev) => ({ ...prev, [guildId]: 'saving' }))
    const members = (membersByGuild[guildId] ?? [])
      .map((name, i) => ({ position: i + 1, name }))
      .filter((m) => m.name.trim())
    startTransition(async () => {
      await saveGuildMembers(guildId, members)
      setRosterSaveStates((prev) => ({ ...prev, [guildId]: 'saved' }))
      setTimeout(() => {
        setRosterSaveStates((prev) => {
          const next = { ...prev }
          if (next[guildId] === 'saved') delete next[guildId]
          return next
        })
      }, 2000)
    })
  }

  function saveNotes(guildId: string) {
    setNotesSavingId(guildId)
    startTransition(async () => {
      await updateGuildNotes(guildId, notesByGuild[guildId] ?? '')
      setNotesSavingId(null)
    })
  }

  // ── Render ───────────────────────────────────────────────────
  return (
    <div className="flex h-full overflow-hidden">
      {/* ── LEFT: guild list ─────────────────────────────────── */}
      <div className="w-64 shrink-0 border-r overflow-y-auto flex flex-col p-3 gap-2">
        {/* Add guild form */}
        <form onSubmit={handleAdd} className="flex gap-1.5">
          <Input
            value={newGuildName}
            onChange={(e) => setNewGuildName(e.target.value)}
            placeholder="Nama guild baru"
            className="h-8 text-sm flex-1 min-w-0"
          />
          <Button type="submit" size="sm" disabled={!newGuildName.trim()}>
            Tambah
          </Button>
        </form>
        {addError && <p className="text-xs text-destructive -mt-1">{addError}</p>}

        {/* Guild cards */}
        {guilds.length === 0 ? (
          <p className="text-xs text-muted-foreground px-1">Belum ada guild.</p>
        ) : (
          <div className="space-y-1.5">
            {guilds.map((guild) => {
              const gSlots = membersByGuild[guild.id] ?? Array(30).fill('')
              const memberCount = gSlots.filter(Boolean).length
              const gPeriods = totalPeriodsByGuild?.[guild.id] ?? 0
              const gWc = wcByGuild?.[guild.id] ?? 0
              const gParticipation = participationByGuild?.[guild.id]
              const avgPct = computeAvgParticipation(gParticipation, gPeriods, gSlots.filter(Boolean) as string[])
              const isSelected = selectedGuildId === guild.id

              return (
                <button
                  key={guild.id}
                  type="button"
                  onClick={() => setSelectedGuildId(guild.id)}
                  className={cn(
                    'w-full text-left p-2.5 rounded-lg border transition-colors',
                    isSelected
                      ? 'border-emerald-500/50 bg-emerald-500/5'
                      : 'border-border hover:bg-muted/30'
                  )}
                >
                  <p className="text-sm font-medium truncate mb-1">{guild.name}</p>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span className="text-[11px] text-muted-foreground">
                      {memberCount} anggota
                    </span>
                    <span className="text-[11px] text-muted-foreground">·</span>
                    <span className="text-[11px] text-muted-foreground">
                      {gPeriods} period
                    </span>
                    {gWc > 0 && (
                      <span className="text-[11px] font-mono text-emerald-400">
                        {gWc.toLocaleString()} WC
                      </span>
                    )}
                    {avgPct !== null && (
                      <span
                        className={cn(
                          'text-[11px] font-mono font-medium',
                          avgPct >= 80
                            ? 'text-emerald-400'
                            : avgPct >= 50
                            ? 'text-amber-400'
                            : 'text-muted-foreground'
                        )}
                      >
                        {avgPct}% avg
                      </span>
                    )}
                  </div>
                </button>
              )
            })}
          </div>
        )}
      </div>

      {/* ── RIGHT: detail panel ──────────────────────────────── */}
      {selectedGuild ? (
        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {/* Header */}
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              {editingId === selectedGuild.id ? (
                <input
                  ref={editInputRef}
                  value={editingName}
                  aria-label="Nama guild"
                  onChange={(e) => setEditingName(e.target.value)}
                  onBlur={() => commitEdit(selectedGuild.id)}
                  onKeyDown={(e) => handleEditKeyDown(e, selectedGuild.id)}
                  className="bg-transparent outline-none text-lg font-semibold border-b border-primary w-48"
                  autoFocus
                />
              ) : (
                <h2 className="text-lg font-semibold truncate">{selectedGuild.name}</h2>
              )}
            </div>
            <div className="flex items-center gap-1 shrink-0">
              {editingId === selectedGuild.id ? (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => commitEdit(selectedGuild.id)}
                  className="h-7 w-7 p-0"
                >
                  <Check className="h-4 w-4" />
                </Button>
              ) : (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => startEdit(selectedGuild)}
                  className="h-7 w-7 p-0 text-muted-foreground"
                >
                  <Pencil className="h-3.5 w-3.5" />
                </Button>
              )}
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setConfirmDeleteId(selectedGuild.id)}
                className="h-7 w-7 p-0 text-muted-foreground hover:text-destructive"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>

          {/* Delete confirmation */}
          {confirmDeleteId === selectedGuild.id && (
            <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 space-y-2">
              <p className="text-sm font-medium text-destructive">Hapus guild ini?</p>
              <p className="text-xs text-muted-foreground">
                Semua roster, period, dan data WC akan ikut terhapus secara permanen.
              </p>
              <div className="flex gap-2">
                <Button
                  variant="destructive"
                  size="sm"
                  disabled={deletingId === selectedGuild.id}
                  onClick={() => handleDelete(selectedGuild.id)}
                  className="gap-1.5"
                >
                  {deletingId === selectedGuild.id && (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  )}
                  Ya, Hapus
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setConfirmDeleteId(null)}
                >
                  Batal
                </Button>
              </div>
            </div>
          )}

          {/* ── Roster ── */}
          <div className="space-y-3">
            <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-widest">
              Roster
            </p>
            <p className="text-xs text-muted-foreground -mt-1">
              Isi hingga 30 nama anggota. Gunakan Import untuk mengisi dari screenshot.
            </p>
            <div className="grid grid-cols-2 gap-x-6 gap-y-1">
              {slots.map((name, i) => (
                <div key={i} className="flex items-center gap-1.5">
                  <span className="text-xs text-muted-foreground w-5 text-right shrink-0">
                    {i + 1}
                  </span>
                  <Input
                    value={name}
                    onChange={(e) => handleRosterChange(selectedGuild.id, i, e.target.value)}
                    placeholder={`anggota ${i + 1}`}
                    className="h-7 text-xs border-0 border-b rounded-none px-1 focus-visible:ring-0 bg-transparent"
                  />
                </div>
              ))}
            </div>
            <div className="flex items-center gap-2 pt-1">
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => saveRoster(selectedGuild.id)}
                disabled={rosterState === 'saving'}
                className="gap-1.5"
              >
                {rosterState === 'saving' && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {rosterState === 'saved' && <Check className="h-3.5 w-3.5 text-green-500" />}
                Simpan Roster
              </Button>
              <RosterImportDialog
                guildName={selectedGuild.name}
                onImport={(names) => handleRosterImport(selectedGuild.id, names)}
              />
            </div>
          </div>

          {/* ── Period history ── */}
          <div className="space-y-2">
            <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-widest">
              Riwayat Period
            </p>
            {guildPeriods.length === 0 ? (
              <p className="text-xs text-muted-foreground">Belum ada period.</p>
            ) : (
              <div className="border rounded-md overflow-hidden">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b bg-muted/30">
                      <th className="text-left px-3 py-2 font-medium text-muted-foreground">
                        Period
                      </th>
                      <th className="px-3 py-2 font-medium text-muted-foreground text-center">
                        Status
                      </th>
                      <th className="px-3 py-2 font-medium text-muted-foreground text-right">
                        Peserta
                      </th>
                      <th className="px-3 py-2 font-medium text-muted-foreground text-right">
                        WC
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {guildPeriods.slice(0, 8).map((period) => {
                      const wc = wcByPeriod?.[period.id] ?? 0
                      const pCount = participantsByPeriod?.[period.id] ?? 0
                      return (
                        <tr key={period.id} className="border-b last:border-0 hover:bg-muted/10">
                          <td className="px-3 py-2 font-medium">{period.schedule_label}</td>
                          <td className="px-3 py-2 text-center">
                            {period.is_archived ? (
                              <span className="text-muted-foreground">Arsip</span>
                            ) : (
                              <span className="text-emerald-400">Aktif</span>
                            )}
                          </td>
                          <td className="px-3 py-2 text-right font-mono text-muted-foreground">
                            {pCount > 0 ? pCount : '—'}
                          </td>
                          <td className="px-3 py-2 text-right font-mono">
                            {wc > 0 ? wc.toLocaleString() : '—'}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* ── Participation stats ── */}
          {guildParticipation && filledSlots.length > 0 && totalPeriods > 0 && (
            <div className="space-y-2">
              <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-widest">
                Statistik Partisipasi
              </p>
              <div className="border rounded-md overflow-hidden">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b bg-muted/30">
                      <th className="text-left px-3 py-2 font-medium text-muted-foreground">Anggota</th>
                      <th className="text-right px-3 py-2 font-medium text-muted-foreground">Ikut</th>
                      <th className="text-right px-3 py-2 font-medium text-muted-foreground">Dari</th>
                      <th className="text-right px-3 py-2 font-medium text-muted-foreground">%</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filledSlots.map((name) => {
                      const count = guildParticipation[name] ?? 0
                      const pct = Math.round((count / totalPeriods) * 100)
                      return (
                        <tr key={name} className="border-b last:border-0 hover:bg-muted/10">
                          <td className="px-3 py-1.5 truncate max-w-[160px]">{name}</td>
                          <td className="px-3 py-1.5 text-right font-mono">{count}</td>
                          <td className="px-3 py-1.5 text-right font-mono text-muted-foreground">
                            {totalPeriods}
                          </td>
                          <td
                            className={cn(
                              'px-3 py-1.5 text-right font-mono font-medium',
                              pct >= 80
                                ? 'text-emerald-400'
                                : pct >= 50
                                ? 'text-amber-400'
                                : 'text-muted-foreground'
                            )}
                          >
                            {pct}%
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ── Notes ── */}
          <div className="space-y-1.5">
            <p className="text-[10px] font-medium text-muted-foreground uppercase tracking-widest">
              Catatan
            </p>
            <textarea
              value={notesByGuild[selectedGuild.id] ?? ''}
              onChange={(e) =>
                setNotesByGuild((prev) => ({ ...prev, [selectedGuild.id]: e.target.value }))
              }
              onBlur={() => saveNotes(selectedGuild.id)}
              rows={3}
              className="w-full rounded-md border bg-transparent px-2 py-1.5 text-xs resize-none focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
              placeholder="Catatan tentang guild ini..."
            />
            {notesSavingId === selectedGuild.id && (
              <p className="text-[10px] text-muted-foreground">Menyimpan...</p>
            )}
          </div>
        </div>
      ) : (
        /* Empty state */
        <div className="flex-1 flex items-center justify-center">
          <div className="text-center space-y-2">
            <div className="mx-auto h-10 w-10 rounded-full bg-muted/30 flex items-center justify-center">
              <Users className="h-5 w-5 text-muted-foreground/50" />
            </div>
            <p className="text-sm font-medium">Pilih guild</p>
            <p className="text-xs text-muted-foreground">
              Klik guild di sebelah kiri untuk melihat detail.
            </p>
          </div>
        </div>
      )}
    </div>
  )
}
