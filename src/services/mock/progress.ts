import { addDays, daysFromToday, isoToday, startOfWeek } from '@/lib/format'
import type {
  ConsultationInput,
  ConsultationReceipt,
  HomeExercise,
  HomeVideoState,
  InPersonSession,
  ProgressOverview,
  WeekRecord,
} from '@/types/progress'
import { ApiError } from '../http'
import { getMockPatientRecord } from './patientRecords'
import { getCurrentPlan } from './plans'
import { createProgressAlert, findAccount } from './chatStore'
import { assertMockSession } from './session'
import { planExerciseInfo } from './planExerciseInfo'
import { getCompletedExerciseIds, getSubmittedVideos } from './sessionState'

/** SOLO DATOS SIMULADOS. La cuenta del paciente de prueba es PAC-001. */
const DEMO_PATIENT_ID = 'PAC-001'

const delay = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

// TODO: conectar con API — el plan define las sesiones presenciales; aquí van fijas (10, con 4 ya realizadas).
const SESSION_TITLES = [
  'Evaluación y movilidad',
  'Activación escapular',
  'Control con banda',
  'Fortalecimiento inicial',
  'Rotación interna',
  'Rotación externa',
  'Fuerza funcional',
  'Movilidad activa',
  'Integración',
  'Cierre y autonomía',
] as const

const COMPLETED_IN_PERSON = 4

/** Ejercicios de sesiones anteriores (ya hechos). Los de la sesión en curso salen de la rutina vigente. */
// TODO: conectar con API — historial de ejercicios de casa por sesión.
const PAST_HOME_EXERCISES: Omit<HomeExercise, 'routineExerciseId'>[] = [
  { id: 'past-1', name: 'Respiración y relajación de hombros', sessionNumber: 1, sets: 2, done: true, video: 'sin-video' },
  { id: 'past-2', name: 'Rotación interna de hombro con banda', sessionNumber: 2, sets: 3, done: true, video: 'revisado' },
  { id: 'past-3', name: 'Activación escapular en pared', sessionNumber: 3, sets: 3, done: true, video: 'enviado' },
  { id: 'past-4', name: 'Remo con banda elástica', sessionNumber: 4, sets: 3, done: true, video: 'sin-video' },
]

// Planes del día que el paciente marcó en esta visita (se pierden al recargar).
const plannedDates = new Set<string>()

function videoStateOf(status: string): HomeVideoState {
  if (status === 'revisado') return 'revisado'
  if (status === 'nueva-grabacion') return 'nueva-grabacion'
  return 'enviado'
}

function inPersonSessions(): InPersonSession[] {
  return SESSION_TITLES.map((title, index) => ({
    number: index + 1,
    title,
    status: index < COMPLETED_IN_PERSON ? 'completada' : index === COMPLETED_IN_PERSON ? 'proxima' : 'futura',
  }))
}

export async function mockGetProgressOverview(): Promise<ProgressOverview> {
  assertMockSession()
  await delay(450)
  const record = getMockPatientRecord(DEMO_PATIENT_ID)
  const plan = getCurrentPlan(DEMO_PATIENT_ID)
  if (!record || !record.plan || !plan) throw new ApiError('No encontramos tu progreso.', 404)

  const today = isoToday()
  const monday = startOfWeek(today)
  const sessions = inPersonSessions()
  const current = sessions[COMPLETED_IN_PERSON]
  const done = getCompletedExerciseIds()
  const sent = getSubmittedVideos(DEMO_PATIENT_ID)

  const routineExercises: HomeExercise[] = plan.items.flatMap((item) => {
    const info = planExerciseInfo(item.exerciseId, DEMO_PATIENT_ID)
    if (!info) return []
    const id = `ex-${item.exerciseId}`
    const isDone = done.has(id)
    const video = sent.find((v) => v.exerciseName === info.name)
    const home: HomeExercise = {
      id,
      routineExerciseId: id,
      name: info.name,
      sessionNumber: current?.number ?? COMPLETED_IN_PERSON + 1,
      sets: item.sets,
      done: isDone,
      video: isDone && video ? videoStateOf(video.status) : 'sin-video',
      poster: info.poster,
    }
    return [home]
  })
  const homeExercises: HomeExercise[] = [...PAST_HOME_EXERCISES.map((e) => ({ ...e, routineExerciseId: null })), ...routineExercises]

  // Semana en curso: días en que registró una sesión completa (las enviadas en esta visita entran solas).
  const goal = record.plan.frequencyPerWeek
  const completedDates = [
    ...new Set(record.sessions.filter((s) => s.status === 'completada' && s.date >= monday && s.date <= today).map((s) => s.date)),
  ]

  // Semanas anteriores de la ficha (la primera es la actual): la más reciente primero.
  const history: WeekRecord[] = record.weeklyAdherence
    .filter((w) => w.weekStart < monday)
    .slice(0, 7)
    .map((w) => ({ weekStart: w.weekStart, goal: w.prescribed, completed: w.done }))

  const comment = record.comments[0]
  return {
    planName: record.plan.name,
    therapistName: record.plan.responsible,
    sessions,
    homeExercises,
    currentWeek: {
      weekStart: monday,
      goal,
      completedDates,
      plannedDates: [...plannedDates].filter((d) => d > today && d <= addDays(monday, 6)).sort(),
      daysSinceActivity: record.indicators.daysInactive,
    },
    history,
    nextSession: current ? { number: current.number, title: current.title } : null,
    lastFeedback: comment ? { text: comment.text, author: comment.author, date: comment.date } : null,
  }
}

/** Marca o desmarca un día futuro como «día planeado». Es solo una ayuda para organizarse: no es una obligación. */
export async function mockSetPlannedDay(date: string, planned: boolean): Promise<void> {
  assertMockSession()
  await delay(150)
  if (daysFromToday(date) <= 0) throw new ApiError('Solo puedes planear días que aún no llegan.', 422)
  if (planned) plannedDates.add(date)
  else plannedDates.delete(date)
}

/**
 * La consulta llega al chat con el kinesiólogo como mensaje automático (y queda como alerta en su bandeja).
 * Con la API real, el mismo POST crea el mensaje, la alerta y la auditoría en una sola transacción.
 */
export async function mockSendConsultation(input: ConsultationInput): Promise<ConsultationReceipt> {
  const userId = assertMockSession()
  await delay(500)
  const user = findAccount(userId)
  if (!user || user.role !== 'paciente') throw new ApiError('No tienes permiso para realizar esta acción.', 403)
  const { alert, message } = createProgressAlert(
    { id: user.id, name: user.name },
    { kind: input.kind, text: input.message, pain: input.pain, exerciseName: input.relatedExerciseName },
  )
  return { id: alert.id, chatId: alert.chatId, urgent: message.alert?.urgent ?? false }
}
