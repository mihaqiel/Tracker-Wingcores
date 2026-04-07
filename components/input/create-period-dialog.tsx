'use client'

import { useState } from 'react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Plus } from 'lucide-react'
import { PeriodForm } from '@/components/input/period-form'
import type { Guild, PeriodWithGuild } from '@/lib/types'

interface CreatePeriodDialogProps {
  guilds: Guild[]
  activePeriods: PeriodWithGuild[]
}

export function CreatePeriodDialog({ guilds, activePeriods }: CreatePeriodDialogProps) {
  const [open, setOpen] = useState(false)

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={<Button size="sm" variant="outline" className="gap-1.5 h-8" />}
      >
        <Plus className="h-3.5 w-3.5" />
        Buat Period
      </DialogTrigger>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Buat Period Baru</DialogTitle>
        </DialogHeader>
        <PeriodForm guilds={guilds} activePeriods={activePeriods} />
      </DialogContent>
    </Dialog>
  )
}
