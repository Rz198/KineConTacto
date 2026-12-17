import { ApiError } from '../http'
import type { CatalogExercise, DemoVideo } from '@/types/plan'
import {
  EXERCISE_REGIONS,
  isAllowedVideo,
  UPLOAD_LIMITS,
  type ExerciseApproval,
  type OwnExercise,
  type OwnExerciseList,
  type UploadExerciseInput,
} from '@/types/exerciseLibrary'
import { findAccount, isAssigned, listPatients, recordAudit } from './chatStore'
import { getPatientConsent } from './consentState'
import { listSavedPlans } from './planState'
import { assertMockSession } from './session'
import type { MockAccount } from './accounts'

/**
 * SOLO DATOS SIMULADOS. "Videos de kinesiólogo": ejercicios que cada profesional sube a su propio catálogo.
 *   GET    /me/exercises                  → mis ejercicios (borradores y aprobados)
 *   POST   /me/exercises                  → subir un ejercicio nuevo (video + datos)
 *   PATCH  /me/exercises/{id}/status      → pasar a borrador o aprobar
 *   DELETE /me/exercises/{id}
 *
 * Reglas que aplica el servidor (el formulario las repite solo para orientar):
 *  - Aislamiento: cada ejercicio tiene `kinesiologistId` + `tenantId`. Quien no es el dueño recibe 404,
 *    igual que ante un ejercicio inexistente, aunque sea de la misma institución.
 *  - "Solo para este paciente" exige un paciente propio con consentimiento informado digital vigente.
 *  - "Mi biblioteca" exige confirmar que el video es propio o que hay autorización/licencia.
 *  - Solo un ejercicio aprobado se puede asignar a un paciente (se valida de nuevo al guardar el plan).
 *  - El video queda en almacenamiento privado cifrado (AES-256); aquí se simula con una dirección local.
 */

const delay = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

/** Vigencia simulada de las direcciones firmadas del video. */
const SIGNED_URL_MINUTES = 15

interface StoredExercise extends Omit<OwnExercise, 'signedVideo' | 'inUseCount' | 'patientName'> {
  /** Dirección local del archivo (en el servidor real sería la clave del objeto en el almacenamiento privado). */
  objectUrl: string
}

const store = new Map<string, StoredExercise>()
let counter = 0

// ── Identidad y autorización ──────────────────────────────────────────────────

export function tenantOf(account: Pick<MockAccount, 'organization'>): string {
  return (account.organization ?? 'sin-institucion')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
}

function kinesiologistOf(userId: string): MockAccount {
  const account = findAccount(userId)
  if (!account) throw new ApiError('Tu sesión no es válida o expiró. Inicia sesión nuevamente.', 401)
  if (account.role !== 'kinesiologo') {
    recordAudit({ id: account.id, role: account.role }, 'access_denied', { detail: 'biblioteca de ejercicios' })
    throw new ApiError('Esta acción es solo para kinesiólogos.', 403)
  }
  return account
}

function isOwner(account: MockAccount, record: StoredExercise): boolean {
  return record.kinesiologistId === account.id && record.tenantId === tenantOf(account)
}

/** El dueño, o 404 (no se revela si el ejercicio existe). */
function ownedOr404(account: MockAccount, id: string): StoredExercise {
  const record = store.get(id)
  if (!record || !isOwner(account, record)) {
    if (record) recordAudit({ id: account.id, role: account.role }, 'access_denied', { detail: `ejercicio ${id}` })
    throw new ApiError('No encontramos este ejercicio.', 404)
  }
  return record
}

// ── Vistas ────────────────────────────────────────────────────────────────────

function patientNameOf(patientId: string | null): string | null {
  if (!patientId) return null
  return listPatients().find((p) => p.id === patientId)?.fullName ?? null
}

function inUseCount(exerciseId: string): number {
  return listSavedPlans().filter(([, plan]) => plan.items.some((item) => item.exerciseId === exerciseId)).length
}

function signedVideoOf(record: StoredExercise): DemoVideo & { expiresAt: string } {
  return { src: record.objectUrl, expiresAt: new Date(Date.now() + SIGNED_URL_MINUTES * 60_000).toISOString() }
}

function toOwnExercise(record: StoredExercise): OwnExercise {
  const { objectUrl: _objectUrl, ...rest } = record
  return {
    ...rest,
    instructions: [...record.instructions],
    video: { ...record.video },
    patientName: patientNameOf(record.patientId),
    signedVideo: signedVideoOf(record),
    inUseCount: inUseCount(record.id),
  }
}

