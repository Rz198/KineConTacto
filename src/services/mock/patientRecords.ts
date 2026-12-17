import { addDays, daysFromToday, isoToday, normalizeText, startOfWeek } from '@/lib/format'
import type {
  ClinicalComment,
  ClinicalIndicators,
  Difficulty,
  PainCheckIn,
  PainTrend,
  PatientRecord,
  PlanStatus,
  PlanSummary,
  RiskAssessment,
  SessionLog,
  VideoItem,
  VideoStatus,
  WeeklyAdherence,
} from '@/types/clinical'
import type { Patient, PatientStatus } from '@/types/patient'
import type { TreatmentGoal } from '@/types/treatment'
import { ApiError } from '../http'
import { buildPatients, seedDiagnosisOf } from './patients'
import { getRecordEdits } from './recordState'
import { assertMockSession } from './session'
import { sampleVideoFor } from './catalog'
import { getSavedPlan, summarizeSavedPlan } from './planState'
import { getSubmittedPainCheckIns, getSubmittedSessionLogs, getSubmittedVideos } from './sessionState'
import { getVideoStatusOverride } from './videoState'
import { mockAnalysisFor } from './videoAnalysis'

/**
 * SOLO DATOS SIMULADOS. Fichas clínicas ficticias, una por paciente de la lista.
 * Todo se calcula a partir de las sesiones registradas (la "fuente de verdad"), igual
 * que lo haría el backend: adherencia, inactividad, dolor y riesgo no se escriben a mano.
 */

const delay = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

export const THERAPIST = 'Dra. Camila Rojas'
const TOTAL_SESSIONS = 10

interface Profile {
  /** Sesiones registradas, de cualquier estado. */
  sessions: number
  /** Posiciones (0 = la más antigua) de sesiones parciales u omitidas. */
  partial?: number[]
  skipped?: number[]
  painFrom: number
  painTo: number
  /** Días habituales entre sesiones. */
  pace: number
  /** Separaciones explícitas en días, de la sesión más reciente hacia atrás. */
  gaps?: number[]
  daysInactive: number
  /** Estados de videos, del más reciente al más antiguo. */
  videos: VideoStatus[]
  comments: number
  side: 'derecho' | 'izquierdo'
  frequency: number
}

// Mismo orden que la lista de pacientes (PAC-001 … PAC-014).
const profiles: Profile[] = [
  { sessions: 4, painFrom: 6, painTo: 4, pace: 2, gaps: [1, 1, 6], daysInactive: 4, videos: ['revisado'], comments: 1, side: 'derecho', frequency: 4 },
  { sessions: 6, partial: [2], painFrom: 5, painTo: 2, pace: 2, daysInactive: 1, videos: ['pendiente-revision', 'revisado'], comments: 1, side: 'izquierdo', frequency: 4 },
  { sessions: 5, skipped: [1], painFrom: 6, painTo: 8, pace: 3, daysInactive: 2, videos: ['pendiente-revision', 'pendiente-revision', 'revisado'], comments: 2, side: 'derecho', frequency: 4 },
  { sessions: 7, partial: [4], painFrom: 6, painTo: 3, pace: 2, daysInactive: 1, videos: ['pendiente-revision', 'nueva-grabacion'], comments: 2, side: 'derecho', frequency: 4 },
  { sessions: 3, skipped: [1], painFrom: 5, painTo: 5, pace: 4, daysInactive: 5, videos: [], comments: 1, side: 'izquierdo', frequency: 4 },
  { sessions: 8, painFrom: 5, painTo: 2, pace: 2, daysInactive: 0, videos: ['procesando', 'revisado'], comments: 1, side: 'izquierdo', frequency: 4 },
  { sessions: 5, partial: [3], painFrom: 4, painTo: 3, pace: 3, daysInactive: 8, videos: ['revisado'], comments: 1, side: 'derecho', frequency: 3 },
  { sessions: 2, painFrom: 3, painTo: 2, pace: 2, daysInactive: 1, videos: [], comments: 0, side: 'izquierdo', frequency: 4 },
  { sessions: 4, skipped: [2, 3], painFrom: 5, painTo: 5, pace: 4, daysInactive: 42, videos: ['revisado'], comments: 2, side: 'derecho', frequency: 4 },
  { sessions: 5, skipped: [4], painFrom: 6, painTo: 6, pace: 3, daysInactive: 35, videos: [], comments: 1, side: 'izquierdo', frequency: 3 },
  { sessions: 3, painFrom: 4, painTo: 4, pace: 4, daysInactive: 60, videos: [], comments: 1, side: 'derecho', frequency: 4 },
  { sessions: 10, painFrom: 6, painTo: 1, pace: 2, daysInactive: 21, videos: ['revisado', 'revisado'], comments: 1, side: 'derecho', frequency: 4 },
  { sessions: 10, painFrom: 5, painTo: 0, pace: 2, daysInactive: 30, videos: ['revisado'], comments: 1, side: 'izquierdo', frequency: 4 },
  { sessions: 10, painFrom: 6, painTo: 1, pace: 2, daysInactive: 14, videos: ['revisado', 'revisado'], comments: 1, side: 'derecho', frequency: 4 },
]

