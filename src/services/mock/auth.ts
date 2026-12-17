import type { AuthUser } from '@/types'
import type { DemoLoginInput, LoginInput } from '../authService'
import { ApiError } from '../http'
import { mockAccounts, type MockAccount } from './accounts'
import { assertMockSession, clearMockSession, readMockSession, saveMockSession } from './session'

const delay = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

function toUser(account: MockAccount): AuthUser {
  return {
    id: account.id,
    name: account.name,
    email: account.email,
    role: account.role,
    organization: account.organization,
  }
}

/**
 * Simula POST /auth/login. Mensaje genérico: no revela si falló el correo o la contraseña.
 * El acceso de demostración (`demo`) entra con la cuenta de prueba del rol elegido.
 */
export async function mockLogin(input: LoginInput | DemoLoginInput): Promise<AuthUser> {
  await delay(600)

  if ('demo' in input) {
    const demoAccount = mockAccounts.find((a) => a.role === input.role)
    if (!demoAccount) throw new ApiError('No hay una cuenta de demostración para este perfil.', 404)
    saveMockSession(demoAccount.id)
    return toUser(demoAccount)
  }

  const email = input.email.trim().toLowerCase()
  const account = mockAccounts.find(
    (a) => a.role === input.role && a.email.toLowerCase() === email && a.password === input.password,
  )
  if (!account) throw new ApiError('Correo o contraseña incorrectos.', 401)
  saveMockSession(account.id)
  return toUser(account)
}

/** Simula GET /auth/me: restaura la sesión vigente tras recargar la página. */
export async function mockRestoreSession(): Promise<AuthUser | null> {
  const userId = readMockSession()
  if (!userId) return null
  const account = mockAccounts.find((a) => a.id === userId)
  return account ? toUser(account) : null
}

export async function mockLogout(): Promise<void> {
  clearMockSession()
}

/** Simula POST /auth/password-reset. Siempre responde igual, exista o no el correo. */
export async function mockRequestPasswordReset(): Promise<void> {
  await delay(700)
}

/**
 * Simula POST /auth/password-reset/confirm.
 * Para probar el enlace vencido se usa el token "expirado"; cualquier otro es válido.
 */
export async function mockResetPassword(input: { token: string; password: string }): Promise<void> {
  await delay(700)
  if (input.token === 'expirado') throw new ApiError('Este enlace ya no es válido. Solicita uno nuevo.', 410)
}

/** Simula POST /auth/refresh: renueva el vencimiento de la sesión vigente (o responde 401 si ya venció). */
export async function mockRefreshSession(): Promise<void> {
  saveMockSession(assertMockSession())
}