function toCatalogExercise(record: StoredExercise): CatalogExercise {
  return {
    id: record.id,
    origin: 'propio',
    name: record.name,
    summary: record.instructions[0] ?? '',
    category: 'personalizado',
    intensity: null,
    stages: ['inicial', 'fortalecimiento'],
    supportsAiTracking: false,
    region: record.region,
    precautions: record.precautions,
    visibility: record.visibility,
    patientId: record.patientId,
    instructions: [...record.instructions],
    unit: null,
    defaults: { sets: 2, reps: 10, daysPerWeek: 3, target: 0 },
    demoVideo: signedVideoOf(record),
  }
}

/**
 * Ejercicios propios que se ofrecen al armar el plan de un paciente: los aprobados de la biblioteca del
 * kinesiólogo y los aprobados "solo para este paciente" de ese mismo paciente. Nunca los de otro profesional.
 */
export function ownCatalogFor(kinesiologistId: string, patientId: string): CatalogExercise[] {
  const account = findAccount(kinesiologistId)
  if (!account || account.role !== 'kinesiologo') return []
  return [...store.values()]
    .filter((record) => isOwner(account, record) && record.status === 'aprobado')
    .filter((record) => record.visibility === 'biblioteca' || record.patientId === patientId)
    .sort((a, b) => a.name.localeCompare(b.name, 'es'))
    .map(toCatalogExercise)
}

/** ¿Puede este kinesiólogo indicar este ejercicio propio a este paciente? (se valida al guardar el plan) */
export function canAssignOwnExercise(kinesiologistId: string, patientId: string, exerciseId: string): boolean {
  return ownCatalogFor(kinesiologistId, patientId).some((exercise) => exercise.id === exerciseId)
}

export function isOwnExerciseId(exerciseId: string): boolean {
  return store.has(exerciseId)
}

/** Lo que necesita la rutina del paciente de un ejercicio propio que está en su plan; null si no es de él. */
export interface PlannedOwnExercise {
  name: string
  instructions: string[]
  precautions: string
  video: DemoVideo
}

export function describePlannedOwnExercise(exerciseId: string, patientId: string): PlannedOwnExercise | null {
  const record = store.get(exerciseId)
  if (!record) return null
  // "Solo para este paciente": únicamente lo ve ese paciente.
  if (record.visibility === 'privado' && record.patientId !== patientId) return null
  return {
    name: record.name,
    instructions: [...record.instructions],
    precautions: record.precautions,
    video: { src: record.objectUrl },
  }
}

// ── Validación ────────────────────────────────────────────────────────────────

function fail(message: string, status = 422): never {
  throw new ApiError(message, status)
}

function validateUpload(account: MockAccount, input: UploadExerciseInput): void {
  const { file } = input
  if (!file || file.size === 0) fail('Elige el archivo de video.')
  if (!isAllowedVideo(file)) fail('El video debe ser MP4 o WebM.')
  if (file.size > UPLOAD_LIMITS.maxBytes) fail('El video pesa más de 80 MB.')

  const name = input.name.trim()
  if (name.length < UPLOAD_LIMITS.nameMin || name.length > UPLOAD_LIMITS.nameMax) {
    fail(`El nombre debe tener entre ${UPLOAD_LIMITS.nameMin} y ${UPLOAD_LIMITS.nameMax} caracteres.`)
  }
  if (!(EXERCISE_REGIONS as readonly string[]).includes(input.region)) fail('Elige la región anatómica.')

  const steps = input.instructions.map((step) => step.trim()).filter(Boolean)
  if (steps.length === 0) fail('Describe al menos un paso de cómo se hace.')
  if (steps.length > UPLOAD_LIMITS.maxSteps) fail(`Usa como máximo ${UPLOAD_LIMITS.maxSteps} pasos.`)
  if (steps.some((step) => step.length > UPLOAD_LIMITS.stepMax)) fail(`Cada paso admite hasta ${UPLOAD_LIMITS.stepMax} caracteres.`)

  const precautions = input.precautions.trim()
  if (precautions.length === 0) fail('Indica las precauciones y cuándo suspender el ejercicio.')
  if (precautions.length > UPLOAD_LIMITS.precautionsMax) fail(`Las precauciones admiten hasta ${UPLOAD_LIMITS.precautionsMax} caracteres.`)

  if (input.visibility !== 'privado' && input.visibility !== 'biblioteca') fail('Elige la visibilidad del ejercicio.')
  if (input.status !== 'borrador' && input.status !== 'aprobado') fail('El estado del ejercicio no es válido.')
  if (input.warningAccepted !== true) fail('Confirma que leíste el aviso sobre el manejo del material audiovisual.')

  if (input.visibility === 'privado') {
    if (!input.patientId) fail('Elige el paciente para quien es este ejercicio.')
    // Un paciente que no es suyo se trata como inexistente.
    if (!isAssigned(account.id, input.patientId)) fail('No encontramos a este paciente.', 404)
    if (!getPatientConsent(input.patientId).accepted) {
      fail('Este paciente aún no tiene un consentimiento informado digital vigente. No se puede subir material suyo.', 409)
    }
  } else {
    if (input.patientId) fail('Un ejercicio de tu biblioteca no se asocia a un paciente.')
    if (input.rightsConfirmed !== true) fail('Para guardarlo en tu biblioteca, confirma que el video es tuyo o que tienes autorización para usarlo.')
  }
}

