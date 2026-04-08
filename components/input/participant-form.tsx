'use client'

import { useState, useTransition, useRef } from 'react'
import { useRouter } from 'next/navigation'
import {
  addParticipant,
  removeParticipant,
  updateParticipant,
  fillFromRoster,
  copyFromPreviousPeriod,
} from '@/lib/actions/participants'
import { Button } from '@/components/ui/button'
import { Users, Copy, Loader2, X } from 'lucide-react'
import type { Participant } from '@/lib/types'

interface ParticipantFormProps {
  periodId: string
  guildId: string
  initialParticipants: Participant[]
  registeredParticipants: { id: string; name: string }[]
  disabled?: boolean
}

export function ParticipantForm({
  periodId,
  guildId,
  initialParticipants,
  registeredParticipants,
  disabled,
}: ParticipantFormProps) {
  const router = useRouter()
  const [participants, setParticipants] = useState(initialParticipants)
  const [name, setName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [bulkMessage, setBulkMessage] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()
  const [bulkLoading, setBulkLoading] = useState<'roster' | 'copy' | null>(null)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editingName, setEditingName] = useState('')
  const editInputRef = useRef<HTMLInputElement>(null)

  const availableNames = registeredParticipants.filter(
    (rp) => !participants.some((p) => p.name === rp.name)
  )

  function handleAdd(e: React.FormEvent) {
    e.preventDefault()
    if (!name.trim()) return
    setError(null)
    setBulkMessage(null)

    startTransition(async () => {
      const result = await addParticipant(periodId, name.trim())
      if ('error' in result) {
        setError(result.error)
        return
      }
      setParticipants((prev) => [
        ...prev,
        { id: result.id, period_id: periodId, name: name.trim(), created_at: new Date().toISOString() },
      ])
      setName('')
    })
  }

  function handleRemove(participantId: string) {
    startTransition(async () => {
      const result = await removeParticipant(participantId)
      if ('error' in result) {
        setError(result.error)
        return
      }
      setParticipants((prev) => prev.filter((p) => p.id !== participantId))
    })
  }

  async function handleFillFromRoster() {
    setBulkLoading('roster')
    setError(null)
    setBulkMessage(null)
    const result = await fillFromRoster(periodId, guildId)
    setBulkLoading(null)
    if ('error' in result) { setError(result.error); return }
    if (result.addedCount === 0) {
      setBulkMessage('Semua anggota roster sudah terdaftar.')
    } else {
      setBulkMessage(`${result.addedCount} peserta ditambahkan dari roster.`)
      router.refresh()
    }
  }

  async function handleCopyPrevious() {
    setBulkLoading('copy')
    setError(null)
    setBulkMessage(null)
    const result = await copyFromPreviousPeriod(periodId, guildId)
    setBulkLoading(null)
    if ('error' in result) { setError(result.error); return }
    if (result.addedCount === 0) {
      setBulkMessage('Tidak ada peserta baru dari period sebelumnya.')
    } else {
      setBulkMessage(`${result.addedCount} peserta disalin dari period sebelumnya.`)
      router.refresh()
    }
  }

  function startEdit(p: Participant) {
    if (disabled) return
    setEditingId(p.id)
    setEditingName(p.name)
    setTimeout(() => editInputRef.current?.select(), 0)
  }

  function commitEdit(participantId: string) {
    if (!editingName.trim()) {
      setEditingId(null)
      return
    }
    const original = participants.find((p) => p.id === participantId)
    if (original && editingName.trim() === original.name) {
      setEditingId(null)
      return
    }

    startTransition(async () => {
      const result = await updateParticipant(participantId, editingName.trim())
      if ('error' in result) {
        setError(result.error)
        setEditingId(null)
        return
      }
      setParticipants((prev) =>
        prev.map((p) => (p.id === participantId ? { ...p, name: editingName.trim() } : p))
      )
      setEditingId(null)
    })
  }

  function handleEditKeyDown(e: React.KeyboardEvent, participantId: string) {
    if (e.key === 'Enter') {
      e.preventDefault()
      commitEdit(participantId)
    } else if (e.key === 'Escape') {
      setEditingId(null)
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <span className="text-xs text-muted-foreground">
          {participants.length > 0
            ? `${participants.length} peserta terdaftar`
            : 'Belum ada peserta'}
        </span>
        {!disabled && participants.length > 0 && (
          <span className="text-xs text-muted-foreground">
            Klik dua kali nama untuk edit
          </span>
        )}
      </div>

      {!disabled && (
        <>
          {/* Bulk fill buttons */}
          <div className="flex gap-2 flex-wrap">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleFillFromRoster}
              disabled={bulkLoading !== null || isPending}
              className="gap-1.5 h-7 text-xs"
            >
              {bulkLoading === 'roster'
                ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
                : <Users className="h-3.5 w-3.5" />}
              Isi dari Roster
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleCopyPrevious}
              disabled={bulkLoading !== null || isPending}
              className="gap-1.5 h-7 text-xs"
            >
              {bulkLoading === 'copy'
                ? <Loader2 className="h-3.5 w-3.5 animate-spin" />
                : <Copy className="h-3.5 w-3.5" />}
              Salin Periode Sebelumnya
            </Button>
          </div>

          {/* Add from registered list */}
          {availableNames.length > 0 ? (
            <form onSubmit={handleAdd} className="flex gap-2">
              <select
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="flex-1 max-w-xs h-9 rounded-md border border-input bg-background px-3 text-sm focus:outline-none focus:ring-1 focus:ring-ring"
              >
                <option value="">Pilih peserta...</option>
                {availableNames.map((rp) => (
                  <option key={rp.id} value={rp.name}>
                    {rp.name}
                  </option>
                ))}
              </select>
              <Button type="submit" size="sm" disabled={isPending || !name}>
                Tambah
              </Button>
            </form>
          ) : participants.length > 0 ? (
            <p className="text-xs text-muted-foreground">
              Semua peserta terdaftar sudah ditambahkan.
            </p>
          ) : (
            <p className="text-xs text-muted-foreground">
              Belum ada peserta di daftar.{' '}
              <a href="/peserta" className="text-emerald-400 hover:text-emerald-300 transition-colors">
                Tambahkan di halaman Peserta.
              </a>
            </p>
          )}
        </>
      )}

      {error && <p className="text-sm text-destructive">{error}</p>}
      {bulkMessage && <p className="text-xs text-emerald-400">{bulkMessage}</p>}

      {participants.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {participants.map((p) => (
            <div
              key={p.id}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-accent text-accent-foreground text-sm"
            >
              {editingId === p.id ? (
                <input
                  ref={editInputRef}
                  value={editingName}
                  aria-label="Nama peserta"
                  onChange={(e) => setEditingName(e.target.value)}
                  onBlur={() => commitEdit(p.id)}
                  onKeyDown={(e) => handleEditKeyDown(e, p.id)}
                  className="bg-transparent outline-none w-28 text-sm"
                  autoFocus
                />
              ) : (
                <span
                  onDoubleClick={() => startEdit(p)}
                  className={disabled ? '' : 'cursor-text select-none'}
                  title={disabled ? undefined : 'Klik dua kali untuk edit'}
                >
                  {p.name}
                </span>
              )}
              {!disabled && editingId !== p.id && (
                <button
                  type="button"
                  onClick={() => handleRemove(p.id)}
                  className="text-muted-foreground hover:text-foreground transition-colors"
                  aria-label={`Hapus ${p.name}`}
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
