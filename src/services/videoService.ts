import { env } from '@/lib/env'
import type { NewVideoComment, VideoComment, VideoDetail, VideoQueue, VideoReviewInput } from '@/types/video'
import { http } from './http'

/** Videos de ejecución de todos los pacientes del kinesiólogo autenticado (pendientes primero). */
export async function listVideos(): Promise<VideoQueue> {
  if (env.useMocks) {
    const { mockListVideos } = await import('./mock/videos')
    return mockListVideos()
  }
  return http.get<VideoQueue>('/videos')
}

/** Un video con su paciente y su hilo de comentarios. 404 si no existe o no es de sus pacientes. */
export async function getVideo(videoId: string): Promise<VideoDetail> {
  if (env.useMocks) {
    const { mockGetVideo } = await import('./mock/videos')
    return mockGetVideo(videoId)
  }
  return http.get<VideoDetail>(`/videos/${encodeURIComponent(videoId)}`)
}

/** Publica un comentario del profesional, opcionalmente ligado a un segundo del video. */
export async function addVideoComment(videoId: string, input: NewVideoComment): Promise<VideoComment> {
  if (env.useMocks) {
    const { mockAddVideoComment } = await import('./mock/videos')
    return mockAddVideoComment(videoId, input)
  }
  return http.post<VideoComment>(`/videos/${encodeURIComponent(videoId)}/comments`, input)
}

/** Marca el video como revisado o pide una nueva grabación (el paciente recibe la decisión). */
export async function reviewVideo(videoId: string, input: VideoReviewInput): Promise<void> {
  if (env.useMocks) {
    const { mockReviewVideo } = await import('./mock/videos')
    return mockReviewVideo(videoId, input)
  }
  return http.post<void>(`/videos/${encodeURIComponent(videoId)}/review`, input)
}
