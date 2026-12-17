import { paths } from '@/routes/paths'
import type { Role } from '@/types'

/** Rutas de Soporte según la aplicación en que está la persona (las pantallas son las mismas para las dos). */
export function supportPaths(role: Role) {
  return role === 'kinesiologo'
    ? { list: paths.kine.soporte, nuevo: paths.kine.soporteNuevo, ticket: paths.kine.ticket }
    : { list: paths.paciente.soporte, nuevo: paths.paciente.soporteNuevo, ticket: paths.paciente.ticket }
}
