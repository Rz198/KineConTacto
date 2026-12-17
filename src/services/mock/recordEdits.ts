import { cleanList, normalizeGoal, validateClinical, validateGoals, validatePrecautions, validateTreatment } from '@/lib/recordValidation'
import type { PatientRecord, RecordSection } from '@/types/clinical'
import type {
  ClinicalSectionInput,
  FieldErrors,
  GoalsSectionInput,
  PrecautionsSectionInput,
  TreatmentSectionInput,
} from '@/types/recordEdit'
import type { TreatmentGoal } from '@/types/treatment'
import { ApiError } from '../http'
import { findAccount, isAssigned, recordAudit } from './chatStore'
import { getMockPatientRecord } from './patientRecords'
import { getCurrentPlan } from './plans'
import { setSavedPlan } from './planState'
import { updateRecordEdits } from './recordState'
import { assertMockSession } from './session'

/**
 * SOLO DATOS SIMULADOS. Simula la edición de la ficha clínica por el kinesiólogo:
 *   PUT /patients/{id}/clinical      → Ficha clínica (diagnóstico, derivación, antecedentes, contacto)
 *   PUT /patients/{id}/treatment     → Tratamiento vigente (crea una versión nueva del plan; exige justificación)
 *   PUT /patients/{id}/precautions   → Seguridad (precauciones y restricciones)
 *   PUT /patients/{id}/goals         → Objetivos terapéuticos (altas, cambios y bajas de metas)
 *
 * Reglas que el servidor real debe cumplir igual que este simulacro:
 *   - Solo el rol kinesiólogo edita; el paciente recibe 403.
 *   - Un paciente que no es del kinesiólogo (o de otra institución) responde 404, como en la ficha: no se revela si existe.
 *   - Todo se valida de nuevo y la fecha y el responsable de cada cambio los fija el servidor (nunca el navegador).
 *   - Cada guardado queda en la auditoría clínica.
 */

const delay = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

/** Comprueba sesión, rol y que el paciente sea del kinesiólogo. Un paciente ajeno responde igual que uno inexistente. */
function authorizeEditor(patientId: string) {
  const user = findAccount(assertMockSession())
  if (!user) throw new ApiError('Tu sesión no es válida o expiró. Inicia sesión nuevamente.', 401)
  if (user.role !== 'kinesiologo') {
    recordAudit({ id: user.id, role: user.role }, 'access_denied', { detail: `record_edit ${patientId}: rol sin permiso` })
    throw new ApiError('No tienes permiso para realizar esta acción.', 403)
  }
  if (!isAssigned(user.id, patientId) || !getMockPatientRecord(patientId)) {
    recordAudit({ id: user.id, role: user.role }, 'access_denied', { detail: `record_edit ${patientId}: paciente ajeno` })
    throw new ApiError('No encontramos a este paciente.', 404)
  }
  return user
}

function failIfInvalid(errors: FieldErrors): void {
  const first = Object.values(errors)[0]
  if (first) throw new ApiError(first, 422)
}

function stamp(patientId: string, section: RecordSection, user: { id: string; name: string }): void {
  updateRecordEdits(patientId, (current) => ({ ...current, audit: { ...current.audit, [section]: { at: new Date().toISOString(), by: user.name } } }))
  recordAudit({ id: user.id, role: 'kinesiologo' }, 'record_updated', { detail: `${patientId}: ${section}` })
}

function freshRecord(patientId: string): PatientRecord {
  const record = getMockPatientRecord(patientId)
  if (!record) throw new ApiError('No encontramos a este paciente.', 404)
  return record
}

export async function mockUpdateClinical(patientId: string, input: ClinicalSectionInput): Promise<PatientRecord> {
  const user = authorizeEditor(patientId)
  await delay(600)
  failIfInvalid(validateClinical(input))
  updateRecordEdits(patientId, (current) => ({
    ...current,
    clinical: {
      diagnosis: input.diagnosis.trim(),
      reason: input.reason.trim(),
      referredBy: input.referredBy.trim(),
      affectedSide: input.affectedSide,
      onsetDate: input.onsetDate,
      background: cleanList(input.background),
      email: input.email.trim().toLowerCase(),
      phone: input.phone.trim().replace(/\s+/g, ' '),
    },
  }))
  stamp(patientId, 'clinica', user)
  return freshRecord(patientId)
}