interface DiagnosisInfo {
  reason: string
  background: string[]
  precautions: string[]
}

const diagnosisInfo: Record<string, DiagnosisInfo> = {
  'Síndrome de pinzamiento subacromial': {
    reason: 'Dolor al elevar el brazo, sobre todo por encima de la altura del hombro.',
    background: ['Movimientos repetidos con el brazo sobre la cabeza en su rutina', 'Sin cirugías previas en el hombro'],
    precautions: ['Evitar elevar el brazo sobre 90° con carga', 'Suspender el ejercicio si el dolor supera 6/10'],
  },
  'Tendinopatía del manguito rotador': {
    reason: 'Dolor progresivo en el hombro con pérdida de fuerza en la rotación externa.',
    background: ['Varias semanas de evolución', 'Sin episodios previos de luxación'],
    precautions: ['Evitar cargas altas en rotación externa al inicio', 'Suspender ante dolor nocturno intenso'],
  },
  'Capsulitis adhesiva': {
    reason: 'Limitación progresiva del rango de movimiento del hombro, con dolor.',
    background: ['Rigidez progresiva de varios meses', 'Sin traumatismo asociado'],
    precautions: ['No forzar el rango más allá del dolor', 'Aplicar calor antes de los ejercicios si fue indicado'],
  },
  'Lesión del manguito rotador (postquirúrgico)': {
    reason: 'Rehabilitación posterior a la reparación del manguito rotador.',
    background: ['Cirugía de reparación hace 3 meses', 'Autorizado por el cirujano para ejercicio activo'],
    precautions: ['No levantar peso con el brazo operado', 'Respetar el rango de movimiento indicado por el cirujano'],
  },
  'Bursitis subacromial': {
    reason: 'Dolor localizado en la parte superior del hombro que empeora al elevar el brazo.',
    background: ['Inicio tras aumento de actividad física', 'Sin cirugías previas en el hombro'],
    precautions: ['Evitar movimientos repetidos sobre la cabeza', 'Suspender el ejercicio si el dolor supera 6/10'],
  },
  'Inestabilidad glenohumeral': {
    reason: 'Sensación de inestabilidad del hombro con episodios de molestia al mover el brazo.',
    background: ['Episodios de inestabilidad durante actividad deportiva', 'Sin cirugías previas en el hombro'],
    precautions: ['Evitar posiciones extremas de rotación externa con elevación', 'Suspender si siente que el hombro se "sale"'],
  },
}

const fallbackInfo: DiagnosisInfo = {
  reason: 'Dolor y limitación funcional del hombro.',
  background: ['Sin antecedentes relevantes registrados'],
  precautions: ['Suspender el ejercicio si el dolor supera 6/10'],
}

const REFERRERS = ['Traumatología', 'Medicina general', 'Consulta directa']
const EXERCISES = [
  'Rotación externa con banda',
  'Elevación lateral',
  'Péndulo de Codman',
  'Retracción escapular',
  'Elevación frontal asistida',
]
// Clip de ejemplo (public/mock): solo se usa si un ejercicio no tiene video de muestra en el catálogo. Se descarta junto con los datos simulados.
const MOCK_VIDEO_SRC = '/mock/ejecucion.mp4'
const MOCK_VIDEO_POSTER = '/mock/ejecucion.jpg'
const MOCK_VIDEO_SECONDS = 12
const PATIENT_NOTES = [
  'Hice las tres series sin dolor, pero al subir el brazo sentí un tirón leve.',
  'No sé si estoy subiendo el brazo a la altura correcta.',
  'Grabé este video después de la entrada en calor. Sentí algo de cansancio al final.',
  'Me costó más con este brazo que con el otro. No hubo dolor fuerte.',
  undefined,
]
const COMMENT_TEXTS = [
  'Buena ejecución de la rotación externa. Mantén el codo pegado al cuerpo y sube la carga solo si no hay dolor.',
  'Noté que bajó la frecuencia esta semana. Cuéntame si hubo molestias o dificultades para hacer los ejercicios.',
  'Reduce el rango de elevación hasta donde no haya dolor y avísame si sube de 6.',
]

