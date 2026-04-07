import { cn } from '@/lib/utils'

export type StatusType = 'active' | 'archived' | 'claimed' | 'unclaimed' | 'wing'

const config: Record<StatusType, { dot: string; text: string; bg: string; border: string; label: string }> = {
  active: {
    dot: 'bg-emerald-400',
    text: 'text-emerald-400',
    bg: 'bg-emerald-500/10',
    border: 'border-emerald-500/20',
    label: 'Aktif',
  },
  archived: {
    dot: 'bg-zinc-400',
    text: 'text-zinc-400',
    bg: 'bg-zinc-500/10',
    border: 'border-zinc-500/20',
    label: 'Diarsipkan',
  },
  claimed: {
    dot: 'bg-emerald-400',
    text: 'text-emerald-400',
    bg: 'bg-emerald-500/10',
    border: 'border-emerald-500/20',
    label: 'Klaim ✓',
  },
  unclaimed: {
    dot: 'bg-amber-400',
    text: 'text-amber-400',
    bg: 'bg-amber-500/10',
    border: 'border-amber-500/20',
    label: 'Belum',
  },
  wing: {
    dot: 'bg-sky-400',
    text: 'text-sky-400',
    bg: 'bg-sky-500/10',
    border: 'border-sky-500/20',
    label: 'Wing ✓',
  },
}

interface StatusChipProps {
  status: StatusType
  label?: string
  className?: string
}

export function StatusChip({ status, label, className }: StatusChipProps) {
  const c = config[status]
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-medium',
        c.bg,
        c.border,
        c.text,
        className
      )}
    >
      <span className={cn('h-1.5 w-1.5 rounded-full shrink-0', c.dot)} />
      {label ?? c.label}
    </span>
  )
}
