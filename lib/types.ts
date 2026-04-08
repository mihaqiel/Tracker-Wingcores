export type Guild = {
  id: string
  name: string
  notes: string | null
  created_at: string
}

export type Period = {
  id: string
  guild_id: string
  week_number: number
  period_number: 1 | 2
  schedule_label: string
  wc_remainder: number | null
  is_archived: boolean
  notes: string | null
  created_at: string
}

export type PeriodWithGuild = Period & {
  guilds: Guild
}

export type Participant = {
  id: string
  period_id: string
  name: string
  created_at: string
}

export type AccountEntry = {
  id: string
  period_id: string
  account_name: string
  day_number: 1 | 2 | 3 | 4
  wc_value: number
  has_wing: boolean
  created_at: string
}

export type GuildMember = {
  id: string
  guild_id: string
  position: number  // 1–30
  name: string
  created_at: string
}

export type WcClaim = {
  id: string
  participant_id: string
  period_id: string
  wc_amount: number
  is_claimed: boolean
  claimed_at: string | null
  created_at: string
}

export type WcClaimWithDetails = WcClaim & {
  participants: Participant
  periods: Period & { guilds: Guild }
}

export type AccountNote = {
  id: string
  period_id: string
  account_name: string
  notes: string
}

export interface ClaimGroup {
  name: string
  totalUnclaimed: number
  claims: WcClaimWithDetails[]
}

export type ConsistencyRow = {
  memberName: string
  periodsParticipated: number
  periodsAvailable: number
  participationPct: number
  totalWcEarned: number
}

export type RegisteredParticipant = {
  id: string
  name: string
  notes: string | null
  created_at: string
}

export interface ArsipClaim {
  id: string
  wc_amount: number
  is_claimed: boolean
  participants: { name: string } | null
}

export interface ArsipStat {
  period: PeriodWithGuild
  totalWc: number
  totalWing: number
  participantCount: number
  share: number
  claims: ArsipClaim[]
}
