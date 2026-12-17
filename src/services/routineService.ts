import { env } from '@/lib/env'
import type { PainCheckIn } from '@/types/clinical'
import type { ExerciseSessionReceipt, ExerciseSessionSubmission, Routine } from '@/types/routine'
import { http } from './http'

/** Rutina de hoy del paciente autenticado (solo la suya). */
export async function getMyRoutine(): Promise<Routine> {
  if (env.useMocks) {
    const { mockGetMyRoutine } = await import('./mock/routine')
    return mockGetMyRoutine()
  }
  return http.get<Routine>('/me/routine')
}

/**
 * Envía el resultado de un ejercicio. Si el paciente decidió enviar el video, viaja junto con
 * el análisis calculado en su dispositivo (el servidor lo trata como apoyo, no como verdad clínica).
 */
export async function submitExerciseSession(input: ExerciseSessionSubmission): Promise<ExerciseSessionReceipt> {
  if (env.useMocks) {
    const { mockSubmitExerciseSession } = await import('./mock/routine')
    return mockSubmitExerciseSession(input)
  }
  const { video, thumbnail: _thumbnail, ...session } = input
  const form = new FormData()
  form.append('session', new Blob([JSON.stringify(session)], { type: 'application/json' }))
  if (input.sendVideo && video) form.append('video', video, 'ejecucion.webm')
  return http.post<ExerciseSessionReceipt>('/me/exercise-sessions', form)
}

/**
 * Registra el dolor que el paciente siente ANTES de comenzar su rutina de hoy (0–10).
 * El servidor fija el día y la hora, acepta un solo registro por día (409 si ya existe) y
 * valida que sea un entero entre 0 y 10 (422). Este dato alimenta «Evolución» en la ficha del kinesiólogo.
 */
export async function recordPainCheckIn(pain: number): Promise<PainCheckIn> {
  if (env.useMocks) {
    const { mockRecordPainCheckIn } = await import('./mock/routine')
    return mockRecordPainCheckIn(pain)
  }
  // TODO: conectar con API
  return http.post<PainCheckIn>('/me/pain-checkins', { pain })
}
