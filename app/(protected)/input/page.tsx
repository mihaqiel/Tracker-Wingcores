import { createClient } from '@/lib/supabase/server'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { PeriodForm } from '@/components/input/period-form'
import { ParticipantForm } from '@/components/input/participant-form'
import { EntryTable } from '@/components/input/entry-table'
import { ArchiveButton } from '@/components/input/archive-button'
import type { Guild, PeriodWithGuild, Participant, AccountEntry } from '@/lib/types'

interface InputPageProps {
  searchParams: { periodId?: string }
}

export default async function InputPage({ searchParams }: InputPageProps) {
  const supabase = createClient()
  const periodId = searchParams.periodId

  // Always fetch guilds for the create-period form
  const { data: guilds } = await supabase
    .from('guilds')
    .select('*')
    .order('name')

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

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Input Period</h1>
        <p className="text-sm text-muted-foreground">
          Buat period baru, daftarkan peserta, dan input data akun harian.
        </p>
      </div>

      {/* Section 1: Create / select period */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">1. Period</CardTitle>
        </CardHeader>
        <CardContent>
          {period ? (
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <span className="font-medium">{period.guilds.name}</span>
                <Badge variant="outline" className="font-mono text-xs">
                  {period.schedule_label}
                </Badge>
                {isArchived && (
                  <Badge variant="secondary">Diarsipkan</Badge>
                )}
              </div>
              <p className="text-xs text-muted-foreground">
                Untuk memilih period lain, buat period baru di bawah ini.
              </p>
              <Separator />
              <PeriodForm guilds={guilds as Guild[]} />
            </div>
          ) : (
            <PeriodForm guilds={guilds as Guild[]} />
          )}
        </CardContent>
      </Card>

      {/* Section 2: Participants (only shown when period is selected) */}
      {period && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">2. Peserta</CardTitle>
          </CardHeader>
          <CardContent>
            <ParticipantForm
              periodId={period.id}
              initialParticipants={participants}
              disabled={isArchived}
            />
          </CardContent>
        </Card>
      )}

      {/* Section 3: Daily account entries */}
      {period && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">
              3. Data Akun Harian
            </CardTitle>
          </CardHeader>
          <CardContent>
            <EntryTable
              periodId={period.id}
              initialEntries={entries}
              disabled={isArchived}
            />
          </CardContent>
        </Card>
      )}

      {/* Section 4: Archive */}
      {period && !isArchived && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">4. Arsipkan Period</CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <p className="text-sm text-muted-foreground">
              Total WC saat ini:{' '}
              <span className="font-mono font-medium text-foreground">
                {totalWc.toLocaleString()}
              </span>
              {' · '}
              {participants.length} peserta
            </p>
            <ArchiveButton
              periodId={period.id}
              totalWc={totalWc}
              participantCount={participants.length}
            />
          </CardContent>
        </Card>
      )}
    </div>
  )
}
