'use client'

import { useState, useTransition } from 'react'
import { addParticipant, removeParticipant } from '@/lib/actions/participants'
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

  return (
    <div className="space-y-3">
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

      {participants.length === 0 ? (
        <p className="text-sm text-muted-foreground">Belum ada peserta.</p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {participants.map((p) => (
            <div
              key={p.id}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-accent text-accent-foreground text-sm"
            >
              <span>{p.name}</span>
              {!disabled && (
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
