import type { PlanSummary } from '@/types/clinical'
import type { PlanDetail } from '@/types/plan'

/**
 * SOLO DATOS SIMULADOS. Planes que el kinesiólogo guarda durante esta visita.
 * Viven en memoria (se pierden al recargar). Es la fuente de verdad del plan:
 * la ficha, la rutina del paciente y su resumen leen de aquí, igual que lo harían de la base de datos.
 * No importa nada de las fichas para evitar dependencias circulares.
 */

const savedPlans = new Map<string, PlanDetail>()

export function getSavedPlan(patientId: string): PlanDetail | undefined {
  return savedPlans.get(patientId)
}

/** Todos los planes guardados (para saber qué ejercicios propios están en uso). */
export function listSavedPlans(): [string, PlanDetail][] {
  return [...savedPlans.entries()]
}

export function setSavedPlan(patientId: string, plan: PlanDetail): void {
  savedPlans.set(patientId, plan)
}

/** Frecuencia semanal del plan: la mayor cantidad de días por semana que pide alguno de sus ejercicios. */
export function planFrequency(plan: PlanDetail): number {
  return plan.items.reduce((max, item) => Math.max(max, item.daysPerWeek), 1)
}

/** Resumen (lo que muestra la ficha) a partir del plan guardado. Lo que no edita el kinesiólogo se conserva. */
export function summarizeSavedPlan(base: PlanSummary, saved: PlanDetail): PlanSummary {
  const frequencyPerWeek = planFrequency(saved)
  return {
    ...base,
    name: saved.name,
    status: saved.status,
    version: saved.version,
    startDate: saved.startDate,
    frequencyPerWeek,
    durationWeeks: saved.durationWeeks ?? Math.ceil(saved.totalSessions / frequencyPerWeek),
    exerciseCount: saved.items.length,
  }
}
