/**
 * Reglas de seguimiento por inactividad. Funciones puras: las usa el servicio simulado (que imita al backend)
 * y el texto de la interfaz, así todos hablan de los mismos umbrales.
 *
 * Idea: el sistema actúa primero con el paciente y solo avisa al kinesiólogo si el paciente no responde.
 *   - 3 días sin actividad (72 h): 1.er recordatorio automático al paciente. El kinesiólogo no recibe nada.
 *   - 5 días: 2.º recordatorio.
 *   - 7 días sin respuesta, o 3 sesiones omitidas seguidas: se abre UN caso de seguimiento para el kinesiólogo.
 *   - 14 días: el mismo caso sube de «falta de adherencia» a «riesgo de abandono».
 *   - Cuando el paciente vuelve a entrenar, el caso se cierra solo.
 *
 * UMBRALES PROVISORIOS: el informe fija una alerta a las 72 h; mover ese aviso al paciente y escalar a los 7 días
 * debe validarse con la especialista antes del piloto. Cada kinesiólogo podrá ajustarlos más adelante.
 */

/** Días sin actividad en los que se envía cada recordatorio (3 días = 72 h). */
export const REMINDER_DAYS = [3, 5] as const
/** Días sin actividad (y sin respuesta a los recordatorios) para abrir un caso para el kinesiólogo. */
export const ESCALATE_AFTER_DAYS = 7
/** Días sin actividad desde los que el caso pasa a «riesgo de abandono». */
export const ABANDON_AFTER_DAYS = 14
/** Sesiones omitidas seguidas que abren un caso aunque el paciente no esté inactivo. */
export const MISSED_STREAK_FROM = 3

export type FollowUpCaseType = 'falta-adherencia' | 'riesgo-abandono'
export type FollowUpStage = 'ninguna' | 'recordatorio' | 'caso'

export interface FollowUpInput {
  /** false cuando no corresponde seguirlo (por ejemplo, dado de alta). */
  tracked: boolean
  /** Días desde su última actividad (sesión o dolor marcado); null si nunca registró nada. */
  daysInactive: number | null
  /** Sesiones omitidas seguidas, contando desde la más reciente. */
  missedStreak: number
}

export interface FollowUpDecision {
  stage: FollowUpStage
  /** Cuántos recordatorios corresponden a estas alturas (0, 1 o 2). */
  remindersDue: number
  /** Tipo del caso; null mientras no haya caso. */
  caseType: FollowUpCaseType | null
}

export function decideFollowUp({ tracked, daysInactive, missedStreak }: FollowUpInput): FollowUpDecision {
  if (!tracked) return { stage: 'ninguna', remindersDue: 0, caseType: null }
  const days = daysInactive ?? 0
  const remindersDue = daysInactive === null ? 0 : REMINDER_DAYS.filter((threshold) => days >= threshold).length
  const inactiveCase = daysInactive !== null && days >= ESCALATE_AFTER_DAYS
  const patternCase = missedStreak >= MISSED_STREAK_FROM
  if (inactiveCase || patternCase) {
    return { stage: 'caso', remindersDue, caseType: daysInactive !== null && days >= ABANDON_AFTER_DAYS ? 'riesgo-abandono' : 'falta-adherencia' }
  }
  return { stage: remindersDue > 0 ? 'recordatorio' : 'ninguna', remindersDue, caseType: null }
}

function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`
}

/** Texto del caso para el kinesiólogo. Se reescribe en cada ronda, así siempre dice cómo está hoy. */
export function describeFollowUp(data: { daysInactive: number | null; missedStreak: number; remindersSent: number }): string {
  const parts: string[] = []
  if (data.daysInactive !== null && data.daysInactive >= ESCALATE_AFTER_DAYS) {
    parts.push(`Sin actividad hace ${plural(data.daysInactive, 'día', 'días')}.`)
  }
  if (data.missedStreak >= MISSED_STREAK_FROM) parts.push(`${plural(data.missedStreak, 'sesión omitida', 'sesiones omitidas')} seguidas.`)
  parts.push(
    data.remindersSent > 0
      ? `Se enviaron ${plural(data.remindersSent, 'recordatorio automático', 'recordatorios automáticos')} al paciente y no hubo respuesta.`
      : 'No se le envió recordatorio: el patrón se detectó antes de que pasaran 3 días sin actividad.',
  )
  return parts.join(' ')
}
