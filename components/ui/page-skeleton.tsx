export function PageSkeleton() {
  return (
    <div className="flex flex-col h-full p-6 gap-4 animate-pulse">
      {/* Header */}
      <div className="space-y-2 shrink-0">
        <div className="h-7 w-48 rounded-md bg-muted/50" />
        <div className="h-4 w-64 rounded-md bg-muted/30" />
      </div>

      {/* Split area */}
      <div className="flex gap-6 flex-1 min-h-0 overflow-hidden">
        {/* Left panel */}
        <div className="flex-1 flex flex-col gap-3 min-w-0">
          <div className="h-8 w-56 rounded-full bg-muted/30" />
          <div className="flex-1 rounded-lg bg-muted/20 min-h-[200px]" />
        </div>

        {/* Right panel — desktop only */}
        <div className="hidden lg:flex w-80 shrink-0 flex-col gap-3">
          <div className="grid grid-cols-2 gap-2">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="h-20 rounded-lg bg-muted/30" />
            ))}
          </div>
          <div className="flex-1 rounded-lg bg-muted/20 min-h-[120px]" />
        </div>
      </div>
    </div>
  )
}
