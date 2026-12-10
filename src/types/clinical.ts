import type { Patient } from './patient'
import type { AnalysisOverall } from './vision'
import type { TreatmentGoal } from './treatment'

// ── Riesgo de abandono ─────────────────────────────────────────────────────────

export type RiskLevel = 'bajo' | 'medio' | 'alto'

export const riskLabels: Record<RiskLevel, string> = {
  bajo: 'Riesgo bajo',
  medio: 'Riesgo medio',
  alto: 'Riesgo alto',
}

/** El riesgo siempre viene con los factores que lo originan (el profesional debe poder verlos). */
export interface RiskAssessment {
  level: RiskLevel
  factors: string[]
}

// ── Plan terapéutico (resumen; el editor llega en el siguiente paso de la fase 3) ──

export type PlanStatus = 'activo' | 'pausado' | 'finalizado'

export const planStatusLabels: Record<PlanStatus, string> = {
  activo: 'Activo',
  pausado: 'Pausado',
  finalizado: 'Finalizado',
}

export interface PlanSummary {
  name: string
  status: PlanStatus
  version: number
  responsible: string
  startDate: string
  durationWeeks: number
  frequencyPerWeek: number
  nextReviewDate: string | null
  exerciseCount: number
}

// ── Sesiones, videos y comentarios ─────────────────────────────────────────────

export type SessionStatus = 'completada' | 'parcial' | 'omitida'

export const sessionStatusLabels: Record<SessionStatus, string> = {
  completada: 'Completada',
  parcial: 'Parcial',
  omitida: 'Omitida',
}

export type Difficulty = 'facil' | 'adecuada' | 'dificil'

export const difficultyLabels: Record<Difficulty, string> = {
  facil: 'Fácil',
  adecuada: 'Adecuada',
  dificil: 'Difícil',
}

/** Sesión de ejercicios realizada en casa, tal como la registra el paciente. */
export interface SessionLog {
  id: string
  /** Fecha ISO (yyyy-mm-dd). */
  date: string
  status: SessionStatus
  /** Dolor NRS (0–10) informado por el paciente; null si no lo registró. */
  pain: number | null
  difficulty: Difficulty | null
  note?: string
}

export type VideoStatus = 'procesando' | 'pendiente-revision' | 'revisado' | 'nueva-grabacion'

export const videoStatusLabels: Record<VideoStatus, string> = {
  procesando: 'Procesando',
  'pendiente-revision': 'Pendiente de revisión',
  revisado: 'Revisado',
  'nueva-grabacion': 'Requiere nueva grabación',
}

export interface VideoItem {
  /** Identificador único del video (sirve en la dirección de su pantalla de revisión). */
  id: string
  exerciseName: string
  /** Fecha ISO (AAAA-MM-DD) en que el paciente lo envió. */
  date: string
  status: VideoStatus
  durationSeconds: number
  /** Nota que el paciente dejó al enviarlo. */
  patientNote?: string
  /** Dolor (0–10) que el paciente indicó al terminar el ejercicio del video; null si no lo indicó. */
  pain?: number | null
  /** Dirección del archivo de video y de su imagen de portada. */
  src: string
  poster: string
  /** Resultado del análisis automático (visión computacional); falta si aún no hay análisis. */
  analysisOverall?: AnalysisOverall
}

export interface ClinicalComment {
  id: string
  date: string
  author: string
  text: string
}

// ── Indicadores y ficha completa ───────────────────────────────────────────────

export type PainTrend = 'baja' | 'estable' | 'sube'

export interface WeeklyAdherence {
  /** Lunes de la semana (fecha ISO). */
  weekStart: string
  done: number
  prescribed: number
}

export interface ClinicalIndicators {
  weeklyDone: number
  weeklyPrescribed: number
  completedSessions: number
  totalSessions: number
  lastPain: { value: number; date: string } | null
  painTrend: PainTrend | null
  /** Fecha ISO de la última sesión registrada; null si nunca registró una. */
  lastActivity: string | null
  /** Días sin actividad hasta hoy; null si nunca registró una sesión. */
  daysInactive: number | null
  pendingVideos: number
  /** null cuando no aplica (paciente dado de alta). */
  risk: RiskAssessment | null
}

export interface PatientRecord {
  patient: Patient
  contact: { email: string; phone: string }
  referral: {
    reason: string
    referredBy: string
    affectedSide: 'derecho' | 'izquierdo'
    /** Fecha ISO aproximada de inicio de los síntomas. */
    onsetDate: string
  }
  background: string[]
  precautions: string[]
  plan: PlanSummary | null
  goals: TreatmentGoal[]
  indicators: ClinicalIndicators
  weeklyAdherence: WeeklyAdherence[]
  /** Más recientes primero. */
  sessions: SessionLog[]
  videos: VideoItem[]
  comments: ClinicalComment[]
}
