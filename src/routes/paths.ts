import type { Role } from '@/types'

/** Única fuente de verdad de las rutas de la aplicación. */
export const paths = {
  root: '/',
  login: '/login',
  forgotPassword: '/recuperar-contrasena',
  resetPassword: '/restablecer-contrasena',
  accessDenied: '/acceso-denegado',
  devShowcase: '/dev/componentes',

  kine: {
    base: '/kinesiologo',
    /** Inicio del kinesiólogo: su lista de pacientes. */
    pacientes: '/kinesiologo',
    /** Ficha clínica de un paciente y su plan (se abren desde la lista de pacientes, no desde el menú). */
    ficha: (patientId: string) => `/kinesiologo/pacientes/${patientId}`,
    fichaPlan: (patientId: string) => `/kinesiologo/pacientes/${patientId}/plan`,
    /** Cola de videos por revisar y revisión de un video (reproductor + comentarios). */
    videos: '/kinesiologo/videos',
    video: (videoId: string) => `/kinesiologo/videos/${videoId}`,
    chat: '/kinesiologo/chat',
    /** Conversación con un paciente (se identifica por el id del chat). */
    chatCon: (chatId: string) => `/kinesiologo/chat/${chatId}`,
    alertas: '/kinesiologo/alertas',
    /** Detalle de una alerta, con su registro de acciones. */
    alerta: (alertId: string) => `/kinesiologo/alertas/${alertId}`,
    soporte: '/kinesiologo/soporte',
    soporteNuevo: '/kinesiologo/soporte/nuevo',
    /** Detalle de un ticket de soporte. */
    ticket: (ticketId: string) => `/kinesiologo/soporte/${ticketId}`,
  },

  paciente: {
    base: '/paciente',
    inicio: '/paciente',
    rutina: '/paciente/rutina',
    /** Pantalla inmersiva de un ejercicio (cámara + seguimiento en vivo). */
    ejercicio: (exerciseId: string) => `/paciente/rutina/${exerciseId}`,
    progreso: '/paciente/progreso',
    chat: '/paciente/chat',
    notificaciones: '/paciente/notificaciones',
    soporte: '/paciente/soporte',
    soporteNuevo: '/paciente/soporte/nuevo',
    ticket: (ticketId: string) => `/paciente/soporte/${ticketId}`,
    cuenta: '/paciente/cuenta',
  },
} as const

export const homeByRole: Record<Role, string> = {
  kinesiologo: paths.kine.base,
  paciente: paths.paciente.base,
}

/** Devuelve la ruta a la que debe ir el usuario tras iniciar sesión. */
export function resolveDestination(role: Role, from?: string): string {
  const base = homeByRole[role]
  if (from && (from === base || from.startsWith(`${base}/`))) return from
  return base
}
