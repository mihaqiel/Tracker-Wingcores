'use client'

import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/browser'
import { cn } from '@/lib/utils'
import {
  LayoutDashboard,
  Users,
  ClipboardList,
  CheckSquare,
  BarChart2,
  Archive,
  LogOut,
  Swords,
} from 'lucide-react'
import { Button } from '@/components/ui/button'

const navItems = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/guilds', label: 'Guild', icon: Users },
  { href: '/input', label: 'Input', icon: ClipboardList },
  { href: '/claims', label: 'Claims', icon: CheckSquare },
  { href: '/rekap', label: 'Rekap', icon: BarChart2 },
  { href: '/arsip', label: 'Arsip', icon: Archive },
]

export function Sidebar() {
  const pathname = usePathname()
  const router = useRouter()

  async function handleLogout() {
    const supabase = createClient()
    await supabase.auth.signOut()
    router.push('/login')
    router.refresh()
  }

  return (
    <aside className="w-56 shrink-0 border-r border-border bg-card flex flex-col h-screen">
      {/* Brand */}
      <div className="px-4 py-4 border-b border-border flex items-center gap-2.5">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/10 shrink-0">
          <Swords className="h-4 w-4 text-emerald-400" />
        </div>
        <div>
          <p className="text-sm font-bold tracking-tight leading-none">Wingcore</p>
          <p className="text-[10px] text-muted-foreground font-mono uppercase tracking-widest mt-0.5">
            Tracker
          </p>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 p-2 overflow-y-auto">
        <p className="text-[10px] text-muted-foreground/60 font-medium uppercase tracking-widest px-3 pt-3 pb-1.5">
          Menu
        </p>
        <div className="space-y-0.5">
          {navItems.map(({ href, label, icon: Icon }) => {
            const isActive = pathname === href
            return (
              <Link
                key={href}
                href={href}
                className={cn(
                  'flex items-center gap-2.5 px-3 py-2 rounded-md text-sm transition-colors',
                  isActive
                    ? 'bg-emerald-500/10 text-emerald-400 font-medium border-l-2 border-emerald-500 rounded-l-none pl-[10px]'
                    : 'text-muted-foreground hover:text-foreground hover:bg-accent/50'
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {label}
              </Link>
            )
          })}
        </div>
      </nav>

      {/* Footer */}
      <div className="p-2 border-t border-border">
        <Button
          variant="ghost"
          size="sm"
          className="w-full justify-start gap-2.5 text-muted-foreground hover:text-foreground"
          onClick={handleLogout}
        >
          <LogOut className="h-4 w-4 shrink-0" />
          Keluar
        </Button>
      </div>
    </aside>
  )
}
