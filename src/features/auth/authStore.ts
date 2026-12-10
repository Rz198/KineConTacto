import { create } from 'zustand'
import type { AuthUser } from '@/types'

/** Motivo por el que terminó la sesión; el login lo muestra para explicar qué pasó. */
export type SessionNotice = 'expired' | 'idle' | 'logout'

interface AuthState {
  user: AuthUser | null
  /** "checking" mientras se restaura la sesión al abrir la app; "ready" después. */
  status: 'checking' | 'ready'
  notice: SessionNotice | null
  /** Inicio de sesión exitoso. */
  setUser: (user: AuthUser) => void
  /** Resultado de restaurar la sesión al abrir la app (null = no había sesión). */
  finishRestore: (user: AuthUser | null) => void
  /** Cierra la sesión local en una sola actualización (evita estados intermedios). */
  endSession: (notice: SessionNotice) => void
}

/**
 * Estado global ligero de sesión: solo el perfil del usuario, EN MEMORIA.
 * Deliberadamente sin persist/localStorage: no se guardan tokens ni datos
 * clínicos en el navegador. La sesión real vive en una cookie HttpOnly
 * administrada por el backend; al recargar se restaura con GET /auth/me.
 */
export const useAuthStore = create<AuthState>()((set) => ({
  user: null,
  status: 'checking',
  notice: null,
  setUser: (user) => set({ user, status: 'ready', notice: null }),
  finishRestore: (user) => set({ user, status: 'ready' }),
  endSession: (notice) => set({ user: null, notice }),
}))
