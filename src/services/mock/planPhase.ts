import type { PlanStatus } from '@/types/clinical'
import type { PhaseState, TreatmentPhase } from '@/types/phase'

/**
 * Regla del servidor: la fase del paciente sale de la versión vigente del plan. Si cambia el plan (el kinesiólogo
 * extiende las semanas, adelanta a otra fase o pausa el tratamiento), la fase cambia sola en la siguiente consulta.
 * Funciones puras (reciben «hoy»): se prueban sin tocar el reloj.
 */

const MS_PER_DAY = 86_400_000

function utc(iso: string): number {
  const [year, month, day] = iso.split('-').map(Number)
  return Date.UTC(year ?? 1970, (month ?? 1) - 1, day ?? 1)
}

/** Días de `to` menos días de `from` (fechas ISO). */
export function daysBetween(from: string, to: string): number {
  return Math.round((utc(to) - utc(from)) / MS_PER_DAY)
}

function addDaysIso(iso: string, days: number): string {
  return new Date(utc(iso) + days * MS_PER_DAY).toISOString().slice(0, 10)
}

const SEPARATOR = ' · '

/**
 * El kinesiólogo escribe un solo texto en «Título o fase». Si usa « · » (como «Rehabilitación de hombro · Fase inicial»),
 * lo anterior es el tratamiento y lo posterior es la fase. Sin « · » todo es el tratamiento y no se inventa una fase.
 */
export function splitPlanName(name: string): { treatmentName: string; phaseName: string | null } {
  const text = name.trim()
  const cut = text.lastIndexOf(SEPARATOR)
  if (cut <= 0) return { treatmentName: text, phaseName: null }
  const treatmentName = text.slice(0, cut).trim()
  const phaseName = text.slice(cut + SEPARATOR.length).trim()
  if (!treatmentName || !phaseName) return { treatmentName: text, phaseName: null }
  return { treatmentName, phaseName }
}

export interface PhaseInput {
  name: string
  status: PlanStatus
  version: number
  startDate: string
  durationWeeks: number
  frequencyPerWeek: number
}

/** `completedDates`: fechas ISO (sin repetir) en que el paciente completó su rutina. */
export function buildPhase(plan: PhaseInput, today: string, completedDates: readonly string[]): TreatmentPhase {
  const { treatmentName, phaseName } = splitPlanName(plan.name)
  const weeks = Math.max(1, Math.floor(plan.durationWeeks))
  const totalDays = weeks * 7
  const endDate = addDaysIso(plan.startDate, totalDays - 1)
  const elapsedDays = daysBetween(plan.startDate, today) // 0 = primer día de la fase

  let state: PhaseState
  if (plan.status === 'finalizado') state = 'finalizada'
  else if (plan.status === 'pausado') state = 'pausada'
  else if (elapsedDays < 0) state = 'programada'
  else if (elapsedDays >= totalDays) state = 'por-revisar'
  else state = 'en-curso'

  const currentWeek = elapsedDays < 0 ? 0 : Math.min(weeks, Math.floor(elapsedDays / 7) + 1)
  const elapsedPercent = elapsedDays <= 0 ? 0 : Math.min(100, Math.round((elapsedDays / totalDays) * 100))
  const done = new Set(completedDates.filter((date) => date >= plan.startDate && date <= today))

  return {
    treatmentName,
    name: phaseName,
    state,
    startDate: plan.startDate,
    endDate,
    durationWeeks: weeks,
    currentWeek,
    daysLeft: Math.max(0, daysBetween(today, endDate) + 1),
    elapsedPercent,
    routinesPrescribed: plan.frequencyPerWeek * weeks,
    routinesDone: done.size,
    planVersion: plan.version,
  }
}

/** Días distintos en que hubo una sesión completada (una rutina por día). */
export function completedDatesOf(sessions: readonly { status: string; date: string }[]): string[] {
  return [...new Set(sessions.filter((s) => s.status === 'completada').map((s) => s.date))]
}