// ── Construcción ───────────────────────────────────────────────────────────────

/** Serie de dolor de `count` valores que va de `from` a `to`, con pequeñas variaciones. */
function painRamp(count: number, from: number, to: number): number[] {
  const wiggle = [0, 1, -1, 0, 1]
  return Array.from({ length: count }, (_, i) => {
    if (count === 1 || i === count - 1) return to
    if (i === 0) return from
    const base = from + ((to - from) * i) / (count - 1)
    return Math.min(10, Math.max(0, Math.round(base) + (wiggle[i % wiggle.length] ?? 0)))
  })
}

function buildSessions(profile: Profile, today: string): SessionLog[] {
  const pains = painRamp(profile.sessions, profile.painFrom, profile.painTo)

  // Fechas de la más reciente hacia atrás; al final quedan ordenadas de antigua a reciente.
  const dates: string[] = []
  let cursor = addDays(today, -profile.daysInactive)
  for (let k = 0; k < profile.sessions; k++) {
    dates.unshift(cursor)
    const gap = profile.gaps?.[k] ?? Math.max(1, profile.pace + (k % 3) - 1)
    cursor = addDays(cursor, -gap)
  }

  const sessions = dates.map((date, i): SessionLog => {
    const pain = pains[i] ?? 0
    if (profile.skipped?.includes(i)) {
      return { id: `ses-${i + 1}`, date, status: 'omitida', pain: null, difficulty: null, note: 'Motivo: falta de tiempo.' }
    }
    const partial = profile.partial?.includes(i) ?? false
    const difficulty: Difficulty = pain >= 6 ? 'dificil' : pain <= 2 ? 'facil' : 'adecuada'
    let note: string | undefined
    if (partial) note = 'Terminé solo la mitad de los ejercicios.'
    else if (pain >= 7) note = 'Dolor intenso al elevar el brazo.'
    else if (i % 4 === 1) note = 'Sin molestias al terminar.'
    return { id: `ses-${i + 1}`, date, status: partial ? 'parcial' : 'completada', pain, difficulty, note }
  })

  return sessions.reverse() // más recientes primero
}

/**
 * Dolor marcado antes de la rutina en los días con sesión (uno por día). Parte un poco más alto o igual que el
 * dolor con que terminó la sesión, con pequeñas variaciones, como suele ocurrir.
 */
function buildPainCheckIns(sessions: SessionLog[]): PainCheckIn[] {
  const delta = [1, 0, 2, 1, 0]
  return sessions
    .filter((s) => s.status !== 'omitida' && s.pain !== null)
    .map((s, i): PainCheckIn => ({
      id: `chk-${s.id}`,
      date: s.date,
      recordedAt: `${s.date}T08:30:00`,
      pain: Math.min(10, Math.max(0, (s.pain ?? 0) + (delta[i % delta.length] ?? 0))),
    }))
}

function buildWeeklyAdherence(
  sessions: SessionLog[],
  status: PatientStatus,
  frequency: number,
  today: string,
): WeeklyAdherence[] {
  const lastDate = sessions[0]?.date
  const firstDate = sessions[sessions.length - 1]?.date
  if (!lastDate || !firstDate) return []

  const endWeek = status === 'alta' ? startOfWeek(lastDate) : startOfWeek(today)
  const firstWeek = startOfWeek(firstDate)
  const weeks: WeeklyAdherence[] = []
  let weekStart = endWeek
  while (weekStart >= firstWeek && weeks.length < 6) {
    const weekEnd = addDays(weekStart, 7)
    const done = sessions.filter((s) => s.status === 'completada' && s.date >= weekStart && s.date < weekEnd).length
    weeks.push({ weekStart, done, prescribed: frequency })
    weekStart = addDays(weekStart, -7)
  }
  return weeks // semana más reciente primero
}

function trendOf(pains: number[]): PainTrend | null {
  // pains: más reciente primero
  if (pains.length < 4) return null
  const avg = (values: number[]) => values.reduce((sum, v) => sum + v, 0) / values.length
  const diff = avg(pains.slice(0, 3)) - avg(pains.slice(3, 6))
  if (diff <= -1) return 'baja'
  if (diff >= 1) return 'sube'
  return 'estable'
}

