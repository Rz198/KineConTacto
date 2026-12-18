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

// ── Hombro afectado ────────────────────────────────────────────────────────────

export type AffectedSide = 'derecho' | 'izquierdo' | 'bilateral'

export const affectedSideLabels: Record<AffectedSide, string> = {
  derecho: 'Derecho',
  izquierdo: 'Izquierdo',
  bilateral: 'Bilateral',
}

/** El seguimiento por cámara necesita un solo lado: en una lesión bilateral parte con el derecho. */
export function cameraSideOf(side: AffectedSide): 'derecho' | 'izquierdo' {
  return side === 'izquierdo' ? 'izquierdo' : 'derecho'
}

// ── Edición de la ficha: secciones y trazabilidad ──────────────────────────────

export type RecordSection = 'clinica' | 'tratamiento' | 'seguridad' | 'objetivos'

/** Quién y cuándo modificó por última vez una sección (la fija el servidor, nunca el navegador). */
export interface AuditStamp {
  /** Fecha y hora exactas (ISO). */
  at: string
  /** Nombre del profesional responsable. */
  by: string
}

/** Versión anterior del plan: se conserva como "reemplazada" cuando el plan cambia (RF-K04). */
export interface PlanVersionEntry {
  version: number
  name: string
  status: 'reemplazado'
  startDate: string
  replacedAt: string
  replacedBy: string
  /** Motivo del cambio que el profesional dejó escrito. */
  justification: string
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
  /** Dolor EVA (0–10) informado por el paciente; null si no lo registró. */
  pain: number | null
  difficulty: Difficulty | null
  note?: string
}

/**
 * Dolor que el paciente marca ANTES de comenzar su rutina del día (Escala Numérica de Rating, 0–10).
 * Se pregunta una sola vez por día y, una vez registrado, no se modifica.
 */
export interface PainCheckIn {
  id: string
  /** Día al que corresponde (AAAA-MM-DD, hora de Chile). */
  date: string
  /** Fecha y hora exactas del registro (ISO). Las fija el servidor. */
  recordedAt: string
  /** Dolor de 0 a 10. */
  pain: number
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
  /** Grabación de respaldo de un ejercicio sin seguimiento por cámara (video propio del kinesiólogo): nunca tendrá análisis. */
  withoutAnalysis?: boolean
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
    affectedSide: AffectedSide
    /** Fecha ISO aproximada de inicio de los síntomas. */
    onsetDate: string
  }
  background: string[]
  precautions: string[]
  plan: PlanSummary | null
  goals: TreatmentGoal[]
  /** Última modificación de cada sección editable (solo las que ya se editaron). */
  audit: Partial<Record<RecordSection, AuditStamp>>
  /** Versiones anteriores del plan (más reciente primero). */
  planHistory: PlanVersionEntry[]
  indicators: ClinicalIndicators
  weeklyAdherence: WeeklyAdherence[]
  /** Más recientes primero. */
  sessions: SessionLog[]
  /** Dolor marcado antes de comenzar la rutina de cada día; más recientes primero. */
  painCheckIns: PainCheckIn[]
  videos: VideoItem[]
  comments: ClinicalComment[]
}
