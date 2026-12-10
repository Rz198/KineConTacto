import { useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useMutation } from '@tanstack/react-query'
import { Circle, CircleCheck, ShieldCheck } from 'lucide-react'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { PasswordField } from '@/components/ui/PasswordField'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { cn } from '@/lib/cn'
import { paths } from '@/routes/paths'
import { resetPassword } from '@/services/authService'
import { ApiError } from '@/services/http'
import { getPasswordChecks, PASSWORD_MAX_LENGTH, validateNewPassword, type NewPasswordErrors } from './validation'

const linkClass =
  'inline-flex min-h-11 items-center text-sm font-semibold text-brand-700 underline-offset-4 hover:underline'

export function ResetPasswordPage() {
  useDocumentTitle('Crear contraseña nueva')

  const [searchParams] = useSearchParams()
  const token = searchParams.get('token')?.trim() ?? ''

  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [errors, setErrors] = useState<NewPasswordErrors>({})

  const mutation = useMutation({ mutationFn: resetPassword })

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (mutation.isPending) return
    const found = validateNewPassword(password, confirm)
    setErrors(found)
    if (found.password || found.confirm) return
    mutation.mutate({ token, password })
  }

  if (mutation.isSuccess) {
    return (
      <div>
        <span className="flex size-14 items-center justify-center rounded-full bg-leaf-50 text-leaf-700">
          <ShieldCheck className="size-7" aria-hidden="true" />
        </span>
        <h1 className="mt-5 text-3xl font-bold tracking-tight text-brand-900">Contraseña actualizada</h1>
        <p className="mt-3 text-sm leading-relaxed text-ink-soft">
          Ya puedes iniciar sesión con tu contraseña nueva.
        </p>
        <Link
          to={paths.login}
          replace
          className="mt-6 inline-flex h-12 items-center justify-center rounded-xl bg-brand-600 px-6 text-base font-semibold text-white hover:bg-brand-700"
        >
          Ir a iniciar sesión
        </Link>
      </div>
    )
  }

  // Sin token en la dirección, o token que el servidor ya rechazó (vencido o usado).
  const linkInvalid = token === '' || (mutation.error instanceof ApiError && mutation.error.status === 410)
  if (linkInvalid) {
    return (
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-brand-900">Este enlace ya no es válido</h1>
        <Alert tone="warning" className="mt-6">
          El enlace para crear tu contraseña venció, ya fue usado o está incompleto. Solicita uno nuevo para continuar.
        </Alert>
        <div className="mt-6 flex flex-wrap gap-x-6">
          <Link to={paths.forgotPassword} className={linkClass}>
            Solicitar un enlace nuevo
          </Link>
          <Link to={paths.login} className={linkClass}>
            Volver a iniciar sesión
          </Link>
        </div>
      </div>
    )
  }

  const checks = getPasswordChecks(password)
  const apiMessage =
    mutation.error instanceof ApiError
      ? mutation.error.message
      : 'No pudimos actualizar tu contraseña. Inténtalo de nuevo en unos minutos.'

  return (
    <form onSubmit={handleSubmit} noValidate>
      <h1 className="text-3xl font-bold tracking-tight text-brand-900">Crea tu contraseña nueva</h1>
      <p className="mt-2 text-sm leading-relaxed text-ink-soft">
        Elige una contraseña que no uses en otros sitios. Una frase larga es más segura y más fácil de recordar.
      </p>

      <div className="mt-7 flex flex-col gap-4">
        <PasswordField
          label="Contraseña nueva"
          name="new-password"
          autoComplete="new-password"
          maxLength={PASSWORD_MAX_LENGTH}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={errors.password}
        />

        <ul aria-label="Requisitos de la contraseña" className="-mt-1 flex flex-col gap-1.5 text-sm">
          {checks.map((check) => (
            <li
              key={check.id}
              className={cn('flex items-center gap-2', check.met ? 'font-medium text-leaf-700' : 'text-ink-soft')}
            >
              {check.met ? (
                <CircleCheck className="size-4 shrink-0" aria-hidden="true" />
              ) : (
                <Circle className="size-4 shrink-0" aria-hidden="true" />
              )}
              {check.label}
              <span className="sr-only">{check.met ? ' (cumplido)' : ' (pendiente)'}</span>
            </li>
          ))}
        </ul>

        <PasswordField
          label="Repite la contraseña"
          name="confirm-password"
          autoComplete="new-password"
          maxLength={PASSWORD_MAX_LENGTH}
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          error={errors.confirm}
        />

        {mutation.isError && <Alert tone="danger">{apiMessage}</Alert>}

        <Button type="submit" size="lg" loading={mutation.isPending}>
          {mutation.isPending ? 'Guardando…' : 'Guardar contraseña'}
        </Button>
      </div>
    </form>
  )
}