/** Reglas de riesgo de abandono (en producción las evalúa el backend). */
function assessRisk(
  status: PatientStatus,
  data: { daysInactive: number | null; recentPains: number[]; weeks: WeeklyAdherence[]; pendingVideos: number },
): RiskAssessment | null {
  if (status === 'alta') return null
  const factors: string[] = []
  const { daysInactive, recentPains, weeks, pendingVideos } = data

  if (daysInactive === null) factors.push('Aún no registra sesiones')
  else if (daysInactive > 3) factors.push(`${daysInactive} días sin actividad`)

  const highPain = recentPains.length >= 2 && recentPains.slice(0, 2).every((value) => value >= 7)
  if (highPain) factors.push('Dolor intenso (7 o más) en los dos últimos registros')

  const previousWeek = weeks[1]
  if (previousWeek && previousWeek.prescribed > 0 && previousWeek.done / previousWeek.prescribed < 0.5)
    factors.push(`Cumplimiento bajo la semana pasada (${previousWeek.done} de ${previousWeek.prescribed})`)

  if (pendingVideos >= 2) factors.push(`${pendingVideos} videos pendientes de revisión`)

  const level =
    highPain || (daysInactive ?? 0) > 7 || factors.length >= 2 ? 'alto' : factors.length === 1 ? 'medio' : 'bajo'
  return { level, factors }
}

function buildGoals(completed: number, status: PatientStatus, today: string): TreatmentGoal[] {
  const finished = status === 'alta'
  const progress = (value: number) => (finished ? 100 : Math.min(100, value))
  const items: { title: string; due: number; value: number }[] = [
    { title: 'Aprender y realizar tu rutina de calentamiento sin ayuda', due: -7, value: completed * 30 },
    { title: 'Elevar el brazo por encima del hombro sin dolor', due: 21, value: completed * 15 },
    { title: 'Fortalecer los músculos que rotan el hombro hacia afuera', due: 35, value: completed * 9 },
    { title: 'Retomar tus actividades diarias con autonomía', due: 60, value: completed >= 10 ? 100 : completed >= 6 ? 20 : 0 },
  ]
  return items.map((item, index) => {
    const value = progress(item.value)
    return {
      id: `goal-${index + 1}`,
      title: item.title,
      dueDate: addDays(today, finished ? item.due - 90 : item.due),
      progress: value,
      status: value >= 100 ? 'cumplida' : value > 0 ? 'en-curso' : 'pendiente',
    }
  })
}

