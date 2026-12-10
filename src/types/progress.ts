/** Datos de la pantalla «Mi progreso» del paciente. Solo su propia información. */

/** Estado de una sesión presencial con el kinesiólogo. */
export type InPersonStatus = 'completada' | 'proxima' | 'futura'

export interface InPersonSession {
  /** Número de sesión (1 a N). */
  number: number
  title: string
  status: InPersonStatus
}

/** Qué pasó con el video de un ejercicio hecho en casa. */
export type HomeVideoState = 'sin-video' | 'enviado' | 'revisado' | 'nueva-grabacion'

/** Ejercicio indicado para hacer en casa, asociado a la sesión presencial en que se indicó. */
export interface HomeExercise {
  id: string
  /** Id del ejercicio en «Mi rutina» (abre la pantalla de grabación); null si ya no está en la rutina vigente. */
  routineExerciseId: string | null
  name: string
  sessionNumber: number
  sets: number
  done: boolean
  /** Solo tiene sentido si el ejercicio ya se hizo. */
  video: HomeVideoState
  poster?: string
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

export interface NextInPersonSession {
  number: number
  title: string
}

export interface KinesiologistFeedback {
  text: string
  author: string
  /** Fecha ISO. */
  date: string
}

export interface ProgressOverview {
  planName: string
  therapistName: string
  sessions: InPersonSession[]
  homeExercises: HomeExercise[]
  currentWeek: CurrentWeek
  /** Semanas anteriores, la más reciente primero (hasta 7). */
  history: WeekRecord[]
  nextSession: NextInPersonSession | null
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
