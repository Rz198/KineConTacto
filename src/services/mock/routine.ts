import { EXERCISES } from '@/features/vision/exercises'
import { isoToday } from '@/lib/format'
import type { Difficulty } from '@/types/clinical'
import type { ExerciseSessionReceipt, ExerciseSessionSubmission, Routine, RoutineExercise } from '@/types/routine'
import { ApiError } from '../http'
import { sampleVideoFor } from './catalog'
import { getMockPatientRecord } from './patientRecords'
import { getCurrentPlan } from './plans'
import { assertMockSession } from './session'
import {
  getCompletedExerciseIds,
  nextSubmissionNumber,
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
  const record = getMockPatientRecord(DEMO_PATIENT_ID)
  if (!record || !record.plan) throw new ApiError('No encontramos tu rutina.', 404)

  // La rutina del paciente es el plan vigente que indicó su kinesiólogo (ver mock/plans.ts).
  const plan = getCurrentPlan(DEMO_PATIENT_ID)
  if (!plan) throw new ApiError('No encontramos tu rutina.', 404)

  const done = getCompletedExerciseIds()
  const exercises: RoutineExercise[] = plan.items.map((item) => {
    const spec = EXERCISES[item.exerciseId]
    // El id es el del ejercicio (no su posición): si el plan cambia, lo ya realizado sigue contando para el mismo ejercicio.
    const id = `ex-${item.exerciseId}`
    // TODO: conectar con API — el servidor entrega la dirección (firmada y con vencimiento) del video de demostración.
    const demo = sampleVideoFor(spec.name)
    return {
      id,
      specId: item.exerciseId,
      name: spec.name,
      summary: spec.instructions[0] ?? '',
      sets: item.sets,
      reps: item.reps,
      target: item.target,
      unit: spec.unit,
      estimatedMinutes: estimateMinutes(item.sets, item.reps),
      status: done.has(id) ? 'completado' : 'pendiente',
      demoVideo: demo ? { src: demo.src, poster: demo.poster } : undefined,
    }
  })

  return {
    planName: record.plan.name,
    therapistName: record.plan.responsible,
    affectedSide: record.referral.affectedSide,
    exercises,
    completedCount: exercises.filter((e) => e.status === 'completado').length,
    nextExerciseId: exercises.find((e) => e.status === 'pendiente')?.id ?? null,
  }
}

export async function mockSubmitExerciseSession(input: ExerciseSessionSubmission): Promise<ExerciseSessionReceipt> {
  assertMockSession()
  await delay(900)
  if (input.pain < 0 || input.pain > 10) throw new ApiError('El dolor debe estar entre 0 y 10.', 422)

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
        durationSeconds: Math.max(1, Math.round(input.analysis?.durationSeconds ?? 0)),
        patientNote: input.note?.trim() || undefined,
        pain: input.pain,
        src: URL.createObjectURL(input.video),
        poster: input.thumbnail ?? '/mock/ejecucion.jpg',
        analysisOverall: input.analysis?.overall,
      },
      input.analysis,
    )
  }
  return { sessionId, videoId }
}