function buildRecord(patient: Patient, index: number, profile: Profile): PatientRecord {
  const today = isoToday()
  const edits = getRecordEdits(patient.id)
  const clinical = edits?.clinical
  // Los datos de ejemplo se eligen por el diagnóstico original: editar el diagnóstico no debe cambiarlos.
  const info = diagnosisInfo[seedDiagnosisOf(patient.id) ?? patient.diagnosis] ?? fallbackInfo
  // Las sesiones enviadas en esta visita (si las hay) van primero: todo lo demás se deriva de ellas.
  const seededSessions = buildSessions(profile, today)
  const sessions = [...getSubmittedSessionLogs(patient.id), ...seededSessions]
  const painCheckIns = [...getSubmittedPainCheckIns(patient.id), ...buildPainCheckIns(seededSessions)]
  const completed = sessions.filter((s) => s.status === 'completada').length
  const firstDate = sessions[sessions.length - 1]?.date ?? today
  const lastActivity = sessions[0]?.date ?? null
  const daysInactive = lastActivity === null ? null : 0 - daysFromToday(lastActivity)

  const weeks = buildWeeklyAdherence(sessions, patient.status, profile.frequency, today)
  const painValues = sessions.filter((s) => s.pain !== null).map((s) => s.pain as number) // más reciente primero
  const lastPainSession = sessions.find((s) => s.pain !== null)

  const sampleVideos: VideoItem[] = profile.videos.map((videoStatus, k) => {
    const id = `VID-${patient.id}-${k + 1}`
    const status = getVideoStatusOverride(id) ?? videoStatus // las revisiones de esta sesión prevalecen
    const exerciseName = EXERCISES[(index + k) % EXERCISES.length] ?? 'Ejercicio'
    const sample = sampleVideoFor(exerciseName)
    const durationSeconds = sample?.durationSeconds ?? MOCK_VIDEO_SECONDS
    return {
      id,
      exerciseName,
      date: sessions[Math.min(k, sessions.length - 1)]?.date ?? today,
      status,
      durationSeconds,
      patientNote: PATIENT_NOTES[(index + k) % PATIENT_NOTES.length],
      pain: sessions[Math.min(k, sessions.length - 1)]?.pain ?? null,
      src: sample?.src ?? MOCK_VIDEO_SRC,
      poster: sample?.poster ?? MOCK_VIDEO_POSTER,
      analysisOverall: mockAnalysisFor({ id, exerciseName, status, durationSeconds })?.overall,
    }
  })
  const sentVideos = getSubmittedVideos(patient.id).map((video) => ({
    ...video,
    status: getVideoStatusOverride(video.id) ?? video.status,
  }))
  const videos: VideoItem[] = [...sentVideos, ...sampleVideos]
  const pendingVideos = videos.filter((v) => v.status === 'pendiente-revision').length

  const comments: ClinicalComment[] = Array.from({ length: profile.comments }, (_, k) => ({
    id: `com-${k + 1}`,
    date: addDays(today, -(3 + k * 5)),
    author: THERAPIST,
    text: COMMENT_TEXTS[(index + k) % COMMENT_TEXTS.length] ?? '',
  }))

  const planStatus: PlanStatus = patient.status === 'activo' ? 'activo' : patient.status === 'inactivo' ? 'pausado' : 'finalizado'
  const phase = patient.status === 'alta' ? 'Fase final' : completed < 5 ? 'Fase inicial' : 'Fase de fortalecimiento'
  const basePlan: PlanSummary = {
    name: `Rehabilitación de hombro · ${phase}`,
    status: planStatus,
    version: 1 + (index % 3),
    responsible: THERAPIST,
    startDate: addDays(firstDate, -2),
    durationWeeks: 5,
    frequencyPerWeek: profile.frequency,
    nextReviewDate: patient.nextAppointment,
    exerciseCount: 3 + (index % 3),
  }
  // Si el kinesiólogo ya modificó el plan en esta visita, la ficha muestra esa versión.
  const savedPlan = getSavedPlan(patient.id)
  const plan = savedPlan ? summarizeSavedPlan(basePlan, savedPlan) : basePlan

  const isDischarged = patient.status === 'alta'
  const indicators: ClinicalIndicators = {
    weeklyDone: isDischarged ? 0 : (weeks[0]?.done ?? 0),
    weeklyPrescribed: isDischarged ? 0 : plan.frequencyPerWeek,
    completedSessions: completed,
    totalSessions: TOTAL_SESSIONS,
    lastPain: lastPainSession && lastPainSession.pain !== null ? { value: lastPainSession.pain, date: lastPainSession.date } : null,
    painTrend: trendOf(painValues),
    lastActivity,
    daysInactive,
    pendingVideos,
    risk: assessRisk(patient.status, { daysInactive, recentPains: painValues, weeks, pendingVideos }),
  }

  const emailName = normalizeText(patient.fullName).replace(/\s+/g, '.')
  return {
    patient,
    contact: clinical
      ? { email: clinical.email, phone: clinical.phone }
      : { email: `${emailName}@correo.demo`, phone: `+56 9 5550 ${String(1000 + index * 37).padStart(4, '0')}` },
    referral: {
      reason: clinical?.reason ?? info.reason,
      referredBy: clinical?.referredBy ?? REFERRERS[index % REFERRERS.length] ?? 'Consulta directa',
      affectedSide: clinical?.affectedSide ?? profile.side,
      onsetDate: clinical?.onsetDate ?? addDays(firstDate, -(30 + index * 7)),
    },
    background: [...(clinical?.background ?? info.background)],
    precautions: [...(edits?.precautions ?? info.precautions)],
    plan,
    goals: edits?.goals ? edits.goals.map((goal) => ({ ...goal })) : buildGoals(completed, patient.status, today),
    audit: { ...(edits?.audit ?? {}) },
    planHistory: [...(edits?.history ?? [])],
    indicators,
    weeklyAdherence: weeks,
    sessions,
    painCheckIns,
    videos,
    comments,
  }
}

/** Ficha simulada de un paciente (sin demora ni verificación de sesión). */
export function getMockPatientRecord(id: string): PatientRecord | null {
  const patients = buildPatients()
  const index = patients.findIndex((p) => p.id === id)
  const patient = patients[index]
  const profile = profiles[index]
  if (!patient || !profile) return null
  return buildRecord(patient, index, profile)
}

/** Simula GET /patients/:id. Un paciente ajeno o inexistente responde igual: 404 (no se revela cuál). */
export async function mockGetPatientRecord(id: string): Promise<PatientRecord> {
  await delay(500)
  assertMockSession()
  const record = getMockPatientRecord(id)
  if (!record) throw new ApiError('No encontramos a este paciente.', 404)
  return record
}
