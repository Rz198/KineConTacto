import { useState } from 'react'
import { Outlet } from 'react-router-dom'
import { Menu } from 'lucide-react'
import { Drawer } from '@/components/layout/Drawer'
import { SidebarContent } from '@/components/layout/SidebarContent'
import { Avatar } from '@/components/ui/Avatar'
import { useAuthStore } from '@/features/auth/authStore'
import { useLogout } from '@/features/auth/useLogout'
import { kinesiologoNav } from '@/routes/navigation'
import { useNavBadges } from './useNavBadges'
import { roleLabels } from '@/types'

/**
 * Layout del portal del kinesiólogo (escritorio, tablet y móvil):
 * menú lateral fijo en pantallas grandes y drawer en pantallas pequeñas.
 */
export function KinesiologoLayout() {
  const user = useAuthStore((state) => state.user)
  const logout = useLogout()
  const [menuOpen, setMenuOpen] = useState(false)
  const badges = useNavBadges('kinesiologo')

  if (!user) return null // RequireRole ya garantiza la sesión; esto solo satisface a TypeScript.

  const sidebarProps = {
    items: kinesiologoNav,
    eyebrow: `Espacio ${roleLabels.kinesiologo}`,
    organization: user.organization,
    onLogout: logout,
    badges,
  }

  return (
    <div className="min-h-dvh bg-canvas">
      <a
        href="#contenido"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-xl focus:bg-brand-900 focus:px-4 focus:py-3 focus:text-white"
      >
        Saltar al contenido
      </a>

      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-line bg-white lg:block">
        <SidebarContent {...sidebarProps} />
      </aside>

      <Drawer open={menuOpen} onClose={() => setMenuOpen(false)} label="Menú principal" className="lg:hidden">
        <SidebarContent {...sidebarProps} onNavigate={() => setMenuOpen(false)} />
      </Drawer>

      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-line bg-white/95 px-4 backdrop-blur sm:px-6">
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            aria-label="Abrir menú"
            className="flex size-11 items-center justify-center rounded-xl text-ink-soft hover:bg-mint-50 lg:hidden"
          >
            <Menu className="size-6" aria-hidden="true" />
          </button>
          <div className="ml-auto flex items-center gap-3">
            <Avatar name={user.name} />
            <div className="hidden sm:block">
              <p className="text-sm font-bold leading-tight text-brand-900">{user.name}</p>
              <p className="text-xs text-ink-soft">{roleLabels[user.role]}</p>
            </div>
          </div>
        </header>

        <main id="contenido" tabIndex={-1} className="mx-auto max-w-[1280px] p-4 outline-none sm:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
