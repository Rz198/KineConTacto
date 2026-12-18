import { EXERCISES } from '@/features/vision/exercises'
import type { VideoStatus } from '@/types/clinical'
import type { AnalysisEvent, AnalysisSample, RepResult, VideoAnalysis } from '@/types/vision'
import { getSubmittedAnalysis } from './sessionState'

/**
 * SOLO DATOS SIMULADOS. Análisis automático de ejemplo para los videos de muestra.
 * Reparte 3 repeticiones a lo largo de la duración del video (por defecto 12 s, 4 s cada una) para que el
 * gráfico y los eventos caigan dentro del video. Es un análisis de ejemplo: no mira el contenido del video.
 * Los videos que el paciente envía de verdad llegan con el análisis que calculó la visión computacional
 * en su dispositivo.
 */

const DEFAULT_CLIP_SECONDS = 12
const REPS_IN_CLIP = 3

const ease = (x: number) => 0.5 - 0.5 * Math.cos(Math.PI * x)

/** Forma de una repetición del clip: reposo, subida, pausa arriba, bajada. */
function shape(seconds: number, repPeriod: number): number {
  const u = (seconds % repPeriod) / repPeriod
  if (u < 0.12) return 0
  if (u < 0.45) return ease((u - 0.12) / 0.33)
  if (u < 0.58) return 1
  if (u < 0.9) return 1 - ease((u - 0.58) / 0.32)
  return 0
}

const round1 = (n: number) => Math.round(n * 10) / 10

/** Número estable a partir del id del video: cada video de muestra tiene siempre el mismo análisis. */
function seedOf(id: string): number {
  let hash = 0
  for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) % 9973
  return hash
}

export function mockAnalysisFor(video: {
  id: string
  exerciseName: string
  status: VideoStatus
  durationSeconds?: number
  withoutAnalysis?: boolean
}): VideoAnalysis | null {
  if (video.withoutAnalysis) return null // grabación de respaldo: no hay visión computacional, no se simula
  const clipSeconds = video.durationSeconds && video.durationSeconds > 0 ? video.durationSeconds : DEFAULT_CLIP_SECONDS
  const repPeriod = clipSeconds / REPS_IN_CLIP
  const scale = repPeriod / 4 // los tiempos de abajo están pensados para repeticiones de 4 s
  const seed = seedOf(video.id)
  const submitted = getSubmittedAnalysis(video.id)
  if (submitted) return submitted
  if (video.status === 'procesando') return null

  const spec = Object.values(EXERCISES).find((s) => s.name === video.exerciseName) ?? EXERCISES['elevacion-lateral']
  const target = spec.defaultTarget
  const variant = (['ok', 'compensacion', 'ok', 'corta', 'ok', 'compensacion', 'sin-datos'] as const)[seed % 7]

  if (variant === 'sin-datos') {
    // El cuerpo casi no se veía en el encuadre.
    return {
      exerciseId: spec.id,
      metricLabel: spec.metricLabel,
      unit: spec.unit,
      targetValue: target,
      durationSeconds: round1(clipSeconds),
      repsPrescribed: 3,
      repsDetected: 0,
      repsReachedTarget: 0,
      maxValue: 0,
      meanPeak: 0,
      coverage: 0.34,
      overall: 'sin-datos',
      repetitions: [],
      events: [],
      series: [],
      engine: 'mediapipe-pose-landmarker',
      analyzedAt: new Date().toISOString(),
    }
  }

  const peaks = variant === 'corta' ? [1.05, 0.8, 0.7].map((k) => target * k) : [1.15, 1.2, 1.12].map((k) => target * k)
  const repetitions: RepResult[] = peaks.map((peak, k) => ({
    index: k + 1,
    set: 1,
    startSeconds: round1(0.5 * scale + repPeriod * k),
    peakSeconds: round1(1.9 * scale + repPeriod * k),
    endSeconds: round1(3.6 * scale + repPeriod * k),
    peakValue: round1(peak),
    reachedTarget: peak >= target,
    flags: variant === 'compensacion' && k === 1 ? ['tronco'] : variant === 'compensacion' && k === 2 ? ['hombro-elevado'] : [],
  }))

  const events: AnalysisEvent[] = []
  if (variant === 'compensacion') {
    events.push(
      { id: 'ev-1', kind: 'compensacion', seconds: round1(5.5 * scale), label: 'Inclinación del tronco (repetición 2)', detail: 'Mantén el tronco erguido, sin inclinarte.' },
      { id: 'ev-2', kind: 'compensacion', seconds: round1(9.6 * scale), label: 'Hombro elevado (repetición 3)', detail: 'Baja el hombro, aléjalo de la oreja.' },
    )
  }
  if (variant === 'corta') {
    for (const rep of repetitions.filter((r) => !r.reachedTarget)) {
      events.push({
        id: `ev-${events.length + 1}`,
        kind: 'rango',
        seconds: rep.peakSeconds,
        label: `Repetición ${rep.index}: llegó a ${rep.peakValue}${spec.unit} de ${target}${spec.unit}`,
      })
    }
  }

  const series: AnalysisSample[] = []
  for (let t = 0; t <= clipSeconds; t += 0.25) {
    const k = Math.min(REPS_IN_CLIP - 1, Math.floor(t / repPeriod))
    series.push({ t, value: round1(2 + shape(t, repPeriod) * ((peaks[k] ?? target) - 2)) })
  }

  const reached = repetitions.filter((r) => r.reachedTarget).length
  return {
    exerciseId: spec.id,
    metricLabel: spec.metricLabel,
    unit: spec.unit,
    targetValue: target,
    durationSeconds: round1(clipSeconds),
    repsPrescribed: 3,
    repsDetected: 3,
    repsReachedTarget: reached,
    maxValue: round1(Math.max(...peaks)),
    meanPeak: round1(peaks.reduce((a, b) => a + b, 0) / peaks.length),
    coverage: 0.97,
    overall: variant === 'ok' ? 'adecuada' : variant === 'compensacion' ? 'revisar' : 'insuficiente',
    repetitions,
    events,
    series,
    engine: 'mediapipe-pose-landmarker',
    analyzedAt: new Date().toISOString(),
  }
}
