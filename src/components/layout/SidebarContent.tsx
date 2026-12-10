import { LogOut } from 'lucide-react'
import { Logo } from '@/components/ui/Logo'
import type { NavItem } from '@/routes/navigation'
import { NavList } from './NavList'

interface SidebarContentProps {
  items: NavItem[]
  /** Texto pequeño sobre el menú, ej.: "Espacio Kinesiólogo/a". */
  eyebrow: string
  organization?: string
  onLogout: () => void
  onNavigate?: () => void
  badges?: Record<string, number>
}

/** Contenido del menú lateral: se reutiliza en la barra fija (escritorio) y en el drawer (móvil). */
export function SidebarContent({ items, eyebrow, organization, onLogout, onNavigate, badges }: SidebarContentProps) {
  return (
    <div className="flex h-full flex-col">
      <div className="flex h-16 shrink-0 items-center border-b border-line px-6">
        <Logo />
      </div>

      <nav aria-label="Navegación principal" className="flex-1 overflow-y-auto p-4">
        <p className="mb-3 px-3 text-xs font-bold uppercase tracking-widest text-ink-soft">{eyebrow}</p>
        <NavList items={items} onNavigate={onNavigate} badges={badges} />
      </nav>

      <div className="shrink-0 border-t border-line p-4">
        {organization && (
          <div className="rounded-xl bg-canvas p-3">
            <p className="text-xs text-ink-soft">Organización</p>
            <p className="mt-0.5 truncate text-sm font-bold text-brand-900">{organization}</p>
          </div>
        )}
        <button
          type="button"
          onClick={onLogout}
          className="mt-2 flex h-11 w-full items-center gap-2 rounded-xl px-3 text-sm font-semibold text-ink-soft transition-colors hover:bg-canvas hover:text-brand-900"
        >
          <LogOut className="size-[18px]" aria-hidden="true" />
          Cerrar sesión
        </button>
      </div>
    </div>
  )
}
