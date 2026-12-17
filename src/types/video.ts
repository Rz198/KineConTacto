import type { AffectedSide, VideoItem } from './clinical'
import type { VideoAnalysis } from './vision'

export type VideoAuthorRole = 'paciente' | 'kinesiologo'

export const videoAuthorLabels: Record<VideoAuthorRole, string> = {
  paciente: 'Paciente',
  kinesiologo: 'Kinesiólogo/a',
}

/** Comentario dentro de un video. Puede apuntar a un momento concreto del video. */
export interface VideoComment {
  id: string
  authorName: string
  authorRole: VideoAuthorRole
  /** Fecha y hora ISO. */
  createdAt: string
  text: string
  /** Segundo del video al que se refiere el comentario (opcional). */
  timestampSeconds?: number
}

export interface VideoPatient {
  id: string
  fullName: string
}

/** Video con el paciente que lo envió: lo que muestran la cola y los videos relacionados. */
export interface VideoSummary extends VideoItem {
  patient: VideoPatient
}

export interface VideoQueue {
  items: VideoSummary[]
  pendingCount: number
}

export interface VideoDetail {
  video: VideoItem
  patient: VideoPatient & { diagnosis: string; affectedSide: AffectedSide }
  comments: VideoComment[]
  /** Análisis automático (visión computacional); null si aún no hay. */
  analysis: VideoAnalysis | null
  /** Otros videos del mismo paciente. */
  related: VideoSummary[]
  /** El video pendiente más antiguo de cualquier paciente, distinto de este. */
  nextPending: VideoSummary | null
}

export interface NewVideoComment {
  text: string
  timestampSeconds?: number
}

export type ReviewDecision = 'revisado' | 'nueva-grabacion'

export interface VideoReviewInput {
  decision: ReviewDecision
  /** Obligatorio al pedir una nueva grabación: indica qué debe corregir el paciente. */
  comment?: string
}
