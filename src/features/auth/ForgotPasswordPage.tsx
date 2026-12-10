import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useMutation } from '@tanstack/react-query'
import { ArrowLeft, MailCheck } from 'lucide-react'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { TextField } from '@/components/ui/TextField'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { paths } from '@/routes/paths'
import { requestPasswordReset } from '@/services/authService'
import { ApiError } from '@/services/http'
import { validateEmail } from './validation'

function BackToLogin() {
  return (
    <Link
      to={paths.login}
      className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-brand-700 underline-offset-4 hover:underline"
    >
      <ArrowLeft className="size-4" aria-hidden="true" />
      Volver a iniciar sesión
    </Link>
  )
}

export function ForgotPasswordPage() {
  useDocumentTitle('Recuperar contraseña')

  const [email, setEmail] = useState('')
  const [error, setError] = useState<string | undefined>()

  const mutation = useMutation({ mutationFn: requestPasswordReset })

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (mutation.isPending) return
    const found = validateEmail(email)
    setError(found)
    if (found) return
    mutation.mutate(email.trim())
  }

  // La confirmación es la misma exista o no la cuenta: no se revela qué correos están registrados.
  if (mutation.isSuccess) {
    return (
      <div>
        <span className="flex size-14 items-center justify-center rounded-full bg-mint-50 text-brand-600">
          <MailCheck className="size-7" aria-hidden="true" />
        </span>
        <h1 className="mt-5 text-3xl font-bold tracking-tight text-brand-900">Revisa tu correo</h1>
        <p className="mt-3 text-sm leading-relaxed text-ink-soft">
          Si <strong className="text-brand-900">{email.trim()}</strong> está registrado en KineConTacto, te enviamos un
          enlace para crear una contraseña nueva. El enlace tiene una duración limitada.
        </p>
        <p className="mt-3 text-sm leading-relaxed text-ink-soft">
          ¿No lo ves? Revisa la carpeta de correo no deseado o vuelve a intentarlo en unos minutos.
        </p>
        <div className="mt-6">
          <BackToLogin />
        </div>
      </div>
    )
  }

  const apiMessage =
    mutation.error instanceof ApiError
      ? mutation.error.message
      : 'No pudimos enviar el correo. Inténtalo de nuevo en unos minutos.'

  return (
    <form onSubmit={handleSubmit} noValidate>
      <h1 className="text-3xl font-bold tracking-tight text-brand-900">Recupera tu contraseña</h1>
      <p className="mt-2 text-sm leading-relaxed text-ink-soft">
        Escribe el correo con el que ingresas y te enviaremos un enlace para crear una contraseña nueva.
      </p>

      <div className="mt-7 flex flex-col gap-4">
        <TextField
          label="Correo electrónico"
          type="email"
          name="email"
          autoComplete="username"
          inputMode="email"
          maxLength={254}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={error}
        />

        {mutation.isError && <Alert tone="danger">{apiMessage}</Alert>}

        <Button type="submit" size="lg" loading={mutation.isPending}>
          {mutation.isPending ? 'Enviando…' : 'Enviar enlace'}
        </Button>
      </div>

      <div className="mt-6">
        <BackToLogin />
      </div>
    </form>
  )
}
