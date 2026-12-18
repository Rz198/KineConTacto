import type { Difficulty, PainCheckIn } from './clinical'
import type { DemoVideo } from './plan'
import type { ExerciseId, VideoAnalysis } from './vision'

export type RoutineStatus = 'pendiente' | 'completado'

/** Ejercicio indicado en el plan del paciente, tal como lo ve en "Mi rutina". */
export interface RoutineExercise {
  id: string
  /** Qué reglas de seguimiento por cámara le corresponden; null = ejercicio sin seguimiento: la cámara solo graba un respaldo, sin análisis. */
  specId: ExerciseId | null
  name: string
  /** Una línea que explica el ejercicio. */
  summary: string
  sets: number
  reps: number
  /** Objetivo del movimiento en la unidad del ejercicio (0 si no tiene seguimiento por cámara). */
  target: number
  unit: '°' | 'cm' | null
  /** Pasos de "Cómo se hace". */
  instructions: string[]
  /** Precauciones y criterios de suspensión que indicó el kinesiólogo (ejercicios propios). */
  precautions?: string
  estimatedMinutes: number
  status: RoutineStatus
  /** Video de una persona haciendo bien el ejercicio; ausente si ese ejercicio aún no tiene uno cargado. */
  demoVideo?: DemoVideo
}

export interface Routine {
  /** Tratamiento y fase vigente, para encabezar la rutina («Rehabilitación de hombro» · «Fase inicial»). */
  treatmentName: string
  phaseName: string | null
  therapistName: string
  affectedSide: 'derecho' | 'izquierdo'
  exercises: RoutineExercise[]
  completedCount: number
  /** El siguiente ejercicio pendiente, o null si ya terminó la rutina de hoy. */
  nextExerciseId: string | null
  /** Dolor que marcó hoy antes de comenzar; null = todavía no lo registra y no puede empezar los ejercicios. */
  todayPainCheckIn: PainCheckIn | null
  /** Recordatorio automático por inactividad que aún no responde; null si no hay. Se apaga solo al retomar la actividad. */
  followUpReminder: { sentAt: string; daysInactive: number } | null
}

/** Lo que se envía al terminar un ejercicio. */
export interface ExerciseSessionSubmission {
  exerciseId: string
  specId: ExerciseId | null
  exerciseName: string
  startedAt: string
  repsCompleted: number
  setsCompleted: number
  completion: 'completa' | 'parcial'
  /** Dolor al terminar, Escala Numérica de Rating (0–10). */
  pain: number
  difficulty: Difficulty
  /** Nota opcional para el kinesiólogo. */
  note?: string
  /** El paciente decide si envía el video. Sin su decisión, el video no sale del dispositivo. */
  sendVideo: boolean
  video?: Blob
  /** Duración de la grabación en segundos (cuando no hay análisis que la informe, p. ej. ejercicios sin seguimiento por cámara). */
  videoSeconds?: number
  /** Imagen de portada (solo la usa la simulación; el servidor genera la suya). */
  thumbnail?: string
  analysis?: VideoAnalysis
}

export interface ExerciseSessionReceipt {
  sessionId: string
  videoId?: string
}
