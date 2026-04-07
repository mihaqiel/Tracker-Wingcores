'use client'

import { useState, useRef, useTransition } from 'react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { extractNamesFromImage } from '@/lib/actions/roster-import'
import { Upload, FileSpreadsheet, Type, Loader2, AlertCircle, CheckCircle2, ImageIcon } from 'lucide-react'
import { cn } from '@/lib/utils'

interface RosterImportDialogProps {
  guildName: string
  onImport: (names: string[]) => void
}

type MediaType = 'image/jpeg' | 'image/png' | 'image/gif' | 'image/webp'

function isValidMediaType(type: string): type is MediaType {
  return ['image/jpeg', 'image/png', 'image/gif', 'image/webp'].includes(type)
}

/** Resize + re-encode as JPEG ≤1568px so Anthropic's vision API accepts it */
function compressForVision(dataUrl: string): Promise<{ base64: string; type: MediaType }> {
  return new Promise((resolve) => {
    const img = new window.Image()
    img.onload = () => {
      const MAX = 1568
      let { width, height } = img
      if (width > MAX || height > MAX) {
        const ratio = Math.min(MAX / width, MAX / height)
        width = Math.round(width * ratio)
        height = Math.round(height * ratio)
      }
      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      canvas.getContext('2d')!.drawImage(img, 0, 0, width, height)
      const out = canvas.toDataURL('image/jpeg', 0.85)
      resolve({ base64: out.split(',')[1], type: 'image/jpeg' })
    }
    img.src = dataUrl
  })
}

