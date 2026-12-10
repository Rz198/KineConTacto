import { env } from '@/lib/env'
import type { Chat, ChatConversation, ChatMessage, ChatSummary, PrivacyNoticeState, UnreadSummary } from '@/types/chat'
import { http } from './http'

/**
 * Chat clínico paciente ↔ kinesiólogo. Cada llamada exige sesión y la API (no esta pantalla) decide si la persona
 * puede ver esa conversación. No existe una llamada para «crear chats»: el chat nace con la asignación del paciente.
 */

/** Aviso de privacidad: vigente y si la persona conectada ya lo aceptó. */
export async function getPrivacyNotice(): Promise<PrivacyNoticeState> {
  if (env.useMocks) {
    const { mockGetPrivacyNotice } = await import('./mock/chat')
    return mockGetPrivacyNotice()
  }
  // TODO: conectar con API
  return http.get<PrivacyNoticeState>('/me/chat/privacy-notice')
}

export async function acceptPrivacyNotice(version: string): Promise<PrivacyNoticeState> {
  if (env.useMocks) {
    const { mockAcceptPrivacyNotice } = await import('./mock/chat')
    return mockAcceptPrivacyNotice(version)
  }
  // TODO: conectar con API
  return http.post<PrivacyNoticeState>('/me/chat/privacy-notice/accept', { version })
}

/** Paciente: su chat con el kinesiólogo asignado. */
export async function getMyChat(): Promise<Chat> {
  if (env.useMocks) {
    const { mockGetMyChat } = await import('./mock/chat')
    return mockGetMyChat()
  }
  // TODO: conectar con API
  return http.get<Chat>('/me/chat')
}

/** Kinesiólogo: sus pacientes asignados o tratados con el estado de cada conversación. */
export async function listChats(): Promise<ChatSummary[]> {
  if (env.useMocks) {
    const { mockListChats } = await import('./mock/chat')
    return mockListChats()
  }
  // TODO: conectar con API
  return http.get<ChatSummary[]>('/chats')
}

export async function getConversation(chatId: string): Promise<ChatConversation> {
  if (env.useMocks) {
    const { mockGetConversation } = await import('./mock/chat')
    return mockGetConversation(chatId)
  }
  // TODO: conectar con API — con paginación y WebSocket/SSE para mensajes nuevos
  return http.get<ChatConversation>(`/chats/${encodeURIComponent(chatId)}`)
}

export async function sendTextMessage(chatId: string, text: string): Promise<ChatMessage> {
  if (env.useMocks) {
    const { mockSendTextMessage } = await import('./mock/chat')
    return mockSendTextMessage(chatId, text)
  }
  // TODO: conectar con API
  return http.post<ChatMessage>(`/chats/${encodeURIComponent(chatId)}/messages`, { type: 'text', text })
}

/** Mensaje de voz: se sube el audio y su duración; el servidor lo guarda en un almacenamiento privado. */
export async function sendAudioMessage(chatId: string, audio: Blob, durationSeconds: number): Promise<ChatMessage> {
  if (env.useMocks) {
    const { mockSendAudioMessage } = await import('./mock/chat')
    return mockSendAudioMessage(chatId, audio, durationSeconds)
  }
  // TODO: conectar con API
  const body = new FormData()
  body.append('audio', audio, 'mensaje.webm')
  body.append('durationSeconds', String(durationSeconds))
  return http.post<ChatMessage>(`/chats/${encodeURIComponent(chatId)}/messages/audio`, body)
}

export async function markConversationRead(chatId: string): Promise<void> {
  if (env.useMocks) {
    const { mockMarkConversationRead } = await import('./mock/chat')
    return mockMarkConversationRead(chatId)
  }
  // TODO: conectar con API
  await http.post<void>(`/chats/${encodeURIComponent(chatId)}/read`, {})
}

export async function getUnreadSummary(): Promise<UnreadSummary> {
  if (env.useMocks) {
    const { mockGetUnreadSummary } = await import('./mock/chat')
    return mockGetUnreadSummary()
  }
  // TODO: conectar con API
  return http.get<UnreadSummary>('/chats/unread-summary')
}
