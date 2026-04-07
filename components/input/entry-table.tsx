'use client'

import { useState, useTransition, useCallback, useRef } from 'react'
import { upsertEntry, deleteEntry } from '@/lib/actions/entries'
import { syncRosterFromEntries } from '@/lib/actions/guild-members'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Switch } from '@/components/ui/switch'
import { Button } from '@/components/ui/button'
import { Plus, Trash2, Loader2, Check, Save } from 'lucide-react'
import type { AccountEntry } from '@/lib/types'

const DEFAULT_ROW_COUNT = 30

interface EntryRow {
  id: string | null  // null = unsaved new row
  accountName: string
  wcValue: number
  hasWing: boolean
}

type SaveState = 'idle' | 'saving' | 'saved' | 'error'
type RosterSyncState = 'idle' | 'saving' | 'saved' | 'error'

function buildRowsForDay(
  entries: AccountEntry[],
  day: 1 | 2 | 3 | 4
): EntryRow[] {
  const dayEntries = entries.filter((e) => e.day_number === day)
  const saved: EntryRow[] = dayEntries.map((e) => ({
    id: e.id,
    accountName: e.account_name,
    wcValue: e.wc_value,
    hasWing: e.has_wing,
  }))
  // Pad up to DEFAULT_ROW_COUNT with empty rows
  const padCount = Math.max(0, DEFAULT_ROW_COUNT - saved.length)
  const empty: EntryRow[] = Array.from({ length: padCount }, () => ({
    id: null,
    accountName: '',
    wcValue: 0,
    hasWing: false,
  }))
  return [...saved, ...empty]
}

interface EntryTableProps {
  periodId: string
  guildId: string
  initialEntries: AccountEntry[]
  disabled?: boolean
}

