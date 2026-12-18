import { isoToday } from '@/lib/format'
import { HIGH_PAIN_FROM, blocksRoutineToday } from '@/lib/pain'
import { cameraSideOf, type Difficulty, type PainCheckIn } from '@/types/clinical'
import type { ExerciseSessionReceipt, ExerciseSessionSubmission, Routine, RoutineExercise } from '@/types/routine'
import { ApiError } from '../http'
import { activeReminderFor, raiseHighPainAlert, runFollowUpRound } from './chatStore'
import { getMockPatientRecord } from './patientRecords'
import { planExerciseInfo } from './planExerciseInfo'
import { getCurrentPlan } from './plans'
import { buildPhase, completedDatesOf } from './planPhase'
import { assertMockSession } from './session'
import {
  getCompletedExerciseIds,
  getPainCheckInOn,
  nextSubmissionNumber,
  recordPainCheckInEntry,
  recordSubmittedSession,
  recordSubmittedVideo,
} from './sessionState'

/** SOLO DATOS SIMULADOS. La cuenta del paciente de prueba es PAC-001 (ver mockGetTreatmentSummary). */
const DEMO_PATIENT_ID = 'PAC-001'

const delay = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

/** Minutos estimados: repeticiones (≈4 s cada una), descanso de 30 s entre series y un minuto para prepararse. */
function estimateMinutes(sets: number, reps: number): number {
  return Math.max(2, Math.ceil((sets * reps * 4 + (sets - 1) * 30) / 60) + 1)
}

export async function mockGetMyRoutine(): Promise<Routine> {
  assertMockSession()
  await delay(450)
  runFollowUpRound()
  const record = getMockPatientRecord(DEMO_PATIENT_ID)
  if (!record || !record.plan) throw new ApiError('No encontramos tu rutina.', 404)

  // La rutina del paciente es el plan vigente que indicó su kinesiólogo (ver mock/plans.ts).
  const plan = getCurrentPlan(DEMO_PATIENT_ID)
  if (!plan) throw new ApiError('No encontramos tu rutina.', 404)

  const done = getCompletedExerciseIds()
  const exercises: RoutineExercise[] = plan.items.flatMap((item) => {
    const info = planExerciseInfo(item.exerciseId, DEMO_PATIENT_ID)
    // Un ejercicio que ya no está disponible para este paciente no aparece en su rutina.
    if (!info) return []
    // El id es el del ejercicio (no su posición): si el plan cambia, lo ya realizado sigue contando para el mismo ejercicio.
    const id = `ex-${item.exerciseId}`
    const exercise: RoutineExercise = {
      id,
      specId: info.specId,
      name: info.name,
      summary: info.summary,
      sets: item.sets,
      reps: item.reps,
      target: item.target,
      unit: info.unit,
      instructions: info.instructions,
      precautions: info.precautions,
      estimatedMinutes: estimateMinutes(item.sets, item.reps),
      status: done.has(id) ? 'completado' : 'pendiente',
      demoVideo: info.demoVideo,
    }
    return [exercise]
  })

  const reminder = activeReminderFor(DEMO_PATIENT_ID)
  const phase = buildPhase(record.plan, isoToday(), completedDatesOf(record.sessions))

  return {
    treatmentName: phase.treatmentName,
    phaseName: phase.name,
    therapistName: record.plan.responsible,
    affectedSide: cameraSideOf(record.referral.affectedSide),
    exercises,
    completedCount: exercises.filter((e) => e.status === 'completado').length,
    nextExerciseId: exercises.find((e) => e.status === 'pendiente')?.id ?? null,
    todayPainCheckIn: getPainCheckInOn(DEMO_PATIENT_ID, isoToday()),
    followUpReminder: reminder ? { sentAt: reminder.sentAt, daysInactive: record.indicators.daysInactive ?? 0 } : null,
  }
}

/** Imita POST /me/pain-checkins: un registro por día; el día y la hora los pone el servidor. */
export async function mockRecordPainCheckIn(pain: number): Promise<PainCheckIn> {
  assertMockSession()
  await delay(450)
  if (!Number.isInteger(pain) || pain < 0 || pain > 10) throw new ApiError('El dolor debe ser un número entero entre 0 y 10.', 422)
  const date = isoToday()
  if (getPainCheckInOn(DEMO_PATIENT_ID, date)) throw new ApiError('Ya registraste tu dolor de hoy.', 409)
  const checkIn: PainCheckIn = { id: `chk-${date}`, date, recordedAt: new Date().toISOString(), pain }
  recordPainCheckInEntry(DEMO_PATIENT_ID, checkIn)
  // Marcar el dolor es actividad (responde al recordatorio) y, si es alto, avisa al kinesiólogo.
  const patient = getMockPatientRecord(DEMO_PATIENT_ID)?.patient
  if (patient && pain >= HIGH_PAIN_FROM) raiseHighPainAlert({ id: patient.id, name: patient.fullName }, pain, { kind: 'check-in' })
  runFollowUpRound()
  return checkIn
}

export async function mockSubmitExerciseSession(input: ExerciseSessionSubmission): Promise<ExerciseSessionReceipt> {
  assertMockSession()
  await delay(900)
  if (input.pain < 0 || input.pain > 10) throw new ApiError('El dolor debe estar entre 0 y 10.', 422)
  // Como en el servidor real: sin dolor previo, o con el dolor máximo, hoy no se registran ejercicios.
  const checkIn = getPainCheckInOn(DEMO_PATIENT_ID, isoToday())
  if (!checkIn) throw new ApiError('Primero registra tu dolor de hoy.', 409)
  if (blocksRoutineToday(checkIn.pain)) throw new ApiError('Con tu dolor de hoy los ejercicios están bloqueados.', 409)

  const number = nextSubmissionNumber()
  const sessionId = `ses-env-${number}`
  const difficulty: Difficulty = input.difficulty
  recordSubmittedSession(
    {
      id: sessionId,
      patientId: DEMO_PATIENT_ID,
      date: isoToday(),
      status: input.completion === 'completa' ? 'completada' : 'parcial',
      pain: input.pain,
      difficulty,
      note: input.note?.trim() || undefined,
    },
    input.exerciseId,
  )

  const patient = getMockPatientRecord(DEMO_PATIENT_ID)?.patient
  if (patient && input.pain >= HIGH_PAIN_FROM) {
    raiseHighPainAlert({ id: patient.id, name: patient.fullName }, input.pain, { kind: 'sesion', exerciseName: input.exerciseName })
  }
  // Volver a entrenar responde al recordatorio y cierra solo el caso de seguimiento, si lo había.
  runFollowUpRound()

  let videoId: string | undefined
  if (input.sendVideo && input.video) {
    videoId = `VID-${DEMO_PATIENT_ID}-S${number}`
    recordSubmittedVideo(
      DEMO_PATIENT_ID,
      {
        id: videoId,
        exerciseName: input.exerciseName,
        date: isoToday(),
        status: 'pendiente-revision',
        durationSeconds: Math.max(1, Math.round(input.analysis?.durationSeconds ?? input.videoSeconds ?? 0)),
        patientNote: input.note?.trim() || undefined,
        pain: input.pain,
        src: URL.createObjectURL(input.video),
        poster: input.thumbnail ?? '/mock/ejecucion.jpg',
        analysisOverall: input.analysis?.overall,
        // Sin análisis (ejercicio sin seguimiento por cámara): el kinesiólogo ve el video, sin resultados inventados.
        withoutAnalysis: input.analysis ? undefined : true,
      },
      input.analysis,
    )
  }
  return { sessionId, videoId }
}
