import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { useMutation } from '@tanstack/react-query'
import { CircleCheck, Stethoscope, UserRound, type LucideIcon } from 'lucide-react'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { PasswordField } from '@/components/ui/PasswordField'
import { TextField } from '@/components/ui/TextField'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { cn } from '@/lib/cn'
import { env } from '@/lib/env'
import { paths, resolveDestination } from '@/routes/paths'
import { login } from '@/services/authService'
import { ApiError } from '@/services/http'
import type { Role } from '@/types'
import { useAuthStore, type SessionNotice } from './authStore'
import { validateLogin, type LoginErrors } from './validation'

/**
 * Bloqueo temporal en pantalla tras varios intentos fallidos. Es solo una ayuda de
 * interfaz: la protección real contra fuerza bruta debe aplicarla el backend.
 */
const MAX_ATTEMPTS = 5
const LOCK_SECONDS = 30

interface RoleOption {
  value: Role
  title: string
  description: string
  icon: LucideIcon
}

const roleOptions: RoleOption[] = [
  { value: 'paciente', title: 'Soy paciente', description: 'Ver mi rutina y registrar mi avance', icon: UserRound },
  {
    value: 'kinesiologo',
    title: 'Soy kinesiólogo/a',
    description: 'Seguir a mis pacientes y ajustar planes',
    icon: Stethoscope,
  },
]

const noticeContent: Record<SessionNotice, { tone: 'success' | 'warning'; title: string; text: string }> = {
  logout: { tone: 'success', title: 'Cerraste sesión', text: 'Tu sesión se cerró correctamente.' },
  idle: {
    tone: 'warning',
    title: 'Cerramos tu sesión por inactividad',
    text: 'Lo hicimos para proteger tu información. Inicia sesión otra vez para continuar.',
  },
  expired: {
    tone: 'warning',
    title: 'Tu sesión expiró',
    text: 'Inicia sesión nuevamente para continuar donde estabas.',
  },
}

