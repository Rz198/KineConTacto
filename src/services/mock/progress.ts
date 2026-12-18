import { addDays, daysFromToday, isoToday, startOfWeek } from '@/lib/format'
import type {
  ConsultationInput,
  ConsultationReceipt,
  ExerciseHistoryEntry,
  HistoryVideo,
  HomeExercise,
  HomeVideoState,
  ProgressOverview,
  WeekRecord,
} from '@/types/progress'
import type { VideoItem } from '@/types/clinical'
import { ApiError } from '../http'
import { getMockPatientRecord } from './patientRecords'
import { getCurrentPlan } from './plans'
import { buildPhase, completedDatesOf } from './planPhase'
import { createProgressAlert, findAccount } from './chatStore'
import { assertMockSession } from './session'
import { planExerciseInfo } from './planExerciseInfo'
import { getCompletedExerciseIds, getSubmittedVideos } from './sessionState'

/** SOLO DATOS SIMULADOS. La cuenta del paciente de prueba es PAC-001. */
const DEMO_PATIENT_ID = 'PAC-001'

const delay = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

// Planes del día que el paciente marcó en esta visita (se pierden al recargar).
const plannedDates = new Set<string>()

function videoStateOf(status: string): HomeVideoState {
  if (status === 'revisado') return 'revisado'
  if (status === 'nueva-grabacion') return 'nueva-grabacion'
  return 'enviado'
}

export async function mockGetProgressOverview(): Promise<ProgressOverview> {
  assertMockSession()
  await delay(450)
  const record = getMockPatientRecord(DEMO_PATIENT_ID)
  const plan = getCurrentPlan(DEMO_PATIENT_ID)
  if (!record || !record.plan || !plan) throw new ApiError('No encontramos tu progreso.', 404)

  const today = isoToday()
  const monday = startOfWeek(today)
  const done = getCompletedExerciseIds()
  const sent = getSubmittedVideos(DEMO_PATIENT_ID)

  const routineExercises: HomeExercise[] = plan.items.flatMap((item) => {
    const info = planExerciseInfo(item.exerciseId, DEMO_PATIENT_ID)
    if (!info) return []
    const id = `ex-${item.exerciseId}`
    const isDone = done.has(id)
    const home: HomeExercise = {
      id,
      routineExerciseId: id,
      name: info.name,
      sets: item.sets,
      done: isDone,
      poster: info.poster,
    }
    return [home]
  })
  const homeExercises = routineExercises

  // Historial: los ejercicios hechos hoy y todos los videos que el paciente envió (con el estado de revisión actual).
  const asHistoryVideo = (v: VideoItem): HistoryVideo => ({
    id: v.id,
    src: v.src,
    poster: v.poster,
    durationSeconds: v.durationSeconds,
    state: videoStateOf(v.status),
  })
  const sentToday = new Set(sent.map((v) => v.id))
  const usedVideos = new Set<string>()
  const exerciseHistory: ExerciseHistoryEntry[] = routineExercises
    .filter((e) => e.done)
    .map((e) => {
      const match = record.videos.find((v) => sentToday.has(v.id) && v.exerciseName === e.name)
      if (match) usedVideos.add(match.id)
      return { id: e.id, exerciseName: e.name, date: today, sets: e.sets, routineExerciseId: e.id, video: match ? asHistoryVideo(match) : null }
    })
  for (const v of record.videos) {
    if (usedVideos.has(v.id)) continue
    const inPlan = routineExercises.find((e) => e.name === v.exerciseName)
    exerciseHistory.push({
      id: v.id,
      exerciseName: v.exerciseName,
      date: v.date,
      sets: null,
      routineExerciseId: inPlan?.routineExerciseId ?? null,
      video: asHistoryVideo(v),
    })
  }
  exerciseHistory.sort((a, b) => b.date.localeCompare(a.date)) // estable: a igual fecha, queda primero lo de hoy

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
    phase: buildPhase(record.plan, today, completedDatesOf(record.sessions)),
    therapistName: record.plan.responsible,
    homeExercises,
    exerciseHistory,
    currentWeek: {
      weekStart: monday,
      goal,
      completedDates,
      plannedDates: [...plannedDates].filter((d) => d > today && d <= addDays(monday, 6)).sort(),
      daysSinceActivity: record.indicators.daysInactive,
    },
    history,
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
