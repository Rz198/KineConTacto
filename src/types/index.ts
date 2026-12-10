/**
 * Roles de las dos aplicaciones frontend.
 * El rol de administrador de plataforma es un software aparte y NO existe aquí.
 */
export type Role = 'kinesiologo' | 'paciente'

export const roleLabels: Record<Role, string> = {
  kinesiologo: 'Kinesiólogo/a',
  paciente: 'Paciente',
}

/** Datos mínimos de la sesión. Nunca incluye contraseñas ni tokens. */
export interface AuthUser {
  id: string
  name: string
  email: string
  role: Role
  organization?: string
}
