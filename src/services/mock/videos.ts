import { addDays, isoToday } from '@/lib/format'
import type { VideoItem } from '@/types/clinical'
import type {
  NewVideoComment,
  VideoComment,
  VideoDetail,
  VideoQueue,
  VideoReviewInput,
  VideoSummary,
} from '@/types/video'
import { ApiError } from '../http'
import { buildPatients } from './patients'
import { getMockPatientRecord, THERAPIST } from './patientRecords'
import { assertMockSession } from './session'
import { mockAnalysisFor } from './videoAnalysis'
import { getAddedComments, pushVideoComment, setVideoStatus } from './videoState'

/** SOLO DATOS SIMULADOS. Videos y comentarios derivados de las fichas, igual que los entregaría el backend. */

const delay = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

const REVIEWED_TEXTS = [
  'Buen control del movimiento. Mantén el codo estirado y baja más lento.',
  'Se ve bien la altura. Cuida que el hombro no suba hacia la oreja.',
  'Ejecución correcta. Puedes continuar con la misma carga esta semana.',
]
const RERECORD_TEXT =
  'No alcanzo a ver el movimiento completo. Graba de frente y con el cuerpo entero dentro del encuadre.'
const PATIENT_QUESTIONS = [
  '¿Así está bien la altura del brazo?',
  'Aquí sentí el tirón que le comenté. ¿Debo seguir igual?',
  '¿El ritmo es el correcto o debería ir más lento?',
]

function allSummaries(): VideoSummary[] {
  const summaries: VideoSummary[] = []
  for (const patient of buildPatients()) {
    const record = getMockPatientRecord(patient.id)
    if (!record) continue
    for (const video of record.videos) {
      summaries.push({ ...video, patient: { id: patient.id, fullName: patient.fullName } })
    }
  }
  return summaries
}

/** Pendientes primero (el que más espera, arriba); el resto, del más reciente al más antiguo. */
function sortQueue(items: VideoSummary[]): VideoSummary[] {
  const pending = items.filter((v) => v.status === 'pendiente-revision').sort((a, b) => a.date.localeCompare(b.date))
  const others = items.filter((v) => v.status !== 'pendiente-revision').sort((a, b) => b.date.localeCompare(a.date))
  return [...pending, ...others]
}

function seedComments(video: VideoItem, patientName: string, seed: number): VideoComment[] {
  const today = isoToday()
  const next = addDays(video.date, 1) > today ? today : addDays(video.date, 1)
  const comments: VideoComment[] = []
  if (/-S\d+$/.test(video.id)) return comments // videos enviados en esta visita: aún sin conversación
  if (video.status === 'pendiente-revision' && seed % 2 === 0) {
    comments.push({
      id: `${video.id}-c1`,
      authorName: patientName,
      authorRole: 'paciente',
      createdAt: `${video.date}T07:40:00`,
      text: PATIENT_QUESTIONS[seed % PATIENT_QUESTIONS.length] ?? '',
      timestampSeconds: 4,
    })
  }
  if (video.status === 'revisado') {
    comments.push({
      id: `${video.id}-c1`,
      authorName: THERAPIST,
      authorRole: 'kinesiologo',
      createdAt: `${next}T08:15:00`,
      text: REVIEWED_TEXTS[seed % REVIEWED_TEXTS.length] ?? '',
      timestampSeconds: 5,
    })
  }
  if (video.status === 'nueva-grabacion') {
    comments.push({
      id: `${video.id}-c1`,
      authorName: THERAPIST,
      authorRole: 'kinesiologo',
      createdAt: `${next}T08:15:00`,
      text: RERECORD_TEXT,
      timestampSeconds: 2,
    })
  }
  return comments
}

function findVideo(videoId: string): { summary: VideoSummary; seed: number } | null {
  const all = allSummaries()
  const index = all.findIndex((v) => v.id === videoId)
  const summary = all[index]
  return summary ? { summary, seed: index } : null
}

function notFound(): ApiError {
  return new ApiError('No encontramos este video.', 404)
}

export async function mockListVideos(): Promise<VideoQueue> {
  assertMockSession()
  await delay(450)
  const items = sortQueue(allSummaries())
  return { items, pendingCount: items.filter((v) => v.status === 'pendiente-revision').length }
}

export async function mockGetVideo(videoId: string): Promise<VideoDetail> {
  assertMockSession()
  await delay(450)
  const found = findVideo(videoId)
  if (!found) throw notFound()
  const { summary, seed } = found
  const record = getMockPatientRecord(summary.patient.id)
  if (!record) throw notFound()

  const { patient: patientRef, ...video } = summary
  const all = allSummaries()
  const comments = [...seedComments(video, patientRef.fullName, seed), ...getAddedComments(videoId)].sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt),
  )
  const nextPending =
    all
      .filter((v) => v.status === 'pendiente-revision' && v.id !== videoId)
      .sort((a, b) => a.date.localeCompare(b.date))[0] ?? null

  return {
    video,
    patient: {
      id: patientRef.id,
      fullName: patientRef.fullName,
      diagnosis: record.patient.diagnosis,
      affectedSide: record.referral.affectedSide,
    },
    comments,
    analysis: mockAnalysisFor(video),
    related: all.filter((v) => v.patient.id === patientRef.id && v.id !== videoId),
    nextPending,
  }
}

export async function mockAddVideoComment(videoId: string, input: NewVideoComment): Promise<VideoComment> {
  assertMockSession()
  await delay(400)
  if (!findVideo(videoId)) throw notFound()
  const text = input.text.trim()
  if (text === '') throw new ApiError('Escribe un comentario antes de enviarlo.', 422)
  const comment: VideoComment = {
    id: `${videoId}-n${getAddedComments(videoId).length + 1}`,
    authorName: THERAPIST,
    authorRole: 'kinesiologo',
    createdAt: new Date().toISOString(),
    text,
    timestampSeconds: input.timestampSeconds,
  }
  pushVideoComment(videoId, comment)
  return comment
}

export async function mockReviewVideo(videoId: string, input: VideoReviewInput): Promise<void> {
  assertMockSession()
  await delay(500)
  const found = findVideo(videoId)
  if (!found) throw notFound()
  if (found.summary.status !== 'pendiente-revision') {
    throw new ApiError('Este video ya no está pendiente de revisión.', 409)
  }
  const note = input.comment?.trim() ?? ''
  if (input.decision === 'nueva-grabacion' && note === '') {
    throw new ApiError('Indica qué debe corregir el paciente.', 422)
  }
  setVideoStatus(videoId, input.decision)
  if (note !== '') {
    pushVideoComment(videoId, {
      id: `${videoId}-n${getAddedComments(videoId).length + 1}`,
      authorName: THERAPIST,
      authorRole: 'kinesiologo',
      createdAt: new Date().toISOString(),
      text: note,
    })
  }
}
