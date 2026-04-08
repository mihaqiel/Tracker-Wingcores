'use client'

import { useState } from 'react'
import { EntryTable } from '@/components/input/entry-table'
import { ParticipantForm } from '@/components/input/participant-form'
import { ArchiveButton } from '@/components/input/archive-button'
import { Badge } from '@/components/ui/badge'
import { StatusChip } from '@/components/ui/status-chip'
import { cn } from '@/lib/utils'
import type { AccountEntry, Participant, PeriodWithGuild } from '@/lib/types'

type AccountNoteInit = { account_name: string; notes: string }
type ActiveTab = 'peserta' | 'distribusi' | 'arsip' | null

interface InputPanelProps {
  period: PeriodWithGuild
  initialEntries: AccountEntry[]
  initialNotes: AccountNoteInit[]
  initialParticipants: Participant[]
  totalWc: number
  isArchived: boolean
  registeredParticipants: { id: string; name: string }[]
}

const TABS = [
  { key: 'peserta' as const, label: 'Peserta' },
  { key: 'distribusi' as const, label: 'Distribusi' },
  { key: 'arsip' as const, label: 'Arsip' },
]

export function InputPanel({
  period,
  initialEntries,
  initialNotes,
  initialParticipants,
  totalWc,
  isArchived,
  registeredParticipants,
}: InputPanelProps) {
  const [activeTab, setActiveTab] = useState<ActiveTab>(null)

  const participantCount = initialParticipants.length
  const share = participantCount > 0 ? Math.floor(totalWc / participantCount) : 0

  function toggleTab(tab: Exclude<ActiveTab, null>) {
    setActiveTab((prev) => (prev === tab ? null : tab))
  }

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Tab strip */}
      <div className="flex items-center gap-1 px-4 py-2 border-b bg-muted/10 shrink-0">
        {TABS.map(({ key, label }) => (
          <button
            key={key}
            onClick={() => toggleTab(key)}
            className={cn(
              'px-3 py-1 text-xs rounded font-medium transition-colors',
              activeTab === key
                ? 'bg-primary text-primary-foreground'
                : 'text-muted-foreground hover:text-foreground hover:bg-accent'
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="flex flex-1 overflow-hidden">
        {/* Entry table */}
        <div
          className={cn(
            'overflow-y-auto p-4 min-w-0',
            activeTab ? 'flex-1 border-r' : 'w-full'
          )}
        >
          <EntryTable
            periodId={period.id}
            guildId={period.guild_id}
            initialEntries={initialEntries}
            initialNotes={initialNotes}
            disabled={isArchived}
          />
        </div>

        {/* Right panel */}
        {activeTab && (
          <div className="w-72 shrink-0 overflow-y-auto p-4 space-y-4">
            {/* Period info header */}
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-medium text-sm">{period.guilds.name}</span>
              <Badge variant="outline" className="font-mono text-xs">
                {period.schedule_label}
              </Badge>
              <StatusChip status={isArchived ? 'archived' : 'active'} />
            </div>

            {activeTab === 'peserta' && (
              <ParticipantForm
                periodId={period.id}
                guildId={period.guild_id}
                initialParticipants={initialParticipants}
                registeredParticipants={registeredParticipants}
                disabled={isArchived}
              />
            )}

            {activeTab === 'distribusi' && (
              <div className="rounded-lg bg-muted/20 border p-3 space-y-1">
                <p className="text-[10px] text-muted-foreground uppercase tracking-widest">Total WC</p>
                <p className="font-mono text-2xl font-semibold">
                  {totalWc > 0 ? totalWc.toLocaleString() : '—'}
                </p>
                {totalWc > 0 && participantCount > 0 && (
                  <p className="text-xs text-muted-foreground">
                    {participantCount} peserta · share{' '}
                    <span className="font-mono font-medium text-foreground">
                      {share.toLocaleString()}
                    </span>
                  </p>
                )}
              </div>
            )}

            {activeTab === 'arsip' && !isArchived && totalWc > 0 && (
              <div>
                <p className="text-[10px] text-muted-foreground uppercase tracking-widest mb-2">
                  Arsipkan Period
                </p>
                <ArchiveButton
                  periodId={period.id}
                  totalWc={totalWc}
                  participantCount={participantCount}
                />
              </div>
            )}

            {activeTab === 'arsip' && isArchived && (
              <p className="text-xs text-muted-foreground">Period ini sudah diarsipkan.</p>
            )}

            {activeTab === 'arsip' && !isArchived && totalWc === 0 && (
              <p className="text-xs text-muted-foreground">
                Isi data WC terlebih dahulu sebelum mengarsipkan.
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