export async function mockUpdateTreatment(patientId: string, input: TreatmentSectionInput): Promise<PatientRecord> {
  const user = authorizeEditor(patientId)
  await delay(700)
  failIfInvalid(validateTreatment(input))

  const current = getCurrentPlan(patientId)
  const summary = freshRecord(patientId).plan
  if (!current || !summary) throw new ApiError('Este paciente aún no tiene un plan terapéutico. Créalo desde "Plan terapéutico".', 409)

  const next = {
    name: input.name.trim(),
    status: input.status,
    startDate: input.startDate,
    durationWeeks: input.durationWeeks,
    frequencyPerWeek: input.frequencyPerWeek,
  }
  const unchanged =
    next.name === summary.name &&
    next.status === summary.status &&
    next.startDate === summary.startDate &&
    next.durationWeeks === summary.durationWeeks &&
    next.frequencyPerWeek === summary.frequencyPerWeek
  if (unchanged) throw new ApiError('No hiciste cambios en el tratamiento.', 422)

  const at = new Date().toISOString()
  // La versión vigente pasa a "reemplazada" y se conserva con su justificación; el plan sube una versión (RF-K04).
  updateRecordEdits(patientId, (edits) => ({
    ...edits,
    history: [
      {
        version: current.version,
        name: summary.name,
        status: 'reemplazado',
        startDate: summary.startDate,
        replacedAt: at,
        replacedBy: user.name,
        justification: input.justification.trim(),
      },
      ...edits.history,
    ],
  }))
  setSavedPlan(patientId, {
    ...current,
    name: next.name,
    status: next.status,
    startDate: next.startDate,
    durationWeeks: next.durationWeeks,
    version: current.version + 1,
    // La frecuencia semanal del plan es la mayor cantidad de días de sus ejercicios: se alinean todos a la indicada.
    items: current.items.map((item) => ({ ...item, daysPerWeek: next.frequencyPerWeek })),
  })
  stamp(patientId, 'tratamiento', user)
  return freshRecord(patientId)
}

export async function mockUpdatePrecautions(patientId: string, input: PrecautionsSectionInput): Promise<PatientRecord> {
  const user = authorizeEditor(patientId)
  await delay(500)
  failIfInvalid(validatePrecautions(input.precautions))
  updateRecordEdits(patientId, (current) => ({ ...current, precautions: cleanList(input.precautions) }))
  stamp(patientId, 'seguridad', user)
  return freshRecord(patientId)
}

export async function mockUpdateGoals(patientId: string, input: GoalsSectionInput): Promise<PatientRecord> {
  const user = authorizeEditor(patientId)
  await delay(600)
  failIfInvalid(validateGoals(input.goals))

  const existing = freshRecord(patientId).goals
  const known = new Set(existing.map((goal) => goal.id))
  const seen = new Set<string>()
  for (const goal of input.goals) {
    if (goal.id === undefined) continue
    // Una meta con identificador que no es de este paciente (o repetida) se rechaza: no se confía en lo que envía el navegador.
    if (!known.has(goal.id) || seen.has(goal.id)) throw new ApiError('Hay una meta que no pertenece a este paciente.', 422)
    seen.add(goal.id)
  }

  let counter = existing.reduce((max, goal) => Math.max(max, Number(goal.id.replace('goal-', '')) || 0), 0)
  const goals: TreatmentGoal[] = input.goals.map((goal) =>
    normalizeGoal({
      id: goal.id ?? `goal-${++counter}`,
      title: goal.title.trim(),
      dueDate: goal.dueDate,
      progress: goal.progress,
      status: goal.status,
    }),
  )
  updateRecordEdits(patientId, (current) => ({ ...current, goals }))
  stamp(patientId, 'objetivos', user)
  return freshRecord(patientId)
}
