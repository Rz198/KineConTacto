import { EXERCISES, isExerciseId } from '@/features/vision/exercises'
import type { DemoVideo } from '@/types/plan'
import type { ExerciseId } from '@/types/vision'
import { sampleVideoFor } from './catalog'
import { describePlannedOwnExercise } from './exerciseLibrary'

/**
 * SOLO DATOS SIMULADOS. Lo que el paciente (y su resumen de progreso) necesita saber de cada ejercicio de su plan,
 * sea del catálogo del sistema o un video propio de su kinesiólogo.
 */
export interface PlanExerciseInfo {
  name: string
  /** Una línea que explica el ejercicio. */
  summary: string
  instructions: string[]
  /** Precauciones y criterios de suspensión (solo en ejercicios propios). */
  precautions?: string
  /** Unidad de la meta; null si el ejercicio no tiene seguimiento por cámara. */
  unit: '°' | 'cm' | null
  /** Reglas de seguimiento por cámara; null = solo demostración. */
  specId: ExerciseId | null
  demoVideo?: DemoVideo
  poster?: string
}

/** null si el ejercicio ya no existe o no está disponible para ese paciente. */
export function planExerciseInfo(exerciseId: string, patientId: string): PlanExerciseInfo | null {
  if (isExerciseId(exerciseId)) {
    const spec = EXERCISES[exerciseId]
    // TODO: conectar con API — el servidor entrega la dirección (firmada y con vencimiento) del video de demostración.
    const demo = sampleVideoFor(spec.name)
    return {
      name: spec.name,
      summary: spec.instructions[0] ?? '',
      instructions: spec.instructions,
      unit: spec.unit,
      specId: spec.id,
      demoVideo: demo ? { src: demo.src, poster: demo.poster } : undefined,
      poster: demo?.poster,
    }
  }
  const own = describePlannedOwnExercise(exerciseId, patientId)
  if (!own) return null
  return {
    name: own.name,
    summary: own.instructions[0] ?? '',
    instructions: own.instructions,
    precautions: own.precautions,
    unit: null,
    specId: null,
    demoVideo: own.video,
  }
}
