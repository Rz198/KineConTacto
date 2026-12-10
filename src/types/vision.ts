/** Ejercicios que el sistema sabe seguir con visión computacional. */
export type ExerciseId =
  | 'rotacion-externa'
  | 'elevacion-lateral'
  | 'elevacion-frontal'
  | 'pendulo-codman'
  | 'retraccion-escapular'

/** Compensaciones o errores de ejecución que el análisis puede detectar. */
export type CompensationFlag =
  | 'tronco'
  | 'hombro-elevado'
  | 'codo-flexionado'
  | 'plano-incorrecto'
  | 'codo-despegado'
  | 'codo-angulo'
  | 'movimiento-rapido'

export const flagLabels: Record<CompensationFlag, { label: string; tip: string }> = {
  tronco: { label: 'Inclinación del tronco', tip: 'Mantén el tronco erguido, sin inclinarte.' },
  'hombro-elevado': { label: 'Hombro elevado', tip: 'Baja el hombro, aléjalo de la oreja.' },
  'codo-flexionado': { label: 'Codo flexionado', tip: 'Mantén el codo estirado al subir.' },
  'plano-incorrecto': { label: 'Plano de movimiento', tip: 'Sigue la dirección del movimiento indicado.' },
  'codo-despegado': { label: 'Codo separado del cuerpo', tip: 'Mantén el codo pegado al cuerpo.' },
  'codo-angulo': { label: 'Ángulo del codo', tip: 'Mantén el codo doblado en ángulo recto.' },
  'movimiento-rapido': { label: 'Movimiento rápido', tip: 'Hazlo más lento y con control.' },
}

/** Indicación del ejercicio para una serie. */
export interface Prescription {
  sets: number
  repsPerSet: number
  /** Valor objetivo en la unidad del ejercicio (grados o centímetros). Si falta, se usa el del ejercicio. */
  target?: number
}

/** Una repetición detectada. Los tiempos son segundos desde el inicio del video grabado. */
export interface RepResult {
  index: number
  /** Serie (1, 2, …) a la que pertenece. */
  set: number
  startSeconds: number
  peakSeconds: number
  endSeconds: number
  peakValue: number
  reachedTarget: boolean
  flags: CompensationFlag[]
}

/**
 * Resultado global del análisis automático. Es un apoyo para la revisión del profesional,
 * nunca un diagnóstico: la decisión clínica siempre es de quien revisa el video.
 */
export type AnalysisOverall = 'adecuada' | 'revisar' | 'insuficiente' | 'sin-datos'

export const analysisOverallLabels: Record<AnalysisOverall, string> = {
  adecuada: 'Ejecución dentro de lo esperado',
  revisar: 'Conviene revisar',
  insuficiente: 'Rango insuficiente',
  'sin-datos': 'No se pudo analizar',
}

export type AnalysisEventKind = 'compensacion' | 'rango' | 'velocidad'

/** Momento del video que merece atención. */
export interface AnalysisEvent {
  id: string
  kind: AnalysisEventKind
  seconds: number
  label: string
  detail?: string
}

export interface AnalysisSample {
  /** Segundos desde el inicio del video. */
  t: number
  value: number
}

export interface VideoAnalysis {
  exerciseId: ExerciseId
  /** Qué mide el análisis, por ejemplo "Elevación del brazo". */
  metricLabel: string
  unit: '°' | 'cm'
  targetValue: number
  durationSeconds: number
  repsPrescribed: number
  repsDetected: number
  repsReachedTarget: number
  maxValue: number
  /** Promedio del valor máximo alcanzado en cada repetición. */
  meanPeak: number
  /** Parte (0–1) del video en que se vio el cuerpo con claridad. */
  coverage: number
  overall: AnalysisOverall
  repetitions: RepResult[]
  events: AnalysisEvent[]
  series: AnalysisSample[]
  /** Origen del análisis, para trazabilidad. */
  engine: string
  analyzedAt: string
}
