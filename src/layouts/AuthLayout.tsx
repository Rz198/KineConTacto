import { Outlet } from 'react-router-dom'
import { Logo } from '@/components/ui/Logo'

/**
 * Marco compartido de las pantallas de acceso (login, recuperar y restablecer contraseña):
 * panel de marca en escritorio y formulario centrado en cualquier pantalla.
 */
export function AuthLayout() {
  return (
    <div className="min-h-dvh bg-canvas lg:grid lg:grid-cols-[44%_1fr]">
      <aside className="relative hidden overflow-hidden bg-linear-to-br from-brand-900 to-brand-700 p-12 lg:flex lg:flex-col lg:justify-between">
        <div aria-hidden="true" className="absolute -right-24 -top-24 size-80 rounded-full bg-leaf-300/10" />
        <div aria-hidden="true" className="absolute -bottom-32 -left-20 size-96 rounded-full bg-leaf-300/10" />
        <Logo tone="light" variant="full" className="relative w-44" />
        <div className="relative max-w-md">
          <p className="mb-4 text-sm font-semibold uppercase tracking-widest text-leaf-300">
            Plataforma de rehabilitación
          </p>
          <p className="text-5xl font-bold leading-tight tracking-tight text-white">
            Tu rehabilitación, <span className="text-leaf-300">siempre conectada.</span>
          </p>
          <p className="mt-6 text-base leading-7 text-mint-100">
            Seguimiento claro, ejercicios guiados y comunicación cercana entre kinesiólogos y pacientes.
          </p>
        </div>
        <p className="relative text-xs text-mint-100">Información clínica confidencial</p>
      </aside>

      <main id="contenido" className="flex min-h-dvh items-center justify-center p-6">
        <div className="w-full max-w-[440px]">
          <div className="mb-8 flex justify-center lg:hidden">
            <Logo variant="full" className="w-28" />
          </div>
          <Outlet />
        </div>
      </main>
    </div>
  )
}
