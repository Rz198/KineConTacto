import { env } from '@/lib/env'
import type { ExerciseApproval, OwnExercise, OwnExerciseList, UploadExerciseInput } from '@/types/exerciseLibrary'
import { http } from './http'

/** Mis ejercicios ("Videos de kinesiólogo"): solo los del kinesiólogo autenticado. */
export async function listOwnExercises(): Promise<OwnExerciseList> {
  if (env.useMocks) {
    const { mockListOwnExercises } = await import('./mock/exerciseLibrary')
    return mockListOwnExercises()
  }
  return http.get<OwnExerciseList>('/me/exercises')
}

/**
 * Sube un ejercicio nuevo desde un video. Con la API real el archivo viaja como multipart/form-data
 * y el servidor lo guarda cifrado (AES-256) en un almacenamiento privado.
 */
export async function uploadExercise(input: UploadExerciseInput): Promise<OwnExercise> {
  if (env.useMocks) {
    const { mockUploadExercise } = await import('./mock/exerciseLibrary')
    return mockUploadExercise(input)
  }
  const { file, ...fields } = input
  const body = new FormData()
  body.append('video', file)
  body.append('datos', new Blob([JSON.stringify(fields)], { type: 'application/json' }))
  return http.post<OwnExercise>('/me/exercises', body)
}

/** Pasa el ejercicio a borrador o lo aprueba (solo los aprobados se pueden asignar a un paciente). */
export async function setExerciseStatus(id: string, status: ExerciseApproval): Promise<OwnExercise> {
  if (env.useMocks) {
    const { mockSetExerciseStatus } = await import('./mock/exerciseLibrary')
    return mockSetExerciseStatus(id, status)
  }
  return http.patch<OwnExercise>(`/me/exercises/${encodeURIComponent(id)}/status`, { status })
}

export async function deleteExercise(id: string): Promise<void> {
  if (env.useMocks) {
    const { mockDeleteExercise } = await import('./mock/exerciseLibrary')
    return mockDeleteExercise(id)
  }
  await http.delete<void>(`/me/exercises/${encodeURIComponent(id)}`)
}
