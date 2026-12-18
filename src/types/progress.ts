/** Datos de la pantalla «Mi progreso» del paciente. Solo su propia información. */
import type { TreatmentPhase } from './phase'

/** Qué pasó con el video de un ejercicio hecho en casa. */
export type HomeVideoState = 'sin-video' | 'enviado' | 'revisado' | 'nueva-grabacion'

/** Ejercicio indicado para hacer en casa en la fase vigente del plan. */
export interface HomeExercise {
  id: string
  /** Id del ejercicio en «Mi rutina» (abre la pantalla de grabación); null si ya no está en la rutina vigente. */
  routineExerciseId: string | null
  name: string
  sets: number
  done: boolean
  poster?: string
}

/** Video que el paciente envió de un ejercicio, tal como se ve en su historial. */
export interface HistoryVideo {
  id: string
  /** Dirección del archivo de video y de su imagen de portada. */
  src: string
  poster: string
  durationSeconds: number
  state: HomeVideoState
}

/** Un ejercicio ya hecho (o un video ya enviado) en el historial del paciente. */
export interface ExerciseHistoryEntry {
  id: string
  exerciseName: string
  /** Fecha ISO (AAAA-MM-DD). */
  date: string
  /** Series del ejercicio; null cuando solo se conoce el video enviado. */
  sets: number | null
  /** Id del ejercicio en «Mi rutina» (abre la grabación); null si ya no está en la rutina vigente. */
  routineExerciseId: string | null
  /** Video que el paciente envió; null si no envió uno. */
  video: HistoryVideo | null
}

/** Una semana ya cerrada (de lunes a domingo). Se usa para dejar registro amable si no llegó a su meta. */
export interface WeekRecord {
  /** Lunes de la semana (fecha ISO). */
  weekStart: string
  /** Rutinas por semana indicadas por el kinesiólogo (no son días fijos). */
  goal: number
  /** Rutinas completadas en esa semana. */
  completed: number
}

export interface CurrentWeek {
  /** Lunes de la semana en curso (fecha ISO). */
  weekStart: string
  goal: number
  /** Días de esta semana en que completó su rutina (fechas ISO). */
  completedDates: string[]
  /** Días futuros que el paciente marcó como «día planeado» (opcional, para organizarse). */
  plannedDates: string[]
  /** Días desde la última actividad hasta hoy; null si nunca registró una. */
  daysSinceActivity: number | null
}

export interface KinesiologistFeedback {
  text: string
  author: string
  /** Fecha ISO. */
  date: string
}

export interface ProgressOverview {
  /** Fase vigente: nombre, semanas, semana en curso y rutinas de la fase (sale del plan del kinesiólogo). */
  phase: TreatmentPhase
  therapistName: string
  homeExercises: HomeExercise[]
  /** Ejercicios hechos y videos enviados, el más reciente primero. */
  exerciseHistory: ExerciseHistoryEntry[]
  currentWeek: CurrentWeek
  /** Semanas anteriores, la más reciente primero (hasta 7). */
  history: WeekRecord[]
  /** Último comentario del kinesiólogo; null si aún no hay. */
  lastFeedback: KinesiologistFeedback | null
}

export type ConsultationKind = 'duda' | 'dolor' | 'dificultad'

export interface ConsultationInput {
  kind: ConsultationKind
  message: string
  /** Dolor ahora, Escala Numérica de Rating (0–10). Obligatorio cuando es un reporte de dolor. */
  pain?: number
  /** Ejercicio de la rutina con el que se relaciona (obligatorio en «dificultad con un ejercicio»). */
  relatedExerciseName?: string | null
}

export interface ConsultationReceipt {
  /** Identificador de la alerta creada. */
  id: string
  /** Chat con el kinesiólogo donde quedó el mensaje. */
  chatId: string
  /** Dolor crítico o síntomas de alarma: se recomienda contacto inmediato. */
  urgent: boolean
}
