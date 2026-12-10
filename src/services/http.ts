import { env } from '@/lib/env'

/**
 * Error de API con mensaje apto para mostrar al usuario.
 * Nunca expone detalles técnicos (stack, SQL, rutas internas).
 */
export class ApiError extends Error {
  readonly status: number

  constructor(message: string, status = 0) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

const FRIENDLY_MESSAGES: Record<number, string> = {
  401: 'Tu sesión no es válida o expiró. Inicia sesión nuevamente.',
  403: 'No tienes permiso para realizar esta acción.',
  404: 'No encontramos lo que buscabas.',
  410: 'Este enlace ya no es válido. Solicita uno nuevo.',
  428: 'Antes de abrir el chat debes leer y aceptar el aviso de privacidad.',
  429: 'Demasiados intentos. Espera un momento e inténtalo otra vez.',
}

function friendlyMessage(status: number): string {
  const known = FRIENDLY_MESSAGES[status]
  if (known) return known
  if (status >= 500) return 'Tuvimos un problema de nuestro lado. Inténtalo de nuevo en unos minutos.'
  return 'No pudimos completar la acción. Revisa los datos e inténtalo otra vez.'
}

// ── Sesión expirada ────────────────────────────────────────────────────────────
// Cuando cualquier petición autenticada responde 401, se avisa a un único
// manejador (registrado por SessionManager) que cierra la sesión local.
let unauthorizedHandler: (() => void) | null = null

export function setUnauthorizedHandler(handler: (() => void) | null): void {
  unauthorizedHandler = handler
}

export function notifyUnauthorized(): void {
  unauthorizedHandler?.()
}

// ── Cliente ────────────────────────────────────────────────────────────────────

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'

export interface RequestOptions {
  signal?: AbortSignal
  /** Para endpoints donde un 401 NO significa "sesión expirada" (login, restaurar sesión). */
  skipUnauthorizedHandler?: boolean
}

async function request<T>(method: Method, path: string, body?: unknown, options: RequestOptions = {}): Promise<T> {
  const isForm = typeof FormData !== 'undefined' && body instanceof FormData
  let response: Response
  try {
    response = await fetch(`${env.apiBaseUrl}${path}`, {
      method,
      // Cookies de sesión HttpOnly + Secure + SameSite=Strict (las fija el backend).
      credentials: 'include',
      // Con FormData (subida de video) el navegador fija el Content-Type con su separador.
      headers: isForm ? { Accept: 'application/json' } : { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
      signal: options.signal,
    })
  } catch {
    throw new ApiError('No pudimos conectar con el servidor. Revisa tu conexión e inténtalo de nuevo.')
  }

  if (!response.ok) {
    if (response.status === 401 && !options.skipUnauthorizedHandler) notifyUnauthorized()
    throw new ApiError(friendlyMessage(response.status), response.status)
  }
  if (response.status === 204) return undefined as T
  return (await response.json()) as T
}

/** Cliente HTTP base. Todas las llamadas reales a la API pasan por aquí. */
export const http = {
  get: <T>(path: string, options?: RequestOptions) => request<T>('GET', path, undefined, options),
  post: <T>(path: string, body?: unknown, options?: RequestOptions) => request<T>('POST', path, body, options),
  put: <T>(path: string, body?: unknown, options?: RequestOptions) => request<T>('PUT', path, body, options),
  patch: <T>(path: string, body?: unknown, options?: RequestOptions) => request<T>('PATCH', path, body, options),
  delete: <T>(path: string, options?: RequestOptions) => request<T>('DELETE', path, undefined, options),
}
