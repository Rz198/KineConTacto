import { env } from '@/lib/env'
import type { AuthUser, Role } from '@/types'
import { ApiError, http } from './http'

/** Paciente y kinesiólogo ingresan con correo y contraseña. */
export interface LoginInput {
  role: Role
  email: string
  password: string
}

/** Acceso de demostración (sin credenciales). Solo existe con datos simulados. */
export interface DemoLoginInput {
  role: Role
  demo: true
}

export interface ResetPasswordInput {
  token: string
  password: string
}

/**
 * Capa de servicio desacoplada del backend.
 * - Con VITE_USE_MOCKS=true usa datos simulados.
 * - Con VITE_USE_MOCKS=false llama a la API REST (el backend responde con la
 *   cookie de sesión HttpOnly; el frontend nunca guarda tokens).
 */
export async function login(input: LoginInput | DemoLoginInput): Promise<AuthUser> {
  if (env.useMocks) {
    const { mockLogin } = await import('./mock/auth')
    return mockLogin(input)
  }
  // Con la API real nunca se entra sin credenciales.
  if ('demo' in input) throw new ApiError('Escribe tus credenciales para ingresar.', 400)
  // Un 401 aquí significa "credenciales incorrectas", no "sesión expirada".
  return http.post<AuthUser>('/auth/login', input, { skipUnauthorizedHandler: true })
}

export async function logout(): Promise<void> {
  if (env.useMocks) {
    const { mockLogout } = await import('./mock/auth')
    return mockLogout()
  }
  await http.post<void>('/auth/logout', undefined, { skipUnauthorizedHandler: true })
}

/** Restaura la sesión al abrir la app (cookie HttpOnly → GET /auth/me). Devuelve null si no hay sesión. */
export async function restoreSession(): Promise<AuthUser | null> {
  if (env.useMocks) {
    const { mockRestoreSession } = await import('./mock/auth')
    return mockRestoreSession()
  }
  try {
    return await http.get<AuthUser>('/auth/me', { skipUnauthorizedHandler: true })
  } catch (error) {
    // Sin sesión o sin conexión: se muestra el login en vez de bloquear la app.
    if (error instanceof ApiError || error instanceof Error) return null
    throw error
  }
}

/** Renueva la sesión cuando el usuario confirma que sigue activo (aviso de inactividad). */
export async function refreshSession(): Promise<void> {
  if (env.useMocks) {
    const { mockRefreshSession } = await import('./mock/auth')
    return mockRefreshSession()
  }
  await http.post<void>('/auth/refresh')
}

/** Solicita el correo de recuperación. La respuesta es siempre la misma (no revela si el correo existe). */
export async function requestPasswordReset(email: string): Promise<void> {
  if (env.useMocks) {
    const { mockRequestPasswordReset } = await import('./mock/auth')
    return mockRequestPasswordReset()
  }
  await http.post<void>('/auth/password-reset', { email }, { skipUnauthorizedHandler: true })
}

export async function resetPassword(input: ResetPasswordInput): Promise<void> {
  if (env.useMocks) {
    const { mockResetPassword } = await import('./mock/auth')
    return mockResetPassword(input)
  }
  await http.post<void>('/auth/password-reset/confirm', input, { skipUnauthorizedHandler: true })
}
