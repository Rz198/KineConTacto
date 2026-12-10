import { Link } from 'react-router-dom'
import { ShieldAlert } from 'lucide-react'
import { useAuthStore } from '@/features/auth/authStore'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { homeByRole, paths } from '@/routes/paths'

export function AccessDeniedPage() {
  useDocumentTitle('Acceso denegado')
  const user = useAuthStore((state) => state.user)
  const target = user ? homeByRole[user.role] : paths.login

  return (
    <main className="flex min-h-dvh items-center justify-center bg-canvas p-6">
      <div className="w-full max-w-md rounded-2xl border border-line bg-white p-8 text-center">
        <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-danger-50 text-danger-700">
          <ShieldAlert className="size-7" aria-hidden="true" />
        </span>
        <h1 className="mt-5 text-2xl font-bold text-brand-900">No tienes acceso a esta sección</h1>
        <p className="mt-3 text-sm leading-relaxed text-ink-soft">
          Tu cuenta no tiene permiso para ver esta página. Cada persona solo puede consultar la información de su propio
          espacio.
        </p>
        <Link
          to={target}
          className="mt-6 inline-flex h-11 items-center justify-center rounded-xl bg-brand-600 px-5 text-sm font-semibold text-white hover:bg-brand-700"
        >
          {user ? 'Volver a mi espacio' : 'Ir a iniciar sesión'}
        </Link>
      </div>
    </main>
  )
}