// ── Servicios ─────────────────────────────────────────────────────────────────

export async function mockListOwnExercises(): Promise<OwnExerciseList> {
  const account = kinesiologistOf(assertMockSession())
  await delay(350)
  const exercises = [...store.values()]
    .filter((record) => isOwner(account, record))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .map(toOwnExercise)
  return { exercises }
}

export async function mockUploadExercise(input: UploadExerciseInput): Promise<OwnExercise> {
  const account = kinesiologistOf(assertMockSession())
  await delay(1200)
  validateUpload(account, input)

  const now = new Date().toISOString()
  counter += 1
  const record: StoredExercise = {
    id: `EJP-${String(counter).padStart(4, '0')}`,
    kinesiologistId: account.id,
    tenantId: tenantOf(account),
    name: input.name.trim(),
    region: input.region,
    instructions: input.instructions.map((step) => step.trim()).filter(Boolean),
    precautions: input.precautions.trim(),
    visibility: input.visibility,
    patientId: input.visibility === 'privado' ? (input.patientId ?? null) : null,
    status: input.status,
    supportsAiTracking: false,
    video: {
      fileName: input.file.name,
      mimeType: input.file.type,
      sizeBytes: input.file.size,
      storage: 'bucket-privado',
      encryption: 'AES-256',
    },
    rightsConfirmed: input.visibility === 'biblioteca' ? input.rightsConfirmed : false,
    createdAt: now,
    updatedAt: now,
    approvedAt: input.status === 'aprobado' ? now : null,
    objectUrl: URL.createObjectURL(input.file),
  }
  store.set(record.id, record)
  recordAudit({ id: account.id, role: account.role }, 'exercise_uploaded', {
    detail: `${record.id} · ${record.visibility}${record.patientId ? ` · ${record.patientId}` : ''} · ${record.status}`,
  })
  return toOwnExercise(record)
}

export async function mockSetExerciseStatus(id: string, status: ExerciseApproval): Promise<OwnExercise> {
  const account = kinesiologistOf(assertMockSession())
  await delay(300)
  const record = ownedOr404(account, id)
  if (status !== 'borrador' && status !== 'aprobado') fail('El estado del ejercicio no es válido.')
  if (status === 'borrador' && inUseCount(id) > 0) {
    fail('Este ejercicio está en el plan de un paciente. Quítalo del plan antes de volverlo borrador.', 409)
  }
  if (record.status !== status) {
    record.status = status
    record.approvedAt = status === 'aprobado' ? new Date().toISOString() : null
    record.updatedAt = new Date().toISOString()
    recordAudit({ id: account.id, role: account.role }, 'exercise_status_changed', { detail: `${id} → ${status}` })
  }
  return toOwnExercise(record)
}

export async function mockDeleteExercise(id: string): Promise<void> {
  const account = kinesiologistOf(assertMockSession())
  await delay(300)
  const record = ownedOr404(account, id)
  if (inUseCount(id) > 0) fail('Este ejercicio está en el plan de un paciente. Quítalo del plan antes de eliminarlo.', 409)
  URL.revokeObjectURL(record.objectUrl)
  store.delete(id)
  recordAudit({ id: account.id, role: account.role }, 'exercise_deleted', { detail: id })
}

/** Solo para pruebas: inserta un registro de otro dueño (la aplicación nunca lo hace). */
export function insertForTests(record: Omit<StoredExercise, 'createdAt' | 'updatedAt' | 'approvedAt'> & Partial<StoredExercise>): void {
  const now = new Date().toISOString()
  store.set(record.id, { createdAt: now, updatedAt: now, approvedAt: record.status === 'aprobado' ? now : null, ...record })
}
