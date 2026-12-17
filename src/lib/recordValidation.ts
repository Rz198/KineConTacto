import { RECORD_LIMITS, type ClinicalSectionInput, type FieldErrors, type GoalInput, type TreatmentSectionInput } from '@/types/recordEdit'
import type { GoalStatus } from '@/types/treatment'

/**
 * Validación de la edición de la ficha. La usan el formulario (para avisar mientras se escribe) y el servidor
 * simulado, que vuelve a validar todo: con la API real, el backend es quien manda y no se confía en el navegador.
 */

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const PHONE_CHARS = /^\+?[0-9 ()-]+$/
const AFFECTED_SIDES = ['derecho', 'izquierdo', 'bilateral']
const PLAN_STATUSES = ['activo', 'pausado', 'finalizado']
const GOAL_STATUSES: GoalStatus[] = ['pendiente', 'en-curso', 'cumplida']

export function isIsoDate(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00`))
}

/** Quita espacios sobrantes y descarta las filas vacías de una lista. */
export function cleanList(items: string[]): string[] {
  return items.map((item) => item.trim().replace(/\s+/g, ' ')).filter((item) => item.length > 0)
}

function validateList(
  items: string[],
  name: string,
  max: number,
  noun: string,
  errors: FieldErrors,
  /** Posición de cada elemento limpio en la lista original (para marcar la fila correcta). */
  rowOf: number[],
): void {
  if (items.length > max) errors[name] = `Puedes registrar como máximo ${max} ${noun}.`
  items.forEach((item, index) => {
    if (item.length > RECORD_LIMITS.listItemMax) {
      errors[`${name}.${rowOf[index] ?? index}`] = `Usa como máximo ${RECORD_LIMITS.listItemMax} caracteres.`
    }
  })
}

/** Posiciones (en la lista original) de las filas que no están vacías. */
export function filledRows(items: string[]): number[] {
  return items.flatMap((item, index) => (item.trim().length > 0 ? [index] : []))
}

export function validateClinical(input: ClinicalSectionInput): FieldErrors {
  const errors: FieldErrors = {}
  const diagnosis = input.diagnosis.trim()
  if (!diagnosis) errors.diagnosis = 'Escribe el diagnóstico.'
  else if (diagnosis.length > RECORD_LIMITS.diagnosisMax) errors.diagnosis = `Usa como máximo ${RECORD_LIMITS.diagnosisMax} caracteres.`

  const reason = input.reason.trim()
  if (!reason) errors.reason = 'Escribe el motivo de derivación.'
  else if (reason.length > RECORD_LIMITS.reasonMax) errors.reason = `Usa como máximo ${RECORD_LIMITS.reasonMax} caracteres.`

  const referredBy = input.referredBy.trim()
  if (!referredBy) errors.referredBy = 'Indica quién derivó al paciente.'
  else if (referredBy.length > RECORD_LIMITS.referredByMax) errors.referredBy = `Usa como máximo ${RECORD_LIMITS.referredByMax} caracteres.`

  if (!AFFECTED_SIDES.includes(input.affectedSide)) errors.affectedSide = 'Elige el hombro afectado.'

  if (!input.onsetDate) errors.onsetDate = 'Indica cuándo comenzaron los síntomas.'
  else if (!isIsoDate(input.onsetDate)) errors.onsetDate = 'La fecha no es válida.'

  validateList(cleanList(input.background), 'background', RECORD_LIMITS.backgroundMax, 'antecedentes', errors, filledRows(input.background))

  const email = input.email.trim()
  if (!email) errors.email = 'Escribe el correo del paciente.'
  else if (email.length > RECORD_LIMITS.emailMax || !EMAIL_PATTERN.test(email))
    errors.email = 'Revisa el correo: debe tener un formato como nombre@correo.cl.'

  const phone = input.phone.trim()
  const digits = phone.replace(/\D/g, '').length
  if (!phone) errors.phone = 'Escribe el teléfono del paciente.'
  else if (!PHONE_CHARS.test(phone) || digits < RECORD_LIMITS.phoneDigits.min || digits > RECORD_LIMITS.phoneDigits.max)
    errors.phone = 'Revisa el teléfono: por ejemplo +56 9 5550 1444.'

  return errors
}

export function validateTreatment(input: TreatmentSectionInput): FieldErrors {
  const errors: FieldErrors = {}
  const name = input.name.trim()
  if (!name) errors.name = 'Escribe el título o la fase del tratamiento.'
  else if (name.length > RECORD_LIMITS.planNameMax) errors.name = `Usa como máximo ${RECORD_LIMITS.planNameMax} caracteres.`

  if (!PLAN_STATUSES.includes(input.status)) errors.status = 'Elige el estado del tratamiento.'

  if (!input.startDate) errors.startDate = 'Indica la fecha de inicio.'
  else if (!isIsoDate(input.startDate)) errors.startDate = 'La fecha no es válida.'

  const { durationWeeks: weeks, frequencyPerWeek: freq } = RECORD_LIMITS
  if (!Number.isInteger(input.durationWeeks) || input.durationWeeks < weeks.min || input.durationWeeks > weeks.max)
    errors.durationWeeks = `Indica entre ${weeks.min} y ${weeks.max} semanas.`
  if (!Number.isInteger(input.frequencyPerWeek) || input.frequencyPerWeek < freq.min || input.frequencyPerWeek > freq.max)
    errors.frequencyPerWeek = `Indica entre ${freq.min} y ${freq.max} sesiones por semana.`

  const justification = input.justification.trim()
  if (!justification) errors.justification = 'Escribe la justificación del cambio: queda en el historial clínico.'
  else if (justification.length < RECORD_LIMITS.justificationMin)
    errors.justification = `Explica el cambio con al menos ${RECORD_LIMITS.justificationMin} caracteres.`
  else if (justification.length > RECORD_LIMITS.justificationMax)
    errors.justification = `Usa como máximo ${RECORD_LIMITS.justificationMax} caracteres.`

  return errors
}

export function validatePrecautions(items: string[]): FieldErrors {
  const errors: FieldErrors = {}
  validateList(cleanList(items), 'precautions', RECORD_LIMITS.precautionsMax, 'precauciones', errors, filledRows(items))
  return errors
}

export function validateGoals(goals: GoalInput[]): FieldErrors {
  const errors: FieldErrors = {}
  if (goals.length > RECORD_LIMITS.goalsMax) errors.goals = `Puedes registrar como máximo ${RECORD_LIMITS.goalsMax} metas.`
  goals.forEach((goal, index) => {
    const title = goal.title.trim()
    if (!title) errors[`title.${index}`] = 'Describe la meta.'
    else if (title.length > RECORD_LIMITS.goalTitleMax)
      errors[`title.${index}`] = `Usa como máximo ${RECORD_LIMITS.goalTitleMax} caracteres.`
    if (!goal.dueDate) errors[`dueDate.${index}`] = 'Indica la fecha meta.'
    else if (!isIsoDate(goal.dueDate)) errors[`dueDate.${index}`] = 'La fecha no es válida.'
    if (!GOAL_STATUSES.includes(goal.status)) errors[`status.${index}`] = 'Elige el estado de la meta.'
    if (!Number.isInteger(goal.progress) || goal.progress < 0 || goal.progress > 100)
      errors[`progress.${index}`] = 'El avance va de 0 a 100.'
  })
  return errors
}

// ── Coherencia entre avance y estado de una meta ───────────────────────────────

/** Deja el avance y el estado de una meta coherentes entre sí (100 % ⇔ cumplida; sin avance no hay "en progreso" sin empezar). */
export function normalizeGoal<T extends { status: GoalStatus; progress: number }>(goal: T): T {
  const progress = Math.min(100, Math.max(0, Math.round(goal.progress)))
  if (progress >= 100 || goal.status === 'cumplida') return { ...goal, progress: 100, status: 'cumplida' }
  if (goal.status === 'pendiente' && progress > 0) return { ...goal, progress, status: 'en-curso' }
  return { ...goal, progress }
}

/**
 * Reacciona a lo que el profesional acaba de cambiar:
 * - Si movió el avance: 100 % marca la meta como cumplida; bajar de 100 % la devuelve a "en progreso" (o "pendiente" en 0 %).
 * - Si cambió el estado: "cumplida" lleva el avance a 100 %; "pendiente" lo lleva a 0 %; "en progreso" quita el 100 %.
 */
export function reconcileGoal<T extends { status: GoalStatus; progress: number }>(goal: T, changed: 'progress' | 'status'): T {
  const progress = Math.min(100, Math.max(0, Math.round(Number.isFinite(goal.progress) ? goal.progress : 0)))
  if (changed === 'progress') {
    if (progress >= 100) return { ...goal, progress: 100, status: 'cumplida' }
    if (goal.status === 'cumplida') return { ...goal, progress, status: progress > 0 ? 'en-curso' : 'pendiente' }
    return normalizeGoal({ ...goal, progress })
  }
  if (goal.status === 'cumplida') return { ...goal, progress: 100 }
  if (goal.status === 'pendiente') return { ...goal, progress: 0 }
  return { ...goal, progress: progress >= 100 ? 99 : progress }
}

/** Cuenta de metas cumplidas para el encabezado de la card. */
export function countCompleted(goals: { status: GoalStatus }[]): number {
  return goals.filter((goal) => goal.status === 'cumplida').length
}