export function EntryTable({ periodId, guildId, initialEntries, disabled }: EntryTableProps) {
  const days = [1, 2, 3, 4] as const

  const [rowsByDay, setRowsByDay] = useState<Record<number, EntryRow[]>>(() => {
    const map: Record<number, EntryRow[]> = {}
    for (const day of days) {
      map[day] = buildRowsForDay(initialEntries, day)
    }
    // Sync Day 1 account names to Days 2-4 for empty rows
    const day1Rows = map[1] ?? []
    for (const otherDay of [2, 3, 4] as const) {
      const otherRows = map[otherDay] ?? []
      map[otherDay] = otherRows.map((row, i) =>
        !row.accountName && day1Rows[i]?.accountName
          ? { ...row, accountName: day1Rows[i].accountName }
          : row
      )
    }
    return map
  })

  const [, startTransition] = useTransition()
  const [saveStates, setSaveStates] = useState<Record<string, SaveState>>({})
  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({})
  const [rosterSyncState, setRosterSyncState] = useState<RosterSyncState>('idle')

  // Ref grid for keyboard navigation: key = "${day}-${index}-name" | "${day}-${index}-wc"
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
      }, 2000)
    }
  }

  function addRow(day: number) {
    setRowsByDay((prev) => ({
      ...prev,
      [day]: [
        ...(prev[day] ?? []),
        { id: null, accountName: '', wcValue: 0, hasWing: false },
      ],
    }))
  }

  function updateRow(day: number, index: number, patch: Partial<EntryRow>) {
    setRowsByDay((prev) => {
      const updated = { ...prev }
      const rows = [...(updated[day] ?? [])]
      rows[index] = { ...rows[index], ...patch }
      updated[day] = rows

      // Sync account name from Day 1 to Days 2-4 (only for empty rows)
      if (day === 1 && 'accountName' in patch) {
        for (const otherDay of [2, 3, 4] as const) {
          const otherRows = [...(updated[otherDay] ?? [])]
          if (otherRows[index] !== undefined && !otherRows[index].accountName) {
            otherRows[index] = { ...otherRows[index], accountName: patch.accountName ?? '' }
            updated[otherDay] = otherRows
          }
        }
      }

      return updated
    })
    // Clear validation error when account name is being filled
    if ('accountName' in patch) {
      setValidationErrors((prev) => {
        const next = { ...prev }
        delete next[`${day}-${index}`]
        return next
      })
    }
  }

  const saveRow = useCallback(
    (day: 1 | 2 | 3 | 4, index: number, overrides?: Partial<EntryRow>) => {
      const row = { ...(rowsByDay[day]?.[index] ?? {}), ...overrides } as EntryRow
      const key = `${day}-${index}`

      // Skip truly empty rows (no name and no WC)
      if (!row.accountName.trim() && row.wcValue === 0 && !row.hasWing) return

      // Validate: need account name to save
      if (!row.accountName.trim()) {
        setValidationErrors((prev) => ({
          ...prev,
          [key]: 'Nama akun diperlukan',
        }))
        return
      }

      setSaveState(key, 'saving')
      startTransition(async () => {
        const result = await upsertEntry(
          periodId,
          row.accountName,
          day,
          row.wcValue,
          row.hasWing
        )
        if ('error' in result) {
          setSaveState(key, 'error')
          setValidationErrors((prev) => ({ ...prev, [key]: result.error }))
          return
        }
        // Update row id if newly saved
        if (result.id) {
          setRowsByDay((prev) => {
            const rows = [...(prev[day] ?? [])]
            if (rows[index]) rows[index] = { ...rows[index], id: result.id }
            return { ...prev, [day]: rows }
          })
        }
        setSaveState(key, 'saved')
        setValidationErrors((prev) => {
          const next = { ...prev }
          delete next[key]
          return next
        })
      })
    },
    [rowsByDay, periodId, startTransition]
  )

  function removeRow(day: number, index: number) {
    const row = rowsByDay[day]?.[index]
    if (!row) return

    if (row.id) {
      startTransition(async () => {
        await deleteEntry(row.id!)
      })
    }

    setRowsByDay((prev) => {
      const rows = [...(prev[day] ?? [])]
      rows.splice(index, 1)
      return { ...prev, [day]: rows }
    })
  }

  function handleSaveRoster() {
    const names = (rowsByDay[1] ?? []).map((r) => r.accountName)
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

  function renderSaveIndicator(key: string) {
    const state = saveStates[key]
    if (state === 'saving') return <Loader2 className="h-3.5 w-3.5 animate-spin text-muted-foreground" />
    if (state === 'saved') return <Check className="h-3.5 w-3.5 text-green-500" />
    return null
  }

  function makeNameKeyDown(day: number, index: number) {
    return (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === 'Enter' || e.key === 'ArrowDown') {
        e.preventDefault()
        inputRefs.current[`${day}-${index + 1}-name`]?.focus()
      } else if (e.key === 'ArrowUp') {
        e.preventDefault()
        inputRefs.current[`${day}-${index - 1}-name`]?.focus()
      }
    }
  }

  function makeWcKeyDown(day: number, index: number) {
    return (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === 'Enter' || e.key === 'ArrowDown') {
        e.preventDefault()
        inputRefs.current[`${day}-${index + 1}-wc`]?.focus()
      } else if (e.key === 'ArrowUp') {
        e.preventDefault()
        inputRefs.current[`${day}-${index - 1}-wc`]?.focus()
      }
    }
  }

  return (
    <Tabs defaultValue="1">
      <TabsList>
        {days.map((d) => (
          <TabsTrigger key={d} value={String(d)}>
            Hari {d}
          </TabsTrigger>
        ))}
      </TabsList>

      {days.map((day) => {
        const rows = rowsByDay[day] ?? []
        const dayTotal = rows.reduce((sum, r) => sum + r.wcValue, 0)

        return (
          <TabsContent key={day} value={String(day)} className="space-y-3">
            <div className="border rounded-md overflow-hidden">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b bg-muted/40">
                    <th className="text-left px-3 py-2 font-medium text-muted-foreground w-full">
                      Akun
                    </th>
                    <th className="px-3 py-2 font-medium text-muted-foreground whitespace-nowrap">
                      WC
                    </th>
                    <th className="px-3 py-2 font-medium text-muted-foreground">
                      Wing
                    </th>
                    <th className="px-3 py-2 w-10" />
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row, index) => {
                    const key = `${day}-${index}`
                    const valError = validationErrors[key]
                    return (
                      <tr
                        key={index}
                        className={`border-b last:border-0 ${valError ? 'bg-destructive/5' : ''}`}
                      >
                        <td className="px-3 py-1.5">
                          {disabled ? (
                            <span>{row.accountName || <span className="text-muted-foreground/40">—</span>}</span>
                          ) : (
                            <div>
                              <input
                                ref={(el) => { inputRefs.current[`${day}-${index}-name`] = el }}
                                value={row.accountName}
                                onChange={(e) =>
                                  updateRow(day, index, { accountName: e.target.value })
                                }
                                onBlur={() => saveRow(day, index)}
                                onKeyDown={makeNameKeyDown(day, index)}
                                placeholder={`akun ${index + 1}`}
                                className="w-full h-8 text-sm bg-transparent outline-none px-0 placeholder:text-muted-foreground/40"
                              />
                              {valError && (
                                <p className="text-xs text-destructive mt-0.5">{valError}</p>
                              )}
                            </div>
                          )}
                        </td>
                        <td className="px-3 py-1.5">
                          {disabled ? (
                            <span className="font-mono">{row.wcValue || '—'}</span>
                          ) : (
                            <input
                              ref={(el) => { inputRefs.current[`${day}-${index}-wc`] = el }}
                              type="number"
                              min={0}
                              value={row.wcValue || ''}
                              placeholder="0"
                              onChange={(e) =>
                                updateRow(day, index, {
                                  wcValue: parseInt(e.target.value, 10) || 0,
                                })
                              }
                              onBlur={() => saveRow(day, index)}
                              onKeyDown={makeWcKeyDown(day, index)}
                              className="w-24 h-8 font-mono text-sm bg-transparent outline-none px-0 placeholder:text-muted-foreground/40"
                            />
                          )}
                        </td>
                        <td className="px-3 py-1.5">
                          <Switch
                            checked={row.hasWing}
                            onCheckedChange={(checked) => {
                              updateRow(day, index, { hasWing: checked })
                              if (!disabled) {
                                saveRow(day, index, { hasWing: checked })
                              }
                            }}
                            disabled={disabled}
                          />
                        </td>
                        <td className="px-3 py-1.5">
                          <div className="flex items-center justify-end gap-1.5">
                            {!disabled && renderSaveIndicator(key)}
                            {!disabled && (
                              <button
                                type="button"
                                onClick={() => removeRow(day, index)}
                                className="text-muted-foreground hover:text-destructive transition-colors"
                                aria-label="Hapus baris"
                              >
                                <Trash2 className="h-4 w-4" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
                {dayTotal > 0 && (
                  <tfoot>
                    <tr className="border-t bg-muted/30">
                      <td className="px-3 py-1.5 text-xs font-medium text-muted-foreground">
                        Total
                      </td>
                      <td className="px-3 py-1.5 text-right font-mono font-semibold text-sm">
                        {dayTotal.toLocaleString()}
                      </td>
                      <td colSpan={2} />
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>

            {!disabled && (
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => addRow(day)}
                  className="gap-1.5"
                >
                  <Plus className="h-4 w-4" />
                  Tambah Akun
                </Button>
                {day === 1 && (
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
                )}
              </div>
            )}
          </TabsContent>
        )
      })}
    </Tabs>
  )
}
