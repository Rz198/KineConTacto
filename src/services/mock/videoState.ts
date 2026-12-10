import type { VideoStatus } from '@/types/clinical'
import type { VideoComment } from '@/types/video'

/**
 * SOLO DATOS SIMULADOS. Cambios hechos durante la sesión (revisiones y comentarios nuevos).
 * Viven en memoria y se pierden al recargar; con el backend real los guarda el servidor.
 */
const statusOverrides = new Map<string, VideoStatus>()
const addedComments = new Map<string, VideoComment[]>()

export function getVideoStatusOverride(videoId: string): VideoStatus | undefined {
  return statusOverrides.get(videoId)
}

export function setVideoStatus(videoId: string, status: VideoStatus): void {
  statusOverrides.set(videoId, status)
}

export function getAddedComments(videoId: string): VideoComment[] {
  return addedComments.get(videoId) ?? []
}

export function pushVideoComment(videoId: string, comment: VideoComment): void {
  addedComments.set(videoId, [...getAddedComments(videoId), comment])
}
