import type { Difficulty, SessionLog, VideoItem } from '@/types/clinical'
import type { VideoAnalysis } from '@/types/vision'

/**
 * SOLO DATOS SIMULADOS. Sesiones y videos que el paciente envía durante esta visita.
 * Viven en memoria (se pierden al recargar); sirven para ver el recorrido completo:
 * el paciente envía y el kinesiólogo lo encuentra en su ficha y en su cola de revisión.
 */

interface SubmittedSession {
  id: string
  patientId: string
  date: string
  status: 'completada' | 'parcial'
  pain: number
  difficulty: Difficulty
  note?: string
}

const sessions: SubmittedSession[] = []
const videos: (VideoItem & { patientId: string })[] = []
const analyses = new Map<string, VideoAnalysis>()
const completedExercises = new Set<string>()

export function getSubmittedSessionLogs(patientId: string): SessionLog[] {
  return sessions
    .filter((s) => s.patientId === patientId)
    .map(({ patientId: _patientId, ...log }) => log)
    .reverse() // más reciente primero
}

export function getSubmittedVideos(patientId: string): VideoItem[] {
  return videos
    .filter((v) => v.patientId === patientId)
    .map(({ patientId: _patientId, ...video }) => video)
    .reverse()
}

export function getSubmittedAnalysis(videoId: string): VideoAnalysis | undefined {
  return analyses.get(videoId)
}

export function getCompletedExerciseIds(): ReadonlySet<string> {
  return completedExercises
}

export function nextSubmissionNumber(): number {
  return sessions.length + 1
}

export function recordSubmittedSession(session: SubmittedSession, exerciseId: string): void {
  sessions.push(session)
  completedExercises.add(exerciseId)
}

export function recordSubmittedVideo(patientId: string, video: VideoItem, analysis?: VideoAnalysis): void {
  videos.push({ ...video, patientId })
  if (analysis) analyses.set(video.id, analysis)
}
