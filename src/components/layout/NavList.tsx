import { NavLink } from 'react-router-dom'
import { cn } from '@/lib/cn'
import type { NavItem } from '@/routes/navigation'

interface NavListProps {
  items: NavItem[]
  onNavigate?: () => void
  /** Cantidad pendiente por opción del menú (clave: la ruta). Con 0 no se muestra nada. */
  badges?: Record<string, number>
}

/** Lista vertical de enlaces. NavLink marca aria-current="page" en el activo. */
export function NavList({ items, onNavigate, badges }: NavListProps) {
  return (
    <ul className="flex flex-col gap-1">
      {items.map((item) => {
        const Icon = item.icon
        const count = badges?.[item.to] ?? 0
        return (
          <li key={item.to}>
            <NavLink
              to={item.to}
              end={item.end}
              onClick={onNavigate}
              className={({ isActive }) =>
                cn(
                  'flex min-h-11 items-center gap-3 rounded-xl border-l-4 px-3 text-sm font-semibold transition-colors',
                  isActive
                    ? 'border-brand-600 bg-mint-50 text-brand-700'
                    : 'border-transparent text-ink-soft hover:bg-canvas hover:text-brand-900',
                )
              }
            >
              <Icon className="size-[18px] shrink-0" aria-hidden="true" />
              <span className="flex-1">{item.label}</span>
              {count > 0 && (
                <span className="inline-flex min-w-6 items-center justify-center rounded-full bg-brand-600 px-2 text-xs font-bold leading-6 text-white">
                  {count > 99 ? '99+' : count}
                  <span className="sr-only"> pendientes</span>
                </span>
              )}
            </NavLink>
          </li>
        )
      })}
    </ul>
  )
}
