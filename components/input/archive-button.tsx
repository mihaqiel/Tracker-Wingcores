'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { archivePeriod } from '@/lib/actions/periods'
import { Button } from '@/components/ui/button'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { Archive } from 'lucide-react'

interface ArchiveButtonProps {
  periodId: string
  totalWc: number
  participantCount: number
}

export function ArchiveButton({
  periodId,
  totalWc,
  participantCount,
}: ArchiveButtonProps) {
  const router = useRouter()
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()

  const share = participantCount > 0 ? Math.floor(totalWc / participantCount) : 0
  const remainder = participantCount > 0 ? totalWc % participantCount : 0

  function handleArchive() {
    setError(null)
    startTransition(async () => {
      const result = await archivePeriod(periodId)
      if ('error' in result) {
        setError(result.error)
        return
      }
      router.push('/arsip')
    })
  }

  return (
    <div className="space-y-2">
      <AlertDialog>
        <AlertDialogTrigger
          render={
            <Button
              variant="destructive"
              disabled={isPending || participantCount === 0}
              className="gap-2"
            >
              <Archive className="h-4 w-4" />
              Arsipkan Period
            </Button>
          }
        />
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Arsipkan period ini?</AlertDialogTitle>
            <AlertDialogDescription>
              Tindakan ini tidak dapat dibatalkan. Data berikut akan dihitung
              dan dikunci:
            </AlertDialogDescription>
            <div className="bg-muted rounded-md p-3 font-mono text-sm space-y-1">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Total WC</span>
                <span>{totalWc.toLocaleString()}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Peserta</span>
                <span>{participantCount}</span>
              </div>
              <div className="flex justify-between font-semibold">
                <span className="text-muted-foreground">Share/orang</span>
                <span>{share.toLocaleString()}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Sisa (tidak dibagi)</span>
                <span>{remainder.toLocaleString()}</span>
              </div>
            </div>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleArchive}
              disabled={isPending}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {isPending ? 'Mengarsipkan...' : 'Ya, Arsipkan'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {error && <p className="text-sm text-destructive">{error}</p>}

      {participantCount === 0 && (
        <p className="text-xs text-muted-foreground">
          Tambahkan peserta terlebih dahulu sebelum mengarsipkan.
        </p>
      )}
    </div>
  )
}
