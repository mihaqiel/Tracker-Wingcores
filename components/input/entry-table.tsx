'use client'

import { useState, useTransition, useCallback, useRef } from 'react'
import { upsertEntry, deleteEntry } from '@/lib/actions/entries'
import { upsertAccountNote } from '@/lib/actions/account-notes'
import { syncRosterFromEntries } from '@/lib/actions/guild-members'
import { Button } from '@/components/ui/button'
import { Plus, Loader2, Check, Save, Trash2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { AccountEntry } from '@/lib/types'

const DEFAULT_ROW_COUNT = 30

interface DayCell {
  entryId: string | null
  wcValue: number
  hasWing: boolean
}

interface ExcelRow {
  accountName: string
  notes: string
  days: { 1: DayCell; 2: DayCell; 3: DayCell; 4: DayCell }
}

type AccountNoteInit = { account_name: string; notes: string }
type SaveState = 'idle' | 'saving' | 'saved' | 'error'
type RosterSyncState = 'idle' | 'saving' | 'saved' | 'error'

function emptyCell(): DayCell {
  return { entryId: null, wcValue: 0, hasWing: false }
}

function buildExcelRows(entries: AccountEntry[], notes: AccountNoteInit[]): ExcelRow[] {
  const noteMap = new Map(notes.map((n) => [n.account_name, n.notes]))
  const byName = new Map<string, ExcelRow>()

  for (const e of entries) {
    if (!byName.has(e.account_name)) {
      byName.set(e.account_name, {
        accountName: e.account_name,
        notes: noteMap.get(e.account_name) ?? '',
        days: { 1: emptyCell(), 2: emptyCell(), 3: emptyCell(), 4: emptyCell() },
      })
    }
    const row = byName.get(e.account_name)!
    row.days[e.day_number as 1 | 2 | 3 | 4] = {
      entryId: e.id,
      wcValue: e.wc_value,
      hasWing: e.has_wing,
    }
  }

  const result = Array.from(byName.values())
  const padCount = Math.max(0, DEFAULT_ROW_COUNT - result.length)
  for (let i = 0; i < padCount; i++) {
    result.push({
      accountName: '',
      notes: '',
      days: { 1: emptyCell(), 2: emptyCell(), 3: emptyCell(), 4: emptyCell() },
    })
  }
  return result
}

function parseCellInput(raw: string): { wcValue: number; hasWing: boolean } {
  const trimmed = raw.trim().toLowerCase()
  if (trimmed === 'wing' || trimmed === 'w') return { wcValue: 0, hasWing: true }
  const num = parseInt(raw.trim(), 10)
  if (!isNaN(num) && num >= 0) return { wcValue: num, hasWing: false }
  return { wcValue: 0, hasWing: false }
}

function formatCellValue(cell: DayCell): string {
  if (cell.hasWing) return 'wing'
  if (cell.wcValue > 0) return String(cell.wcValue)
  return ''
}

interface EntryTableProps {
  periodId: string
  guildId: string
  initialEntries: AccountEntry[]
  initialNotes?: AccountNoteInit[]
  disabled?: boolean
}

export function EntryTable({
  periodId,
  guildId,
  initialEntries,
  initialNotes = [],
  disabled,
}: EntryTableProps) {
  const [rows, setRows] = useState<ExcelRow[]>(() =>
    buildExcelRows(initialEntries, initialNotes)
  )
  const [editKey, setEditKey] = useState<string | null>(null)
  const [editValue, setEditValue] = useState('')
  const [saveStates, setSaveStates] = useState<Record<string, SaveState>>({})
  const [rosterSyncState, setRosterSyncState] = useState<RosterSyncState>('idle')
  const [, startTransition] = useTransition()

  const inputRefs = useRef<Record<string, HTMLInputElement | null>>({})

  function setSaveState(key: string, state: SaveState) {
    setSaveStates((prev) => ({ ...prev, [key]: state }))
    if (state === 'saved') {
      setTimeout(() => {
        setSaveStates((prev) => {
          const next = { ...prev }
          if (next[key] === 'saved') delete next[key]
          return next
        })
      }, 1500)
    }
  }

  function addRow() {
    setRows((prev) => [
      ...prev,
      { accountName: '', notes: '', days: { 1: emptyCell(), 2: emptyCell(), 3: emptyCell(), 4: emptyCell() } },
    ])
  }

  function removeRow(rowIndex: number) {
    const row = rows[rowIndex]
    if (!row) return
    const entryIds = ([1, 2, 3, 4] as const)
      .map((d) => row.days[d].entryId)
      .filter((id): id is string => id !== null)
    if (entryIds.length > 0) {
      startTransition(async () => {
        await Promise.all(entryIds.map((id) => deleteEntry(id)))
      })
    }
    setRows((prev) => prev.filter((_, i) => i !== rowIndex))
  }

  const saveDayCell = useCallback(
    (rowIndex: number, day: 1 | 2 | 3 | 4, parsed: { wcValue: number; hasWing: boolean }) => {
      const row = rows[rowIndex]
      if (!row) return
      const cell = row.days[day]
      const key = `${rowIndex}-day-${day}`
      const { wcValue, hasWing } = parsed

      if (wcValue === 0 && !hasWing) {
        if (cell.entryId) {
          setSaveState(key, 'saving')
          const idToDelete = cell.entryId
          startTransition(async () => {
            await deleteEntry(idToDelete)
            setRows((prev) => {
              const next = [...prev]
              const r = { ...next[rowIndex] }
              r.days = { ...r.days, [day]: emptyCell() }
              next[rowIndex] = r
              return next
            })
            setSaveState(key, 'saved')
          })
        }
        return
      }

      if (!row.accountName.trim()) return

      setSaveState(key, 'saving')
      startTransition(async () => {
        const result = await upsertEntry(periodId, row.accountName.trim(), day, wcValue, hasWing)
        if ('error' in result) {
          setSaveState(key, 'error')
          return
        }
        setRows((prev) => {
          const next = [...prev]
          const r = { ...next[rowIndex] }
          r.days = { ...r.days, [day]: { entryId: result.id, wcValue, hasWing } }
          next[rowIndex] = r
          return next
        })
        setSaveState(key, 'saved')
      })
    },
    [rows, periodId, startTransition]
  )

  function handleDayFocus(rowIndex: number, day: 1 | 2 | 3 | 4) {
    const key = `${rowIndex}-day-${day}`
    setEditKey(key)
    setEditValue(formatCellValue(rows[rowIndex]?.days[day] ?? emptyCell()))
  }

  function handleDayBlur(rowIndex: number, day: 1 | 2 | 3 | 4) {
    const parsed = parseCellInput(editValue)
    setRows((prev) => {
      const next = [...prev]
      const r = { ...next[rowIndex] }
      r.days = {
        ...r.days,
        [day]: { ...r.days[day], wcValue: parsed.wcValue, hasWing: parsed.hasWing },
      }
      next[rowIndex] = r
      return next
    })
    setEditKey(null)
    setEditValue('')
    saveDayCell(rowIndex, day, parsed)
  }

  function handleNameBlur(rowIndex: number) {
    const row = rows[rowIndex]
    if (!row?.accountName.trim()) return
    const days = [1, 2, 3, 4] as const
    for (const day of days) {
      const cell = row.days[day]
      if (cell.wcValue > 0 || cell.hasWing) {
        saveDayCell(rowIndex, day, { wcValue: cell.wcValue, hasWing: cell.hasWing })
      }
    }
  }

  function handleNotesBlur(rowIndex: number) {
    const row = rows[rowIndex]
    if (!row?.accountName.trim()) return
    const key = `${rowIndex}-notes`
    setSaveState(key, 'saving')
    const notesValue = row.notes
    startTransition(async () => {
      const result = await upsertAccountNote(periodId, row.accountName.trim(), notesValue)
      if ('error' in result) {
        setSaveState(key, 'error')
        return
      }
      setSaveState(key, 'saved')
    })
  }

  function handleSaveRoster() {
    const names = rows.map((r) => r.accountName).filter(Boolean)
    setRosterSyncState('saving')
    startTransition(async () => {
      const result = await syncRosterFromEntries(guildId, names)
      if ('error' in result) {
        setRosterSyncState('error')
        setTimeout(() => setRosterSyncState('idle'), 2000)
        return
      }
      setRosterSyncState('saved')
      setTimeout(() => setRosterSyncState('idle'), 2000)
    })
  }

  const days = [1, 2, 3, 4] as const
  const dayTotals = days.map((day) => rows.reduce((sum, r) => sum + r.days[day].wcValue, 0))
  const grandTotal = dayTotals.reduce((a, b) => a + b, 0)

  return (
    <div className="space-y-3">
      <div className="border rounded-md overflow-x-auto">
        <table className="w-full text-sm" style={{ minWidth: '660px' }}>
          <thead>
            <tr className="border-b bg-muted/40">
              <th className="text-left px-3 py-2 font-medium text-muted-foreground">Akun</th>
              {days.map((day) => (
                <th key={day} className="px-2 py-2 font-medium text-muted-foreground text-center whitespace-nowrap w-24">
                  Hari {day}
                </th>
              ))}
              <th className="text-left px-3 py-2 font-medium text-muted-foreground">Catatan</th>
              {!disabled && <th className="px-2 py-2 w-8" />}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, rowIndex) => (
              <tr key={rowIndex} className="border-b last:border-0 hover:bg-muted/5 group">
                {/* Account name */}
                <td className="px-3 py-1">
                  {disabled ? (
                    <span className="text-sm">
                      {row.accountName || <span className="text-muted-foreground/40">—</span>}
                    </span>
                  ) : (
                    <input
                      ref={(el) => { inputRefs.current[`${rowIndex}-name`] = el }}
                      value={row.accountName}
                      onChange={(e) =>
                        setRows((prev) => {
                          const next = [...prev]
                          next[rowIndex] = { ...next[rowIndex], accountName: e.target.value }
                          return next
                        })
                      }
                      onBlur={() => handleNameBlur(rowIndex)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === 'ArrowDown') {
                          e.preventDefault()
                          inputRefs.current[`${rowIndex + 1}-name`]?.focus()
                        } else if (e.key === 'ArrowUp') {
                          e.preventDefault()
                          inputRefs.current[`${rowIndex - 1}-name`]?.focus()
                        }
                      }}
                      placeholder={`akun ${rowIndex + 1}`}
                      className="w-full h-7 text-sm bg-transparent outline-none placeholder:text-muted-foreground/30"
                    />
                  )}
                </td>

                {/* Day cells */}
                {days.map((day) => {
                  const cell = row.days[day]
                  const key = `${rowIndex}-day-${day}`
                  const isEditing = editKey === key
                  const saveState = saveStates[key]

                  return (
                    <td key={day} className="px-1 py-1">
                      {disabled ? (
                        <div
                          className={cn(
                            'h-7 w-20 mx-auto flex items-center justify-center rounded text-xs font-mono',
                            cell.hasWing
                              ? 'bg-red-500/15 text-red-400'
                              : cell.wcValue > 0
                              ? 'bg-blue-400/10 text-blue-200'
                              : 'text-muted-foreground/30'
                          )}
                        >
                          {cell.hasWing ? 'wing' : cell.wcValue > 0 ? cell.wcValue.toLocaleString() : '—'}
                        </div>
                      ) : (
                        <div className="relative w-20 mx-auto">
                          <input
                            ref={(el) => { inputRefs.current[key] = el }}
                            value={isEditing ? editValue : formatCellValue(cell)}
                            onFocus={() => handleDayFocus(rowIndex, day)}
                            onChange={(e) => {
                              if (isEditing) setEditValue(e.target.value)
                            }}
                            onBlur={() => handleDayBlur(rowIndex, day)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === 'ArrowDown') {
                                e.preventDefault()
                                inputRefs.current[`${rowIndex + 1}-day-${day}`]?.focus()
                              } else if (e.key === 'ArrowUp') {
                                e.preventDefault()
                                inputRefs.current[`${rowIndex - 1}-day-${day}`]?.focus()
                              } else if (e.key === 'ArrowLeft' && day > 1) {
                                e.preventDefault()
                                inputRefs.current[`${rowIndex}-day-${(day - 1) as 1 | 2 | 3}`]?.focus()
                              } else if (e.key === 'ArrowRight' && day < 4) {
                                e.preventDefault()
                                inputRefs.current[`${rowIndex}-day-${(day + 1) as 2 | 3 | 4}`]?.focus()
                              }
                            }}
                            placeholder="—"
                            className={cn(
                              'w-full h-7 px-2 text-sm font-mono text-center rounded outline-none placeholder:text-muted-foreground/20 transition-colors',
                              isEditing
                                ? 'bg-muted/30 ring-1 ring-ring'
                                : cell.hasWing
                                ? 'bg-red-500/15 text-red-400'
                                : cell.wcValue > 0
                                ? 'bg-blue-400/10 text-blue-200'
                                : 'hover:bg-muted/15'
                            )}
                          />
                          {saveState === 'saving' && (
                            <Loader2 className="absolute -right-4 top-2 h-3 w-3 animate-spin text-muted-foreground" />
                          )}
                          {saveState === 'saved' && (
                            <Check className="absolute -right-4 top-2 h-3 w-3 text-green-500" />
                          )}
                        </div>
                      )}
                    </td>
                  )
                })}

                {/* Notes */}
                <td className="px-3 py-1">
                  {disabled ? (
                    <span className="text-xs text-muted-foreground">{row.notes}</span>
                  ) : (
                    <div className="relative">
                      <input
                        ref={(el) => { inputRefs.current[`${rowIndex}-notes`] = el }}
                        value={row.notes}
                        onChange={(e) =>
                          setRows((prev) => {
                            const next = [...prev]
                            next[rowIndex] = { ...next[rowIndex], notes: e.target.value }
                            return next
                          })
                        }
                        onBlur={() => handleNotesBlur(rowIndex)}
                        placeholder="catatan..."
                        className="w-full h-7 text-xs bg-transparent outline-none placeholder:text-muted-foreground/30"
                      />
                      {saveStates[`${rowIndex}-notes`] === 'saving' && (
                        <Loader2 className="absolute right-0 top-2 h-3 w-3 animate-spin text-muted-foreground" />
                      )}
                      {saveStates[`${rowIndex}-notes`] === 'saved' && (
                        <Check className="absolute right-0 top-2 h-3 w-3 text-green-500" />
                      )}
                    </div>
                  )}
                </td>

                {/* Delete */}
                {!disabled && (
                  <td className="px-2 py-1">
                    <button
                      type="button"
                      onClick={() => removeRow(rowIndex)}
                      className="text-muted-foreground/30 hover:text-destructive transition-colors opacity-0 group-hover:opacity-100"
                      aria-label="Hapus baris"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
          {grandTotal > 0 && (
            <tfoot>
              <tr className="border-t bg-muted/30">
                <td className="px-3 py-1.5 text-xs font-medium text-muted-foreground">Total</td>
                {days.map((day, i) => (
                  <td key={day} className="px-1 py-1.5 text-center font-mono text-xs font-semibold">
                    {dayTotals[i] > 0 ? (
                      <span className="text-blue-200">{dayTotals[i].toLocaleString()}</span>
                    ) : (
                      <span className="text-muted-foreground/40">—</span>
                    )}
                  </td>
                ))}
                <td className="px-3 py-1.5 text-xs font-mono font-bold text-emerald-400">
                  {grandTotal.toLocaleString()} WC
                </td>
                {!disabled && <td />}
              </tr>
            </tfoot>
          )}
        </table>
      </div>

      {!disabled && (
        <div className="flex items-center gap-2">
          <Button type="button" variant="outline" size="sm" onClick={addRow} className="gap-1.5">
            <Plus className="h-4 w-4" />
            Tambah Akun
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={handleSaveRoster}
            disabled={rosterSyncState === 'saving'}
            className="gap-1.5 text-muted-foreground hover:text-foreground"
          >
            {rosterSyncState === 'saving' && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            {rosterSyncState === 'saved' && <Check className="h-3.5 w-3.5 text-green-500" />}
            {rosterSyncState === 'error' && <span className="text-destructive text-xs">Gagal</span>}
            {rosterSyncState === 'idle' && <Save className="h-3.5 w-3.5" />}
            Simpan ke Roster
          </Button>
        </div>
      )}
    </div>
  )
}
