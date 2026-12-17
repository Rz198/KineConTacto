import { EXERCISES } from '@/features/vision/exercises'
import {
  exerciseCategoryLabels,
  PLAN_LIMITS,
  targetRange,
  treatmentStageLabels,
  type CatalogExercise,
  type ExerciseCatalog,
  type ExerciseIntensity,
  type PlanDetail,
  type PlanEditorData,
  type PlanExerciseItem,
  type SavePlanInput,
  type TreatmentStage,
} from '@/types/plan'
import type { ExerciseId } from '@/types/vision'
import { ApiError } from '../http'
import { buildCatalog } from './catalog'
import { findAccount, isAssigned, recordAudit } from './chatStore'
import { getPatientConsent } from './consentState'
import { canAssignOwnExercise, ownCatalogFor } from './exerciseLibrary'
import { buildPatients } from './patients'
import { getMockPatientRecord } from './patientRecords'
import { getSavedPlan, setSavedPlan } from './planState'
import { assertMockSession } from './session'

/**
 * SOLO DATOS SIMULADOS. Simula:
 *   GET /patients/{id}/plan               → plan vigente + contexto clínico
 *   GET /patients/{id}/exercise-catalog   → catálogo con sugerencias para ese paciente
 *   PUT /patients/{id}/plan               → guarda una nueva versión del plan
 */

const delay = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

const TOTAL_SESSIONS = 10

/** El paciente de prueba (PAC-001) parte con la misma rutina de 3 ejercicios que ya veía en su aplicación. */
const BASE_PLAN: { id: ExerciseId; sets: number; reps: number; target: number }[] = [
  { id: 'pendulo-codman', sets: 2, reps: 8, target: 15 },
  { id: 'rotacion-externa', sets: 2, reps: 10, target: 40 },
  { id: 'elevacion-lateral', sets: 2, reps: 10, target: 90 },
]

/** Orden en que se completan los ejercicios de los demás pacientes simulados. */
const ROTATION: ExerciseId[] = [
  'elevacion-lateral',
  'pendulo-codman',
  'rotacion-externa',
  'retraccion-escapular',
  'elevacion-frontal',
]

function initialItems(index: number, count: number, frequency: number): PlanExerciseItem[] {
  if (index === 0) {
    return BASE_PLAN.map((item) => ({
      exerciseId: item.id,
      sets: item.sets,
      reps: item.reps,
      daysPerWeek: frequency,
      target: item.target,
    }))
  }
  const catalog = new Map(buildCatalog().map((exercise) => [exercise.id, exercise]))
  return ROTATION.slice(0, count).map((id) => {
    const defaults = catalog.get(id)?.defaults ?? { sets: 2, reps: 10, daysPerWeek: frequency, target: EXERCISES[id].defaultTarget }
    return { exerciseId: id, sets: defaults.sets, reps: defaults.reps, daysPerWeek: frequency, target: defaults.target }
  })
}

/** El plan vigente: el que guardó el kinesiólogo en esta visita o, si no, el de partida del paciente. */
export function getCurrentPlan(patientId: string): PlanDetail | null {
  const saved = getSavedPlan(patientId)
  if (saved) return saved

  const record = getMockPatientRecord(patientId)
  if (!record || !record.plan) return null
  const index = buildPatients().findIndex((patient) => patient.id === patientId)
  return {
    name: record.plan.name,
    objective: 'Recuperar movilidad, control y fuerza funcional del hombro.',
    startDate: record.plan.startDate,
    totalSessions: TOTAL_SESSIONS,
    status: record.plan.status,
    version: record.plan.version,
    items: initialItems(index, record.plan.exerciseCount, record.plan.frequencyPerWeek),
  }
}

/** Solo el kinesiólogo del paciente arma su plan; quien no corresponde recibe el mismo 404 que un paciente inexistente. */
function authorizePlanner(userId: string, patientId: string): string {
  const account = findAccount(userId)
  if (!account) throw new ApiError('Tu sesión no es válida o expiró. Inicia sesión nuevamente.', 401)
  if (account.role !== 'kinesiologo') {
    recordAudit({ id: account.id, role: account.role }, 'access_denied', { detail: `plan ${patientId}` })
    throw new ApiError('Esta acción es solo para kinesiólogos.', 403)
  }
  if (!isAssigned(account.id, patientId)) throw new ApiError('No encontramos a este paciente.', 404)
  return account.id
}

