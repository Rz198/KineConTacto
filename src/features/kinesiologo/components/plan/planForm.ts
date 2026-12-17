import { PLAN_LIMITS, targetRange, type CatalogExercise, type PlanDetail, type SavePlanInput } from '@/types/plan'

/**
 * Estado del formulario del plan. Los números viven como texto mientras se escriben
 * (así se puede borrar un campo sin que aparezca un 0) y se convierten al validar.
 * Todo aquí es lógica pura: no depende de React.
 */

export interface DraftItem {
  exerciseId: string
  sets: string
  reps: string
  days: string
  target: string
}

export interface DraftPlan {
  name: string
  objective: string
  startDate: string
  items: DraftItem[]
}

export type ItemField = 'sets' | 'reps' | 'days' | 'target'

export interface PlanErrors {
  name?: string
  objective?: string
  startDate?: string
  items?: string
  byItem: Partial<Record<string, Partial<Record<ItemField, string>>>>
}

export const DEFAULT_PLAN_NAME = 'Rehabilitación de hombro · Fase inicial'
export const DEFAULT_OBJECTIVE = 'Recuperar movilidad, control y fuerza funcional del hombro.'

export function toDraft(plan: PlanDetail | null, today: string): DraftPlan {
  if (!plan) return { name: DEFAULT_PLAN_NAME, objective: DEFAULT_OBJECTIVE, startDate: today, items: [] }
  return {
    name: plan.name,
    objective: plan.objective,
    startDate: plan.startDate,
    items: plan.items.map((item) => ({
      exerciseId: item.exerciseId,
      sets: String(item.sets),
      reps: String(item.reps),
      days: String(item.daysPerWeek),
      target: String(item.target),
    })),
  }
}

export function newDraftItem(exercise: CatalogExercise): DraftItem {
  return {
    exerciseId: exercise.id,
    sets: String(exercise.defaults.sets),
    reps: String(exercise.defaults.reps),
    days: String(exercise.defaults.daysPerWeek),
    target: String(exercise.defaults.target),
  }
}

/** ¿Hay cambios sin guardar? Compara con el último estado guardado. */
export function isDirty(current: DraftPlan, saved: DraftPlan): boolean {
  if (current.name !== saved.name || current.objective !== saved.objective || current.startDate !== saved.startDate) return true
  if (current.items.length !== saved.items.length) return true
  return current.items.some((item, index) => {
    const other = saved.items[index]
    return (
      !other ||
      item.exerciseId !== other.exerciseId ||
      item.sets !== other.sets ||
      item.reps !== other.reps ||
      item.days !== other.days ||
      item.target !== other.target
    )
  })
}

/** Número entero escrito por la persona, o null si el texto no es un número entero. */
function parseInteger(text: string): number | null {
  const trimmed = text.trim()
  if (!/^\d+$/.test(trimmed)) return null
  return Number(trimmed)
}

/** Meta del movimiento: admite decimales con punto o coma (ej.: 2,5 cm). */
function parseDecimal(text: string): number | null {
  const trimmed = text.trim().replace(',', '.')
  if (!/^\d+(\.\d+)?$/.test(trimmed)) return null
  return Number(trimmed)
}

function rangeMessage(min: number, max: number): string {
  return `Debe estar entre ${min} y ${max}.`
}

/** Devuelve los errores a mostrar, o null si el plan está listo para guardarse. */
export function validateDraft(draft: DraftPlan, unitOf: (id: string) => '°' | 'cm' | null): PlanErrors | null {
  const errors: PlanErrors = { byItem: {} }
  let hasError = false

  const name = draft.name.trim()
  if (name.length === 0) {
    errors.name = 'Escribe un nombre para el plan.'
    hasError = true
  } else if (name.length > PLAN_LIMITS.nameMax) {
    errors.name = `Usa como máximo ${PLAN_LIMITS.nameMax} caracteres.`
    hasError = true
  }
  if (draft.objective.length > PLAN_LIMITS.objectiveMax) {
    errors.objective = `Usa como máximo ${PLAN_LIMITS.objectiveMax} caracteres.`
    hasError = true
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(draft.startDate) || Number.isNaN(Date.parse(`${draft.startDate}T00:00:00`))) {
    errors.startDate = 'Elige la fecha de inicio.'
    hasError = true
  }
  if (draft.items.length === 0) {
    errors.items = 'Agrega al menos un ejercicio desde el catálogo.'
    hasError = true
  }

  for (const item of draft.items) {
    const itemErrors: Partial<Record<ItemField, string>> = {}
    const sets = parseInteger(item.sets)
    if (sets === null || sets < PLAN_LIMITS.sets.min || sets > PLAN_LIMITS.sets.max) {
      itemErrors.sets = rangeMessage(PLAN_LIMITS.sets.min, PLAN_LIMITS.sets.max)
    }
    const reps = parseInteger(item.reps)
    if (reps === null || reps < PLAN_LIMITS.reps.min || reps > PLAN_LIMITS.reps.max) {
      itemErrors.reps = rangeMessage(PLAN_LIMITS.reps.min, PLAN_LIMITS.reps.max)
    }
    const days = parseInteger(item.days)
    if (days === null || days < PLAN_LIMITS.daysPerWeek.min || days > PLAN_LIMITS.daysPerWeek.max) {
      itemErrors.days = rangeMessage(PLAN_LIMITS.daysPerWeek.min, PLAN_LIMITS.daysPerWeek.max)
    }
    // Un ejercicio sin seguimiento por cámara (video propio) no tiene meta de movimiento.
    const unit = unitOf(item.exerciseId)
    if (unit !== null) {
      const range = targetRange(unit)
      const target = parseDecimal(item.target)
      if (target === null || target < range.min || target > range.max) {
        itemErrors.target = rangeMessage(range.min, range.max)
      }
    }
    if (Object.keys(itemErrors).length > 0) {
      errors.byItem[item.exerciseId] = itemErrors
      hasError = true
    }
  }

  return hasError ? errors : null
}

/** Convierte un borrador YA validado en lo que se envía al servidor. */
export function draftToInput(draft: DraftPlan): SavePlanInput {
  return {
    name: draft.name.trim(),
    objective: draft.objective.trim(),
    startDate: draft.startDate,
    items: draft.items.map((item) => ({
      exerciseId: item.exerciseId,
      sets: parseInteger(item.sets) ?? 0,
      reps: parseInteger(item.reps) ?? 0,
      daysPerWeek: parseInteger(item.days) ?? 0,
      target: parseDecimal(item.target) ?? 0,
    })),
  }
}
