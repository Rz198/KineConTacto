import { Link } from 'react-router-dom'
import { Compass } from 'lucide-react'
import { useAuthStore } from '@/features/auth/authStore'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { homeByRole, paths } from '@/routes/paths'

export function NotFoundPage() {
  useDocumentTitle('Página no encontrada')
  const user = useAuthStore((state) => state.user)
  const target = user ? homeByRole[user.role] : paths.login

  return (
    <main className="flex min-h-dvh items-center justify-center bg-canvas p-6">
      <div className="w-full max-w-md rounded-2xl border border-line bg-white p-8 text-center">
        <span className="mx-auto flex size-14 items-center justify-center rounded-full bg-mint-50 text-brand-600">
          <Compass className="size-7" aria-hidden="true" />
        </span>
        <h1 className="mt-5 text-2xl font-bold text-brand-900">No encontramos esta página</h1>
        <p className="mt-3 text-sm leading-relaxed text-ink-soft">
          Es posible que el enlace esté incompleto o que la página ya no exista.
        </p>
        <Link
          to={target}
          className="mt-6 inline-flex h-11 items-center justify-center rounded-xl bg-brand-600 px-5 text-sm font-semibold text-white hover:bg-brand-700"
        >
          {user ? 'Volver al inicio' : 'Ir a iniciar sesión'}
        </Link>
      </div>
    </main>
  )
}
