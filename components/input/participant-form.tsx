'use client'

import { useState, useTransition, useRef } from 'react'
import { addParticipant, removeParticipant, updateParticipant } from '@/lib/actions/participants'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { X } from 'lucide-react'
import type { Participant } from '@/lib/types'

interface ParticipantFormProps {
  periodId: string
  initialParticipants: Participant[]
  disabled?: boolean
}

export function ParticipantForm({
  periodId,
  initialParticipants,
  disabled,
}: ParticipantFormProps) {
  const [participants, setParticipants] = useState(initialParticipants)
  const [name, setName] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editingName, setEditingName] = useState('')
  const editInputRef = useRef<HTMLInputElement>(null)

  function handleAdd(e: React.FormEvent) {
    e.preventDefault()
    if (!name.trim()) return
    setError(null)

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
        <form onSubmit={handleAdd} className="flex gap-2">
          <Input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Nama peserta"
            className="max-w-xs"
          />
          <Button type="submit" size="sm" disabled={isPending || !name.trim()}>
            Tambah
          </Button>
        </form>
      )}

      {error && <p className="text-sm text-destructive">{error}</p>}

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