// ── Screenshot Tab ────────────────────────────────────────────────────────────
function ScreenshotTab({ onApply }: { onApply: (names: string[]) => void }) {
  const [imagePreview, setImagePreview] = useState<string | null>(null)
  const [imageBase64, setImageBase64] = useState<string | null>(null)
  const [imageType, setImageType] = useState<MediaType>('image/png')
  const [names, setNames] = useState<string[]>([])
  const [error, setError] = useState<string | null>(null)
  const [isPending, startTransition] = useTransition()
  const fileInputRef = useRef<HTMLInputElement>(null)
  const dropRef = useRef<HTMLDivElement>(null)

  function handleFile(file: File) {
    if (!file.type.startsWith('image/')) {
      setError('File harus berupa gambar (PNG, JPG, WEBP, GIF).')
      return
    }
    if (!isValidMediaType(file.type)) {
      setError('Format gambar tidak didukung. Gunakan PNG atau JPG.')
      return
    }
    setError(null)
    setNames([])
    setImageType(file.type)

    const reader = new FileReader()
    reader.onload = (e) => {
      const dataUrl = e.target?.result as string
      setImagePreview(dataUrl)
      // Compress to ≤1568px JPEG before storing — keeps Anthropic API happy
      compressForVision(dataUrl).then(({ base64, type }) => {
        setImageBase64(base64)
        setImageType(type)
      })
    }
    reader.readAsDataURL(file)
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault()
    const file = e.dataTransfer.files[0]
    if (file) handleFile(file)
  }

  function handleAnalyze() {
    if (!imageBase64) return
    setError(null)
    startTransition(async () => {
      const result = await extractNamesFromImage(imageBase64, imageType)
      if ('error' in result) {
        setError(result.error)
        return
      }
      setNames(result.names)
    })
  }

  return (
    <div className="space-y-4">
      {/* Drop zone */}
      <div
        ref={dropRef}
        onDrop={handleDrop}
        onDragOver={(e) => e.preventDefault()}
        onClick={() => fileInputRef.current?.click()}
        className={cn(
          'border-2 border-dashed rounded-lg p-6 text-center cursor-pointer transition-colors',
          imagePreview
            ? 'border-emerald-500/30 bg-emerald-500/5'
            : 'border-border hover:border-muted-foreground/40 hover:bg-accent/30'
        )}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          className="hidden"
          onChange={(e) => { if (e.target.files?.[0]) handleFile(e.target.files[0]) }}
        />
        {imagePreview ? (
          <div className="space-y-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={imagePreview}
              alt="Preview"
              className="max-h-48 mx-auto rounded-md object-contain"
            />
            <p className="text-xs text-muted-foreground">Klik untuk ganti gambar</p>
          </div>
        ) : (
          <div className="space-y-2">
            <ImageIcon className="mx-auto h-8 w-8 text-muted-foreground/40" />
            <p className="text-sm font-medium">Seret screenshot ke sini</p>
            <p className="text-xs text-muted-foreground">atau klik untuk pilih file (PNG, JPG, WEBP)</p>
          </div>
        )}
      </div>

      {imageBase64 && (
        <Button
          type="button"
          onClick={handleAnalyze}
          disabled={isPending}
          className="w-full gap-2"
          size="sm"
        >
          {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
          {isPending ? 'Menganalisis…' : 'Analisis Screenshot'}
        </Button>
      )}

      {error && (
        <div className="flex items-start gap-2 text-xs text-destructive bg-destructive/10 border border-destructive/20 rounded-md p-2.5">
          <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
          {error}
        </div>
      )}

      {names.length > 0 && (
        <NamesPreview names={names} onChange={setNames} onApply={onApply} />
      )}
    </div>
  )
}

// ── Excel Tab ─────────────────────────────────────────────────────────────────
function ExcelTab({ onApply }: { onApply: (names: string[]) => void }) {
  const [names, setNames] = useState<string[]>([])
  const [error, setError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  async function handleFile(file: File) {
    const ext = file.name.split('.').pop()?.toLowerCase()
    if (!['xlsx', 'xls', 'csv'].includes(ext ?? '')) {
      setError('File harus berformat .xlsx, .xls, atau .csv')
      return
    }
    setError(null)
    setIsLoading(true)
    setNames([])

    try {
      const XLSX = await import('xlsx')
      const buffer = await file.arrayBuffer()
      const workbook = XLSX.read(buffer, { type: 'array' })

      const sheetName = workbook.SheetNames[0]
      const sheet = workbook.Sheets[sheetName]
      const rows = XLSX.utils.sheet_to_json<string[]>(sheet, { header: 1 })

      // Take first non-empty cell of each row (column A), up to 30
      const extracted = rows
        .map((row) => String(row[0] ?? '').trim())
        .filter(Boolean)
        .slice(0, 30)

      if (extracted.length === 0) {
        setError('Tidak ada data ditemukan di kolom pertama file.')
        return
      }

      setNames(extracted)
    } catch (err) {
      setError(`Gagal membaca file: ${err instanceof Error ? err.message : 'Format tidak dikenali'}`)
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="space-y-4">
      <div
        onClick={() => fileInputRef.current?.click()}
        className="border-2 border-dashed rounded-lg p-6 text-center cursor-pointer transition-colors border-border hover:border-muted-foreground/40 hover:bg-accent/30"
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".xlsx,.xls,.csv"
          className="hidden"
          onChange={(e) => { if (e.target.files?.[0]) handleFile(e.target.files[0]) }}
        />
        <FileSpreadsheet className="mx-auto h-8 w-8 text-muted-foreground/40 mb-2" />
        <p className="text-sm font-medium">Pilih file Excel atau CSV</p>
        <p className="text-xs text-muted-foreground mt-1">
          Nama anggota harus ada di <span className="font-mono">Kolom A</span>, satu per baris
        </p>
      </div>

      {isLoading && (
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          Membaca file…
        </div>
      )}

      {error && (
        <div className="flex items-start gap-2 text-xs text-destructive bg-destructive/10 border border-destructive/20 rounded-md p-2.5">
          <AlertCircle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
          {error}
        </div>
      )}

      {names.length > 0 && (
        <NamesPreview names={names} onChange={setNames} onApply={onApply} />
      )}
    </div>
  )
}

// ── Text Tab ──────────────────────────────────────────────────────────────────
function TextTab({ onApply }: { onApply: (names: string[]) => void }) {
  const [text, setText] = useState('')

  const names = text
    .split(/[\n,]+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 30)

  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <p className="text-xs text-muted-foreground">
          Tempel nama anggota — satu per baris atau pisahkan dengan koma. Maks 30 nama.
        </p>
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={'Hikona_01\nHikona_02\nMihaqiel01\n…'}
          rows={10}
          className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm font-mono placeholder:text-muted-foreground/40 focus:outline-none focus:ring-1 focus:ring-ring resize-none"
        />
      </div>

      {names.length > 0 && (
        <NamesPreview names={names} onChange={() => {}} onApply={onApply} hideEdit />
      )}
    </div>
  )
}

// ── Shared: Names Preview ─────────────────────────────────────────────────────
function NamesPreview({
  names,
  onChange,
  onApply,
  hideEdit = false,
}: {
  names: string[]
  onChange: (names: string[]) => void
  onApply: (names: string[]) => void
  hideEdit?: boolean
}) {
  return (
    <div className="space-y-3 border rounded-lg p-3 bg-muted/20">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5 text-xs font-medium">
          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
          <span>{names.length} nama terdeteksi</span>
        </div>
        {!hideEdit && (
          <span className="text-[10px] text-muted-foreground">Klik nama untuk edit</span>
        )}
      </div>

      <div className="grid grid-cols-2 gap-x-4 gap-y-0.5 max-h-48 overflow-y-auto
        [&::-webkit-scrollbar]:w-1 [&::-webkit-scrollbar-track]:bg-transparent
        [&::-webkit-scrollbar-thumb]:bg-zinc-700 [&::-webkit-scrollbar-thumb]:rounded-full">
        {names.map((name, i) => (
          <div key={i} className="flex items-center gap-1.5 py-0.5">
            <span className="text-[10px] text-muted-foreground w-5 text-right shrink-0 font-mono">
              {i + 1}
            </span>
            {hideEdit ? (
              <span className="text-xs">{name}</span>
            ) : (
              <input
                value={name}
                onChange={(e) => {
                  const updated = [...names]
                  updated[i] = e.target.value
                  onChange(updated)
                }}
                aria-label={`Nama ${i + 1}`}
                className="flex-1 text-xs bg-transparent border-b border-transparent hover:border-border focus:border-primary outline-none py-0.5 min-w-0"
              />
            )}
          </div>
        ))}
      </div>

      <Button
        type="button"
        size="sm"
        className="w-full gap-1.5"
        onClick={() => onApply(names.filter(Boolean))}
      >
        <CheckCircle2 className="h-3.5 w-3.5" />
        Terapkan ke Roster
      </Button>
    </div>
  )
}

// ── Main Dialog ───────────────────────────────────────────────────────────────
export function RosterImportDialog({ guildName, onImport }: RosterImportDialogProps) {
  const [open, setOpen] = useState(false)

  function handleApply(names: string[]) {
    onImport(names)
    setOpen(false)
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger
        render={<Button type="button" size="sm" variant="outline" className="gap-1.5 h-7 text-xs" />}
      >
        <Upload className="h-3 w-3" />
        Import
      </DialogTrigger>
      <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto
        [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-zinc-900
        [&::-webkit-scrollbar-thumb]:bg-zinc-700 [&::-webkit-scrollbar-thumb]:rounded-full">
        <DialogHeader>
          <DialogTitle>Import Roster — {guildName}</DialogTitle>
        </DialogHeader>

        <Tabs defaultValue="screenshot" className="mt-1">
          <TabsList className="w-full grid grid-cols-3">
            <TabsTrigger value="screenshot" className="gap-1.5 text-xs">
              <ImageIcon className="h-3.5 w-3.5" /> Screenshot
            </TabsTrigger>
            <TabsTrigger value="excel" className="gap-1.5 text-xs">
              <FileSpreadsheet className="h-3.5 w-3.5" /> Excel/CSV
            </TabsTrigger>
            <TabsTrigger value="text" className="gap-1.5 text-xs">
              <Type className="h-3.5 w-3.5" /> Teks
            </TabsTrigger>
          </TabsList>

          <TabsContent value="screenshot" className="mt-4">
            <ScreenshotTab onApply={handleApply} />
          </TabsContent>

          <TabsContent value="excel" className="mt-4">
            <ExcelTab onApply={handleApply} />
          </TabsContent>

          <TabsContent value="text" className="mt-4">
            <TextTab onApply={handleApply} />
          </TabsContent>
        </Tabs>

        <p className="text-[10px] text-muted-foreground border-t pt-3 mt-1">
          Import akan <strong>menimpa</strong> roster yang sudah ada. Klik &quot;Terapkan ke Roster&quot;
          untuk konfirmasi, lalu &quot;Simpan Roster&quot; untuk menyimpan ke database.
        </p>
      </DialogContent>
    </Dialog>
  )
}