export async function mockGetPlanEditor(patientId: string): Promise<PlanEditorData> {
  authorizePlanner(assertMockSession(), patientId)
  await delay(450)
  const record = getMockPatientRecord(patientId)
  if (!record) throw new ApiError('No encontramos a este paciente.', 404)
  return {
    patientId,
    patientName: record.patient.fullName,
    affectedSide: record.referral.affectedSide,
    precautions: record.precautions,
    consent: getPatientConsent(patientId),
    lastPain: record.indicators.lastPain?.value ?? null,
    plan: getCurrentPlan(patientId),
  }
}

// ── Sugerencias ────────────────────────────────────────────────────────────────

const intensityOrder: Record<ExerciseIntensity, number> = { baja: 0, media: 1, alta: 2 }

/** Intensidad máxima que se sugiere según el dolor reciente (EVA). Sin dolor registrado no se limita. */
function maxIntensityFor(pain: number | null): ExerciseIntensity {
  if (pain === null || pain <= 3) return 'alta'
  if (pain <= 5) return 'media'
  return 'baja'
}

function stageOf(planName: string): TreatmentStage {
  return /inicial/i.test(planName) ? 'inicial' : 'fortalecimiento'
}

const MAX_RECOMMENDED = 3

/**
 * Sugerencias con reglas simples y a la vista: etapa del plan, dolor reciente y qué le falta al plan.
 * No sustituyen el criterio clínico: cada sugerencia explica su razón para que el profesional la juzgue.
 * Se calculan con el plan GUARDADO (no con los cambios sin guardar), así no se mueven mientras se edita.
 */
export function recommendFor(
  catalog: CatalogExercise[],
  plan: PlanDetail | null,
  lastPain: number | null,
): CatalogExercise[] {
  const stage = plan ? stageOf(plan.name) : 'inicial'
  const inPlan = new Set(plan?.items.map((item) => item.exerciseId) ?? [])
  const maxIntensity = maxIntensityFor(lastPain)
  const categoriesInPlan = new Set(catalog.filter((exercise) => inPlan.has(exercise.id)).map((exercise) => exercise.category))

  const candidates = catalog
    .filter((exercise) => exercise.origin === 'base' && exercise.intensity !== null)
    .filter((exercise) => !inPlan.has(exercise.id))
    .filter((exercise) => exercise.stages.includes(stage))
    .filter((exercise) => intensityOrder[exercise.intensity ?? 'baja'] <= intensityOrder[maxIntensity])
    .map((exercise) => {
      const reasons = [`Indicado para la ${treatmentStageLabels[stage]}.`]
      let score = 3
      if (lastPain !== null) {
        reasons.push(`Intensidad compatible con el dolor reciente (${lastPain}/10).`)
      }
      if (!categoriesInPlan.has(exercise.category)) {
        reasons.push(`El plan aún no incluye ejercicios de ${exerciseCategoryLabels[exercise.category].toLowerCase()}.`)
        score += 2
      }
      return { exercise, reasons, score }
    })
    .sort((a, b) => b.score - a.score || a.exercise.name.localeCompare(b.exercise.name, 'es'))
    .slice(0, MAX_RECOMMENDED)

  return candidates.map(({ exercise, reasons }, position) => ({
    ...exercise,
    recommendation: { rank: position + 1, reasons },
  }))
}

