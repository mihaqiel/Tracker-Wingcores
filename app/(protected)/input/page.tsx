import { createClient } from '@/lib/supabase/server'
import { Calendar, Users } from 'lucide-react'
import { PeriodToolbar } from '@/components/input/period-toolbar'
import { ParticipantForm } from '@/components/input/participant-form'
import { EntryTable } from '@/components/input/entry-table'
import { ArchiveButton } from '@/components/input/archive-button'
import { StatusChip } from '@/components/ui/status-chip'
import { Badge } from '@/components/ui/badge'
import type { Guild, PeriodWithGuild, Participant, AccountEntry } from '@/lib/types'

interface InputPageProps {
  searchParams: Promise<{ periodId?: string }>
}

export default async function InputPage({ searchParams }: InputPageProps) {
  const supabase = createClient()
  const { periodId } = await searchParams

  const [{ data: guilds }, { data: activePeriods }] = await Promise.all([
    supabase.from('guilds').select('*').order('name'),
    supabase
      .from('periods')
      .select('*, guilds(*)')
      .eq('is_archived', false)
      .order('created_at', { ascending: false }),
  ])

  const guildList = (guilds ?? []) as Guild[]
  const hasGuilds = guildList.length > 0

  let period: PeriodWithGuild | null = null
  let participants: Participant[] = []
  let entries: AccountEntry[] = []

  if (periodId) {
    const [{ data: periodData }, { data: participantsData }, { data: entriesData }] =
      await Promise.all([
        supabase
          .from('periods')
          .select('*, guilds(*)')
          .eq('id', periodId)
          .single(),
        supabase
          .from('participants')
          .select('*')
          .eq('period_id', periodId)
          .order('created_at'),
        supabase
          .from('account_entries')
          .select('*')
          .eq('period_id', periodId)
          .order('created_at'),
      ])

    period = periodData as PeriodWithGuild | null
    participants = participantsData ?? []
    entries = entriesData ?? []
  }

  const totalWc = entries.reduce((sum, e) => sum + e.wc_value, 0)
  const isArchived = period?.is_archived ?? false
  const share = participants.length > 0 ? Math.floor(totalWc / participants.length) : 0

  return (
    <div className="flex flex-col h-full">
      {/* Toolbar — only shown when guilds exist */}
      {hasGuilds && (
        <PeriodToolbar
          guilds={guildList}
          activePeriods={(activePeriods ?? []) as PeriodWithGuild[]}
          selectedPeriod={period}
        />
      )}

      {/* Body */}
      {!hasGuilds ? (
        /* No guilds yet — guide user to /guilds first */
        <div className="flex-1 flex items-center justify-center p-6">
          <div className="text-center space-y-3 max-w-xs">
            <div className="mx-auto h-10 w-10 rounded-full bg-muted/30 flex items-center justify-center">
              <Users className="h-5 w-5 text-muted-foreground/50" />
            </div>
            <p className="font-medium text-sm">Belum ada guild</p>
            <p className="text-xs text-muted-foreground">
              Buat guild dan isi roster anggota terlebih dahulu sebelum membuat period.
            </p>
            <a
              href="/guilds"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400 hover:text-emerald-300 transition-colors"
            >
              → Ke halaman Guild
            </a>
          </div>
        </div>
      ) : !period ? (
        /* Guilds exist but no period selected */
        <div className="flex-1 flex items-center justify-center p-6">
          <div className="text-center space-y-2 max-w-xs">
            <div className="mx-auto h-10 w-10 rounded-full bg-muted/30 flex items-center justify-center">
              <Calendar className="h-5 w-5 text-muted-foreground/50" />
            </div>
            <p className="font-medium text-sm">Pilih atau buat period</p>
            <p className="text-xs text-muted-foreground">
              Gunakan toolbar di atas untuk memilih period aktif atau membuat period baru.
            </p>
          </div>
        </div>
      ) : (
        /* Period selected — split panel */
        <div
          className="flex overflow-hidden"
          style={{ height: 'calc(100vh - 8.5rem)' }}
        >
          {/* Left panel: entry table (day tabs) */}
          <div className="flex-1 overflow-y-auto p-4 border-r min-w-0">
            <EntryTable
              periodId={period.id}
              guildId={period.guild_id}
              initialEntries={entries}
              disabled={isArchived}
            />
          </div>

          {/* Right panel: summary + peserta + archive */}
          <div className="w-72 shrink-0 overflow-y-auto p-4 space-y-4">
            {/* Period info */}
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-medium text-sm">{period.guilds.name}</span>
              <Badge variant="outline" className="font-mono text-xs">
                {period.schedule_label}
              </Badge>
              <StatusChip status={isArchived ? 'archived' : 'active'} />
            </div>

            {/* WC summary */}
            <div className="rounded-lg bg-muted/20 border p-3 space-y-1">
              <p className="text-[10px] text-muted-foreground uppercase tracking-widest">Total WC</p>
              <p className="font-mono text-2xl font-semibold">
                {totalWc > 0 ? totalWc.toLocaleString() : '—'}
              </p>
              {totalWc > 0 && participants.length > 0 && (
                <p className="text-xs text-muted-foreground">
                  {participants.length} peserta · share{' '}
                  <span className="font-mono font-medium text-foreground">
                    {share.toLocaleString()}
                  </span>
                </p>
              )}
            </div>

            {/* Participants */}
            <div>
              <p className="text-[10px] text-muted-foreground uppercase tracking-widest mb-2">
                Peserta
              </p>
              <ParticipantForm
                periodId={period.id}
                initialParticipants={participants}
                disabled={isArchived}
              />
            </div>

            {/* Archive */}
            {!isArchived && totalWc > 0 && (
              <div className="pt-2 border-t">
                <p className="text-[10px] text-muted-foreground uppercase tracking-widest mb-2">
                  Arsipkan
                </p>
                <ArchiveButton
                  periodId={period.id}
                  totalWc={totalWc}
                  participantCount={participants.length}
                />
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
