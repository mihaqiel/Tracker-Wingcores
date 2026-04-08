import { createClient } from '@/lib/supabase/server'
import { Calendar, Users } from 'lucide-react'
import { PeriodToolbar } from '@/components/input/period-toolbar'
import { InputPanel } from '@/components/input/input-panel'
import type { Guild, PeriodWithGuild, Participant, AccountEntry } from '@/lib/types'

interface InputPageProps {
  searchParams: Promise<{ periodId?: string }>
}

export default async function InputPage({ searchParams }: InputPageProps) {
  const supabase = createClient()
  const { periodId } = await searchParams

  const [{ data: guilds }, { data: activePeriods }, { data: registeredParticipantsData }] =
    await Promise.all([
      supabase.from('guilds').select('*').order('name'),
      supabase
        .from('periods')
        .select('*, guilds(*)')
        .eq('is_archived', false)
        .order('created_at', { ascending: false }),
      supabase.from('registered_participants').select('id, name').order('name'),
    ])

  const guildList = (guilds ?? []) as Guild[]
  const hasGuilds = guildList.length > 0

  let period: PeriodWithGuild | null = null
  let participants: Participant[] = []
  let entries: AccountEntry[] = []
  let accountNotes: { account_name: string; notes: string }[] = []

  if (periodId) {
    const [
      { data: periodData },
      { data: participantsData },
      { data: entriesData },
      { data: notesData },
    ] = await Promise.all([
      supabase.from('periods').select('*, guilds(*)').eq('id', periodId).single(),
      supabase.from('participants').select('*').eq('period_id', periodId).order('created_at'),
      supabase.from('account_entries').select('*').eq('period_id', periodId).order('created_at'),
      supabase.from('account_notes').select('account_name, notes').eq('period_id', periodId),
    ])

    period = periodData as PeriodWithGuild | null
    participants = participantsData ?? []
    entries = entriesData ?? []
    accountNotes = notesData ?? []
  }

  const totalWc = entries.reduce((sum, e) => sum + e.wc_value, 0)
  const isArchived = period?.is_archived ?? false

  return (
    <div className="flex flex-col h-full">
      {hasGuilds && (
        <PeriodToolbar
          guilds={guildList}
          activePeriods={(activePeriods ?? []) as PeriodWithGuild[]}
          selectedPeriod={period}
        />
      )}

      {!hasGuilds ? (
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
        <div className="flex-1 overflow-hidden" style={{ height: 'calc(100vh - 8.5rem)' }}>
          <InputPanel
            period={period}
            initialEntries={entries}
            initialNotes={accountNotes}
            initialParticipants={participants}
            totalWc={totalWc}
            isArchived={isArchived}
            registeredParticipants={(registeredParticipantsData ?? []) as { id: string; name: string }[]}
          />
        </div>
      )}
    </div>
  )
}
