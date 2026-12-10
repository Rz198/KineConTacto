import { ApiError, notifyUnauthorized } from '../http'

/**
 * SOLO DATOS SIMULADOS. Imita la cookie de sesión del backend:
 * guarda únicamente el id del usuario y su vencimiento en sessionStorage
 * (se borra al cerrar la pestaña). NUNCA se guardan contraseñas, tokens ni
 * datos clínicos. Con la API real este archivo no se usa: la sesión es una
 * cookie HttpOnly que el navegador envía sola.
 */
const KEY = 'kc.mock.session'
const MAX_AGE_MS = 8 * 60 * 60 * 1000 // 8 horas

interface StoredSession {
  userId: string
  expiresAt: number
}

function isStoredSession(value: unknown): value is StoredSession {
  if (typeof value !== 'object' || value === null) return false
  const candidate = value as Record<string, unknown>
  return typeof candidate.userId === 'string' && typeof candidate.expiresAt === 'number'
}

export function saveMockSession(userId: string): void {
  try {
    const session: StoredSession = { userId, expiresAt: Date.now() + MAX_AGE_MS }
    sessionStorage.setItem(KEY, JSON.stringify(session))
  } catch {
    // Almacenamiento no disponible: la sesión simplemente no se restaurará al recargar.
  }
}

export function clearMockSession(): void {
  try {
    sessionStorage.removeItem(KEY)
  } catch {
    // Sin acción.
  }
}

/** Devuelve el id del usuario con sesión vigente, o null. */
export function readMockSession(): string | null {
  try {
    const raw = sessionStorage.getItem(KEY)
    if (!raw) return null
    const parsed: unknown = JSON.parse(raw)
    if (!isStoredSession(parsed) || parsed.expiresAt <= Date.now()) {
      sessionStorage.removeItem(KEY)
      return null
    }
    return parsed.userId
  } catch {
    return null
  }
}

/** Equivalente a que el backend responda 401: cada servicio simulado lo llama primero. */
export function assertMockSession(): string {
  const userId = readMockSession()
  if (!userId) {
    notifyUnauthorized()
    throw new ApiError('Tu sesión no es válida o expiró. Inicia sesión nuevamente.', 401)
  }
  return userId
}
