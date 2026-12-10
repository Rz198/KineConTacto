import { useState } from 'react'
import { NavLink, Outlet } from 'react-router-dom'
import { Menu } from 'lucide-react'
import { Drawer } from '@/components/layout/Drawer'
import { SidebarContent } from '@/components/layout/SidebarContent'
import { EmergencyNotice } from '@/components/ui/EmergencyNotice'
import { Logo } from '@/components/ui/Logo'
import { useAuthStore } from '@/features/auth/authStore'
import { useLogout } from '@/features/auth/useLogout'
import { cn } from '@/lib/cn'
import { pacienteNav } from '@/routes/navigation'
import { useNavBadges } from './useNavBadges'
import { roleLabels } from '@/types'

/**
 * Layout de la PWA del paciente: pensado primero para teléfono.
 * Barra superior simple + barra de navegación inferior con botones grandes.
 * En pantallas amplias el contenido queda en una columna centrada.
 */
export function PacienteLayout() {
  const user = useAuthStore((state) => state.user)
  const logout = useLogout()
  const [menuOpen, setMenuOpen] = useState(false)
  const badges = useNavBadges('paciente')

  if (!user) return null // RequireRole ya garantiza la sesión; esto solo satisface a TypeScript.

  const primaryItems = pacienteNav.filter((item) => item.primary)

  return (
    <div className="min-h-dvh bg-canvas">
      <a
        href="#contenido"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-brand-900 focus:px-4 focus:py-3 focus:text-white"
      >
        Saltar al contenido
      </a>

      <header className="sticky top-0 z-20 border-b border-line bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-2xl items-center justify-between px-4">
          <Logo />
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            aria-label="Abrir menú"
            className="flex size-11 items-center justify-center rounded-xl text-ink-soft hover:bg-mint-50"
          >
            <Menu className="size-6" aria-hidden="true" />
          </button>
        </div>
      </header>

      <Drawer open={menuOpen} onClose={() => setMenuOpen(false)} label="Menú principal">
        <SidebarContent
          items={pacienteNav}
          eyebrow={`Espacio ${roleLabels.paciente}`}
          organization={user.organization}
          onLogout={logout}
          onNavigate={() => setMenuOpen(false)}
          badges={badges}
        />
      </Drawer>

      <main id="contenido" tabIndex={-1} className="mx-auto w-full max-w-2xl px-4 pb-32 pt-6 outline-none">
        <Outlet />
        <EmergencyNotice className="mt-8" />
      </main>

      <nav
        aria-label="Navegación inferior"
        className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-white pb-[env(safe-area-inset-bottom)]"
      >
        <ul className="mx-auto grid max-w-2xl grid-cols-4">
          {primaryItems.map((item) => {
            const Icon = item.icon
            return (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    cn(
                      'flex min-h-16 flex-col items-center justify-center gap-1 border-t-4 px-1 text-xs font-semibold transition-colors',
                      isActive ? 'border-brand-600 text-brand-700' : 'border-transparent text-ink-soft',
                    )
                  }
                >
                  <span className="relative">
                    <Icon className="size-6" aria-hidden="true" />
                    {(badges[item.to] ?? 0) > 0 && (
                      <span className="absolute -right-2 -top-1.5 min-w-4 rounded-full bg-danger-700 px-1 text-center text-[10px] font-bold leading-4 text-white">
                        {badges[item.to]}
                        <span className="sr-only"> mensajes sin leer</span>
                      </span>
                    )}
                  </span>
                  {item.shortLabel ?? item.label}
                </NavLink>
              </li>
            )
          })}
        </ul>
      </nav>
    </div>
  )
}
