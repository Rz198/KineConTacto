import { useQuery } from '@tanstack/react-query'
import { getUnreadSummary } from '@/services/chatService'

/** Claves de caché del chat y las alertas (las invalidan los envíos y las lecturas). */
export const chatKeys = {
  privacy: ['chat', 'privacy'] as const,
  mine: ['chat', 'mine'] as const,
  list: ['chat', 'list'] as const,
  unread: ['chat', 'unread'] as const,
  conversation: (chatId: string) => ['chat', 'conversation', chatId] as const,
}

/** Cada cuánto se revisan mensajes nuevos. Con la API real esto se reemplaza por WebSocket o SSE. */
export const CHAT_POLL_MS = 6000

/** Mensajes sin leer de la persona conectada (para el indicador del menú). */
export function useUnreadMessages() {
  return useQuery({ queryKey: chatKeys.unread, queryFn: getUnreadSummary, refetchInterval: 15_000, staleTime: 10_000 })
}
