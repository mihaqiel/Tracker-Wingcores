'use client'

import { useState, useTransition, useRef } from 'react'
import { Loader2, Pencil, Trash2, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  createRegisteredParticipant,
  updateRegisteredParticipant,
  deleteRegisteredParticipant,
} from '@/lib/actions/registered-participants'
import type { RegisteredParticipant } from '@/lib/types'

interface DaftarTabProps {
  initialParticipants: RegisteredParticipant[]
}

export function DaftarTab({ initialParticipants }: DaftarTabProps) {
  const [participants, setParticipants] = useState(initialParticipants)
  const [search, setSearch] = useState('')
  const [newName, setNewName] = useState('')
  const [addError, setAddError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()
  const [editingId, setEditingId] = useState<string | null>(null)
  const [editingName, setEditingName] = useState('')
  const [editError, setEditError] = useState<string | null>(null)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const editInputRef = useRef<HTMLInputElement>(null)

  const filtered = participants.filter((p) =>
    p.name.toLowerCase().includes(search.toLowerCase())
  )

  function handleAdd(e: React.FormEvent) {
    e.preventDefault()
    const trimmed = newName.trim()
    if (!trimmed) return
    setAddError(null)
    startTransition(async () => {
      const result = await createRegisteredParticipant(trimmed)
      if ('error' in result) {
        setAddError(result.error)
        return
      }
      const newEntry: RegisteredParticipant = {
        id: result.id,
        name: trimmed,
        notes: null,
        created_at: new Date().toISOString(),
      }
      setParticipants((prev) => [newEntry, ...prev])
      setNewName('')
    })
  }

  function startEdit(p: RegisteredParticipant) {
    setEditingId(p.id)
    setEditingName(p.name)
    setEditError(null)
    setTimeout(() => editInputRef.current?.select(), 0)
  }

  function commitEdit(id: string) {
    const trimmed = editingName.trim()
    if (!trimmed) {
      setEditingId(null)
      return
    }
    const original = participants.find((p) => p.id === id)
    if (original && trimmed === original.name) {
      setEditingId(null)
      return
    }
    startTransition(async () => {
      const result = await updateRegisteredParticipant(id, trimmed)
      if ('error' in result) {
        setEditError(result.error)
        setEditingId(null)
        return
      }
      setParticipants((prev) =>
        prev.map((p) => (p.id === id ? { ...p, name: trimmed } : p))
      )
      setEditingId(null)
    })
  }

  function handleEditKeyDown(e: React.KeyboardEvent, id: string) {
    if (e.key === 'Enter') {
      e.preventDefault()
      commitEdit(id)
    } else if (e.key === 'Escape') {
      setEditingId(null)
    }
  }

  function handleDelete(id: string) {
    setDeleteError(null)
    startTransition(async () => {
      const result = await deleteRegisteredParticipant(id)
      if ('error' in result) {
        setDeleteError(result.error)
        return
      }
      setParticipants((prev) => prev.filter((p) => p.id !== id))
    })
  }

  return (
    <div className="space-y-4 max-w-lg">
      {/* Add form */}
      <form onSubmit={handleAdd} className="flex gap-2">
        <Input
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          placeholder="Nama peserta baru"
          className="flex-1"
          disabled={isPending}
        />
        <Button type="submit" size="sm" disabled={isPending || !newName.trim()}>
          {isPending && editingId === null ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            'Tambah'
          )}
        </Button>
      </form>
      {addError && <p className="text-sm text-destructive">{addError}</p>}
      {editError && <p className="text-sm text-destructive">{editError}</p>}
      {deleteError && <p className="text-sm text-destructive">{deleteError}</p>}

      {/* Search — only show if list is long */}
      {participants.length > 5 && (
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Cari nama..."
          className="max-w-xs"
        />
      )}

      {/* Count */}
      <p className="text-xs text-muted-foreground">
        {participants.length} peserta terdaftar
      </p>

      {/* List */}
      <div className="border rounded-lg divide-y">
        {filtered.length === 0 && (
          <p className="text-sm text-muted-foreground p-4 text-center">
            {search ? 'Tidak ditemukan.' : 'Belum ada peserta terdaftar.'}
          </p>
        )}
        {filtered.map((p) => (
          <div key={p.id} className="flex items-center gap-2 px-3 py-2.5">
            {editingId === p.id ? (
              <>
                <input
                  ref={editInputRef}
                  value={editingName}
                  onChange={(e) => setEditingName(e.target.value)}
                  onBlur={() => commitEdit(p.id)}
                  onKeyDown={(e) => handleEditKeyDown(e, p.id)}
                  className="flex-1 bg-transparent outline-none text-sm border-b border-border py-0.5"
                  aria-label="Edit nama peserta"
                  autoFocus
                />
                <button
                  type="button"
                  onClick={() => setEditingId(null)}
                  className="text-muted-foreground hover:text-foreground transition-colors p-1"
                  aria-label="Batal edit"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </>
            ) : (
              <>
                <span className="flex-1 text-sm">{p.name}</span>
                <button
                  type="button"
                  onClick={() => startEdit(p)}
                  className="text-muted-foreground hover:text-foreground transition-colors p-1"
                  aria-label={`Edit ${p.name}`}
                >
                  <Pencil className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(p.id)}
                  className="text-muted-foreground hover:text-destructive transition-colors p-1"
                  aria-label={`Hapus ${p.name}`}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
