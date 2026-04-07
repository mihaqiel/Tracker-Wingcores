import { cn } from '@/lib/utils'
import type { LucideIcon } from 'lucide-react'

interface StatCardProps {
  title: string
  value: string | number
  icon: LucideIcon
  iconColor?: string
  iconBg?: string
  description?: string
  className?: string
}

export function StatCard({
  title,
  value,
  icon: Icon,
  iconColor = 'text-muted-foreground',
  iconBg = 'bg-muted',
  description,
  className,
}: StatCardProps) {
  return (
    <div className={cn('rounded-lg border border-border bg-card p-4 space-y-3', className)}>
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-medium text-muted-foreground leading-none">{title}</p>
        <div className={cn('flex h-7 w-7 items-center justify-center rounded-lg shrink-0', iconBg)}>
          <Icon className={cn('h-3.5 w-3.5', iconColor)} />
        </div>
      </div>
      <div>
        <p className="text-2xl font-bold font-mono tracking-tight">
          {typeof value === 'number' ? value.toLocaleString() : value}
        </p>
        {description && (
          <p className="text-xs text-muted-foreground mt-0.5">{description}</p>
        )}
      </div>
    </div>
  )
}
