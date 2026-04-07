'use client'

import { useState, useTransition } from 'react'
import { upsertEntry, deleteEntry } from '@/lib/actions/entries'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { Button } from '@/components/ui/button'
import { Plus, Trash2 } from 'lucide-react'
import type { AccountEntry } from '@/lib/types'

interface EntryRow {
  id: string | null  // null = unsaved new row
  accountName: string
  wcValue: number
  hasWing: boolean
}

function buildRowsForDay(
  entries: AccountEntry[],
  day: 1 | 2 | 3 | 4
): EntryRow[] {
  const dayEntries = entries.filter((e) => e.day_number === day)
  if (dayEntries.length === 0) return []
  return dayEntries.map((e) => ({
    id: e.id,
    accountName: e.account_name,
    wcValue: e.wc_value,
    hasWing: e.has_wing,
  }))
}

interface EntryTableProps {
  periodId: string
  initialEntries: AccountEntry[]
  disabled?: boolean
}

export function EntryTable({ periodId, initialEntries, disabled }: EntryTableProps) {
  const days = [1, 2, 3, 4] as const

  const [rowsByDay, setRowsByDay] = useState<Record<number, EntryRow[]>>(() => {
    const map: Record<number, EntryRow[]> = {}
    for (const day of days) {
      map[day] = buildRowsForDay(initialEntries, day)
    }
    return map
  })

  const [, startTransition] = useTransition()
  const [saveErrors, setSaveErrors] = useState<Record<string, string>>({})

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
      const rows = [...(prev[day] ?? [])]
      rows[index] = { ...rows[index], ...patch }
      return { ...prev, [day]: rows }
    })
  }

  function saveRow(day: 1 | 2 | 3 | 4, index: number) {
    const row = rowsByDay[day]?.[index]
    if (!row || !row.accountName.trim()) return

    startTransition(async () => {
      const result = await upsertEntry(
        periodId,
        row.accountName,
        day,
        row.wcValue,
        row.hasWing
      )
      if ('error' in result) {
        setSaveErrors((prev) => ({ ...prev, [`${day}-${index}`]: result.error }))
        return
      }
      setSaveErrors((prev) => {
        const next = { ...prev }
        delete next[`${day}-${index}`]
        return next
      })
    })
  }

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
                    {!disabled && (
                      <th className="px-3 py-2 w-8" />
                    )}
                  </tr>
                </thead>
                <tbody>
                  {rows.length === 0 && (
                    <tr>
                      <td
                        colSpan={disabled ? 3 : 4}
                        className="px-3 py-4 text-center text-muted-foreground text-xs"
                      >
                        Belum ada data Hari {day}.
                      </td>
                    </tr>
                  )}
                  {rows.map((row, index) => (
                    <tr key={index} className="border-b last:border-0">
                      <td className="px-3 py-1.5">
                        {disabled ? (
                          <span>{row.accountName}</span>
                        ) : (
                          <Input
                            value={row.accountName}
                            onChange={(e) =>
                              updateRow(day, index, { accountName: e.target.value })
                            }
                            onBlur={() => saveRow(day, index)}
                            placeholder="nama akun"
                            className="h-8 text-sm border-0 px-0 focus-visible:ring-0 bg-transparent"
                          />
                        )}
                      </td>
                      <td className="px-3 py-1.5">
                        {disabled ? (
                          <span className="font-mono">{row.wcValue}</span>
                        ) : (
                          <Input
                            type="number"
                            min={0}
                            value={row.wcValue}
                            onChange={(e) =>
                              updateRow(day, index, {
                                wcValue: parseInt(e.target.value, 10) || 0,
                              })
                            }
                            onBlur={() => saveRow(day, index)}
                            className="h-8 w-24 font-mono text-sm border-0 px-0 focus-visible:ring-0 bg-transparent"
                          />
                        )}
                      </td>
                      <td className="px-3 py-1.5">
                        <Switch
                          checked={row.hasWing}
                          onCheckedChange={(checked) => {
                            updateRow(day, index, { hasWing: checked })
                            if (!disabled) {
                              startTransition(async () => {
                                await upsertEntry(
                                  periodId,
                                  row.accountName,
                                  day,
                                  row.wcValue,
                                  checked
                                )
                              })
                            }
                          }}
                          disabled={disabled}
                        />
                      </td>
                      {!disabled && (
                        <td className="px-3 py-1.5">
                          <button
                            type="button"
                            onClick={() => removeRow(day, index)}
                            className="text-muted-foreground hover:text-destructive transition-colors"
                            aria-label="Hapus baris"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </td>
                      )}
                      {saveErrors[`${day}-${index}`] && (
                        <td className="px-3 text-xs text-destructive">
                          {saveErrors[`${day}-${index}`]}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {!disabled && (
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
            )}
          </TabsContent>
        )
      })}
    </Tabs>
  )
}
