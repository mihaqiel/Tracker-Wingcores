import { createClient } from '@/lib/supabase/server'
import { GuildManager } from '@/components/input/guild-manager'
import { ArrowRight, Users } from 'lucide-react'
import type { GuildMember } from '@/lib/types'

export default async function GuildsPage() {
  const supabase = createClient()

  const [{ data: guilds }, { data: allMembers }] = await Promise.all([
    supabase.from('guilds').select('*').order('name'),
    supabase.from('guild_members').select('*').order('position'),
  ])

  const membersByGuild: Record<string, GuildMember[]> = {}
  for (const m of (allMembers ?? []) as GuildMember[]) {
    if (!membersByGuild[m.guild_id]) membersByGuild[m.guild_id] = []
    membersByGuild[m.guild_id].push(m)
  }

  const totalMembers = (allMembers ?? []).length
  const guildCount = (guilds ?? []).length

  return (
    <div className="flex-1 overflow-y-auto p-6">
      <div className="max-w-3xl space-y-4">
        {/* Header */}
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Guild</h1>
          <p className="text-sm text-muted-foreground">
            Kelola guild dan roster anggota sebelum membuat period.
          </p>
        </div>

        {/* Next-step hint banner */}
        {guildCount > 0 && totalMembers > 0 && (
          <a
            href="/input"
            className="flex items-center justify-between gap-3 p-3 rounded-lg border border-emerald-500/20 bg-emerald-500/5 text-sm hover:bg-emerald-500/10 transition-colors group"
          >
            <div className="flex items-center gap-2.5">
              <div className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500/20 shrink-0">
                <Users className="h-3.5 w-3.5 text-emerald-400" />
              </div>
              <span className="text-muted-foreground">
                Roster sudah terisi —{' '}
                <span className="text-emerald-400 font-medium">
                  buat period di halaman Input
                </span>
              </span>
            </div>
            <ArrowRight className="h-4 w-4 text-emerald-400 shrink-0 group-hover:translate-x-0.5 transition-transform" />
          </a>
        )}

        {/* Guild manager */}
        <GuildManager
          initialGuilds={guilds ?? []}
          initialMembersByGuild={membersByGuild}
          initialOpen={true}
        />
      </div>
    </div>
  )
}
