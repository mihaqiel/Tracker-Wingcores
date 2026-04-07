'use client'

import { useState, useTransition, useRef } from 'react'
import { createGuild, updateGuild } from '@/lib/actions/guilds'
import { saveGuildMembers } from '@/lib/actions/guild-members'
import { RosterImportDialog } from '@/components/input/roster-import-dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ChevronDown, ChevronUp, Users, Check, Loader2 } from 'lucide-react'
import type { Guild, GuildMember } from '@/lib/types'

interface GuildManagerProps {
  initialGuilds: Guild[]
  initialMembersByGuild: Record<string, GuildMember[]>
  /** Start expanded (default: false). Pass true on the dedicated /guilds page. */
  initialOpen?: boolean
}

type RosterSaveState = 'idle' | 'saving' | 'saved'

export function GuildManager({ initialGuilds, initialMembersByGuild, initialOpen = false }: GuildManagerProps) {
  const [isOpen, setIsOpen] = useState(initialOpen)
  const [guilds, setGuilds] = useState(initialGuilds)
  const [membersByGuild, setMembersByGuild] = useState<Record<string, string[]>>(() => {
    const map: Record<string, string[]> = {}
    for (const [guildId, members] of Object.entries(initialMembersByGuild)) {
      const slots = Array(30).fill('')
      for (const m of members) {
        if (m.position >= 1 && m.position <= 30) {
          slots[m.position - 1] = m.name
        }
      }
      map[guildId] = slots
    }
    return map
  })
  const [expandedGuildId, setExpandedGuildId] = useState<string | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editingName, setEditingName] = useState('')
  const [newGuildName, setNewGuildName] = useState('')
  const [addError, setAddError] = useState<string | null>(null)
  const [rosterSaveStates, setRosterSaveStates] = useState<Record<string, RosterSaveState>>({})
  const [, startTransition] = useTransition()
  const editInputRef = useRef<HTMLInputElement>(null)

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
      const newGuild: Guild = { id: result.id, name: newGuildName.trim(), created_at: new Date().toISOString() }
      setGuilds((prev) => [...prev, newGuild])
      setMembersByGuild((prev) => ({ ...prev, [result.id]: Array(30).fill('') }))
      setNewGuildName('')
    })
  }

  function handleRosterChange(guildId: string, index: number, value: string) {
    setMembersByGuild((prev) => {
      const slots = [...(prev[guildId] ?? Array(30).fill(''))]
      slots[index] = value
      return { ...prev, [guildId]: slots }
    })
  }

  /** Called by RosterImportDialog — fills all 30 slots from imported names */
  function handleRosterImport(guildId: string, names: string[]) {
    const slots = Array(30).fill('') as string[]
    names.forEach((name, i) => {
      if (i < 30) slots[i] = name
    })
    setMembersByGuild((prev) => ({ ...prev, [guildId]: slots }))
    // Auto-expand this guild so user can review immediately
    setExpandedGuildId(guildId)
  }

  function saveRoster(guildId: string) {
    setRosterSaveStates((prev) => ({ ...prev, [guildId]: 'saving' }))
    const slots = membersByGuild[guildId] ?? []
    const members = slots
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

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={() => setIsOpen((v) => !v)}
        className="flex items-center gap-2 text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
      >
        {isOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        Kelola Guild
      </button>

      {isOpen && (
        <div className="space-y-4 pl-1 pt-1">
          {/* Add guild form */}
          <form onSubmit={handleAdd} className="flex gap-2">
            <Input
              value={newGuildName}
              onChange={(e) => setNewGuildName(e.target.value)}
              placeholder="Nama guild baru"
              className="max-w-xs h-8 text-sm"
            />
            <Button type="submit" size="sm" disabled={!newGuildName.trim()}>
              Tambah
            </Button>
          </form>
          {addError && <p className="text-xs text-destructive">{addError}</p>}

          {guilds.length === 0 ? (
            <p className="text-xs text-muted-foreground">Belum ada guild.</p>
          ) : (
            <div className="space-y-2">
              {guilds.map((guild) => {
                const isExpanded = expandedGuildId === guild.id
                const rosterState = rosterSaveStates[guild.id] ?? 'idle'
                const slots = membersByGuild[guild.id] ?? Array(30).fill('')

                return (
                  <div key={guild.id} className="border rounded-md overflow-hidden">
                    <div className="flex items-center justify-between px-3 py-2 bg-muted/20">
                      <div className="flex items-center gap-2">
                        {editingId === guild.id ? (
                          <input
                            ref={editInputRef}
                            value={editingName}
                            aria-label="Nama guild"
                            onChange={(e) => setEditingName(e.target.value)}
                            onBlur={() => commitEdit(guild.id)}
                            onKeyDown={(e) => handleEditKeyDown(e, guild.id)}
                            className="bg-transparent outline-none text-sm font-medium border-b border-primary w-40"
                            autoFocus
                          />
                        ) : (
                          <span
                            className="text-sm font-medium cursor-text select-none"
                            onDoubleClick={() => startEdit(guild)}
                            title="Klik dua kali untuk edit nama"
                          >
                            {guild.name}
                          </span>
                        )}
                        <span className="text-xs text-muted-foreground">
                          ({slots.filter(Boolean).length} anggota)
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setExpandedGuildId(isExpanded ? null : guild.id)}
                        className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
                      >
                        <Users className="h-3.5 w-3.5" />
                        {isExpanded ? 'Tutup' : 'Anggota'}
                      </button>
                    </div>

                    {isExpanded && (
                      <div className="p-3 space-y-3 border-t">
                        <p className="text-xs text-muted-foreground">
                          Isi hingga 30 nama anggota. Gunakan Import untuk mengisi dari screenshot atau file.
                        </p>
                        <div className="grid grid-cols-2 gap-x-4 gap-y-1">
                          {slots.map((name, i) => (
                            <div key={i} className="flex items-center gap-1.5">
                              <span className="text-xs text-muted-foreground w-5 text-right shrink-0">
                                {i + 1}
                              </span>
                              <Input
                                value={name}
                                onChange={(e) => handleRosterChange(guild.id, i, e.target.value)}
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
                            onClick={() => saveRoster(guild.id)}
                            disabled={rosterState === 'saving'}
                            className="gap-1.5"
                          >
                            {rosterState === 'saving' && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                            {rosterState === 'saved' && <Check className="h-3.5 w-3.5 text-green-500" />}
                            Simpan Roster
                          </Button>
                          <RosterImportDialog
                            guildName={guild.name}
                            onImport={(names) => handleRosterImport(guild.id, names)}
                          />
                        </div>
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