export async function mockGetExerciseCatalog(patientId: string): Promise<ExerciseCatalog> {
  const actorId = authorizePlanner(assertMockSession(), patientId)
  await delay(350)
  const record = getMockPatientRecord(patientId)
  if (!record) throw new ApiError('No encontramos a este paciente.', 404)

  const catalog = buildCatalog()
  const recommended = new Map(
    recommendFor(catalog, getCurrentPlan(patientId), record.indicators.lastPain?.value ?? null).map((exercise) => [
      exercise.id,
      exercise,
    ]),
  )
  // Catálogo dinámico: 1) base del sistema, 2) mis ejercicios aprobados de la biblioteca y
  // 3) mis ejercicios aprobados "solo para este paciente". Nunca los de otro kinesiólogo.
  return {
    exercises: [...catalog.map((exercise) => recommended.get(exercise.id) ?? exercise), ...ownCatalogFor(actorId, patientId)],
  }
}

// ── Guardado ───────────────────────────────────────────────────────────────────

function isIsoDate(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00`))
}

function inRange(value: number, min: number, max: number): boolean {
  return Number.isInteger(value) && value >= min && value <= max
}

/** El servidor valida de nuevo todo lo que valida el formulario: nunca se confía solo en el navegador. */
function validate(input: SavePlanInput, actorId: string, patientId: string): void {
  const fail = (message: string): never => {
    throw new ApiError(message, 422)
  }
  const name = input.name.trim()
  if (name.length === 0 || name.length > PLAN_LIMITS.nameMax) fail('El nombre del plan no es válido.')
  if (input.objective.length > PLAN_LIMITS.objectiveMax) fail('El objetivo es demasiado largo.')
  if (!isIsoDate(input.startDate)) fail('La fecha de inicio no es válida.')
  if (input.items.length === 0) fail('El plan debe incluir al menos un ejercicio.')
  if (input.items.length > PLAN_LIMITS.maxExercises) fail('El plan tiene demasiados ejercicios.')

  const seen = new Set<string>()
  for (const item of input.items) {
    const isBase = Object.hasOwn(EXERCISES, item.exerciseId)
    // Un ejercicio propio solo se asigna si está aprobado y es de este kinesiólogo (biblioteca o de este paciente).
    if (!isBase && !canAssignOwnExercise(actorId, patientId, item.exerciseId)) {
      fail('Hay un ejercicio que no está disponible: solo se indican ejercicios del catálogo o tus ejercicios aprobados.')
    }
    if (seen.has(item.exerciseId)) fail('Un ejercicio está repetido en el plan.')
    seen.add(item.exerciseId)
    // Sin seguimiento por cámara no hay meta de movimiento que validar.
    const range = isBase ? targetRange(EXERCISES[item.exerciseId as ExerciseId].unit) : { min: 0, max: 0 }
    if (
      !inRange(item.sets, PLAN_LIMITS.sets.min, PLAN_LIMITS.sets.max) ||
      !inRange(item.reps, PLAN_LIMITS.reps.min, PLAN_LIMITS.reps.max) ||
      !inRange(item.daysPerWeek, PLAN_LIMITS.daysPerWeek.min, PLAN_LIMITS.daysPerWeek.max) ||
      !Number.isFinite(item.target) ||
      item.target < range.min ||
      item.target > range.max
    ) {
      fail('Revisa la dosificación de los ejercicios.')
    }
  }
}

export async function mockSavePlan(patientId: string, input: SavePlanInput): Promise<PlanDetail> {
  const actorId = authorizePlanner(assertMockSession(), patientId)
  await delay(800)
  const current = getCurrentPlan(patientId)
  if (!current) throw new ApiError('No encontramos a este paciente.', 404)
  validate(input, actorId, patientId)

  const saved: PlanDetail = {
    name: input.name.trim(),
    objective: input.objective.trim(),
    startDate: input.startDate,
    totalSessions: current.totalSessions,
    // Cada guardado crea una versión nueva; el estado (activo, pausado, finalizado) no se cambia desde aquí.
    status: current.status,
    version: current.version + 1,
    // La duración que indicó el kinesiólogo en la ficha se conserva al ajustar los ejercicios.
    durationWeeks: current.durationWeeks,
    items: input.items.map((item) => ({ ...item, target: Object.hasOwn(EXERCISES, item.exerciseId) ? item.target : 0 })),
  }
  setSavedPlan(patientId, saved)
  return saved
}