export function LoginPage() {
  useDocumentTitle('Iniciar sesión')

  const user = useAuthStore((state) => state.user)
  const notice = useAuthStore((state) => state.notice)
  const setUser = useAuthStore((state) => state.setUser)
  const location = useLocation()
  const from = (location.state as { from?: string } | null)?.from

  const [selectedRole, setSelectedRole] = useState<Role>('paciente')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState<LoginErrors>({})
  const [lockedUntil, setLockedUntil] = useState<number | null>(null)
  const [secondsLeft, setSecondsLeft] = useState(0)
  const failedAttempts = useRef(0)

  const loginMutation = useMutation({
    mutationFn: login,
    onSuccess: (authUser) => {
      failedAttempts.current = 0
      setUser(authUser)
    },
    onError: () => {
      failedAttempts.current += 1
      if (failedAttempts.current >= MAX_ATTEMPTS) {
        failedAttempts.current = 0
        setLockedUntil(Date.now() + LOCK_SECONDS * 1000)
      }
    },
  })

  // Cuenta regresiva del bloqueo temporal tras varios intentos fallidos.
  useEffect(() => {
    if (lockedUntil === null) return
    const tick = () => {
      const left = Math.ceil((lockedUntil - Date.now()) / 1000)
      if (left <= 0) {
        setLockedUntil(null)
        setSecondsLeft(0)
      } else {
        setSecondsLeft(left)
      }
    }
    tick()
    const id = window.setInterval(tick, 1000)
    return () => window.clearInterval(id)
  }, [lockedUntil])

  // Con sesión activa se redirige según el rol AUTENTICADO (no según la tarjeta elegida).
  if (user) return <Navigate to={resolveDestination(user.role, from)} replace />

  const isLocked = lockedUntil !== null
  const apiMessage =
    loginMutation.error instanceof ApiError
      ? loginMutation.error.message
      : 'No pudimos iniciar sesión. Inténtalo de nuevo en unos minutos.'

  function selectRole(role: Role) {
    setSelectedRole(role)
    setErrors({})
    loginMutation.reset()
    // Modo demostración (datos simulados): al elegir un perfil se rellenan solos los datos de su cuenta de prueba.
    // Con la API real no existe: las cuentas ficticias ni siquiera se cargan.
    if (env.useMocks) {
      void import('@/services/mock/accounts').then(({ mockAccounts }) => {
        const demoAccount = mockAccounts.find((account) => account.role === role)
        if (!demoAccount) return
        setEmail(demoAccount.email)
        setPassword(demoAccount.password)
      })
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isLocked || loginMutation.isPending) return

    // Modo demostración (datos simulados): con los campos vacíos (por ejemplo, si se borraron) se entra con la cuenta de prueba.
    if (env.useMocks && !email.trim() && !password) {
      setErrors({})
      loginMutation.mutate({ role: selectedRole, demo: true })
      return
    }

    const found = validateLogin(email, password)
    setErrors(found)
    if (found.email || found.password) return
    loginMutation.mutate({ role: selectedRole, email: email.trim(), password })
  }

  const heading = selectedRole === 'paciente' ? 'Ingresa a tu rehabilitación' : 'Ingresa a tu portal clínico'
  const noticeInfo = notice ? noticeContent[notice] : null

  return (
    <form onSubmit={handleSubmit} noValidate>
      <h1 className="text-3xl font-bold tracking-tight text-brand-900">{heading}</h1>
      <p className="mt-2 text-sm text-ink-soft">Elige cómo vas a ingresar y escribe tus credenciales.</p>

      {noticeInfo && (
        <Alert tone={noticeInfo.tone} title={noticeInfo.title} className="mt-6">
          {noticeInfo.text}
        </Alert>
      )}

      <fieldset className="mt-7">
        <legend className="text-sm font-semibold text-brand-900">¿Cómo vas a ingresar?</legend>
        <div className="mt-3 grid grid-cols-2 gap-3">
          {roleOptions.map((option) => {
            const checked = selectedRole === option.value
            const Icon = option.icon
            return (
              <label
                key={option.value}
                className={cn(
                  'relative flex min-h-28 cursor-pointer flex-col gap-1.5 rounded-2xl border-2 p-4 transition-colors',
                  'has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand-600',
                  checked ? 'border-brand-600 bg-mint-50' : 'border-line bg-white hover:border-leaf-300',
                )}
              >
                <input
                  type="radio"
                  name="role"
                  value={option.value}
                  checked={checked}
                  onChange={() => selectRole(option.value)}
                  // Tocar de nuevo el perfil ya elegido no dispara onChange: también rellena y limpia los errores.
                  onClick={() => selectRole(option.value)}
                  className="sr-only"
                />
                <span className="flex items-center justify-between">
                  <Icon className={cn('size-6', checked ? 'text-brand-600' : 'text-ink-soft')} aria-hidden="true" />
                  {checked && <CircleCheck className="size-5 text-brand-600" aria-hidden="true" />}
                </span>
                <span className="text-sm font-bold text-brand-900">{option.title}</span>
                <span className="text-xs leading-snug text-ink-soft">{option.description}</span>
              </label>
            )
          })}
        </div>
      </fieldset>

      <div className="mt-6 flex flex-col gap-4">
        <TextField
          label="Correo electrónico"
          type="email"
          name="email"
          autoComplete="username"
          inputMode="email"
          maxLength={254}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={errors.email}
        />
        <PasswordField
          label="Contraseña"
          name="password"
          autoComplete="current-password"
          maxLength={128}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={errors.password}
        />

        <div className="-mt-1 text-right">
          <Link
            to={paths.forgotPassword}
            className="inline-flex min-h-11 items-center text-sm font-semibold text-brand-700 underline-offset-4 hover:underline"
          >
            ¿Olvidaste tu contraseña?
          </Link>
        </div>

        {isLocked ? (
          <Alert tone="warning" title="Demasiados intentos">
            Por seguridad, espera {secondsLeft} segundos antes de intentarlo otra vez.
          </Alert>
        ) : (
          loginMutation.isError && <Alert tone="danger">{apiMessage}</Alert>
        )}

        <Button type="submit" size="lg" loading={loginMutation.isPending} disabled={isLocked}>
          {loginMutation.isPending ? 'Ingresando…' : 'Iniciar sesión'}
        </Button>
      </div>

      {env.useMocks && (
        <p className="mt-5 rounded-xl bg-mint-50 px-4 py-3 text-xs leading-relaxed text-brand-900">
          <strong>Modo demostración:</strong> al elegir tu perfil se rellenan solos los datos de la cuenta de prueba;
          solo presiona <em>Iniciar sesión</em>.
        </p>
      )}

      <p className="mt-7 text-xs leading-relaxed text-ink-soft">
        KineConTacto es un complemento de seguimiento y no reemplaza la atención médica ni de urgencia.
      </p>
    </form>
  )
}
