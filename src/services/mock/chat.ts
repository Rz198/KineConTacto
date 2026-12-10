import {
  PRIVACY_NOTICE_VERSION,
  type Chat,
  type ChatConversation,
  type ChatListStatus,
  type ChatMessage,
  type ChatSummary,
  type PrivacyNoticeState,
  type UnreadSummary,
} from '@/types/chat'
import { ApiError } from '../http'
import {
  KINESIOLOGIST_ID,
  appendMessage,
  authorizeChat,
  buildChat,
  chatIdOf,
  findAccount,
  getStore,
  listPatients,
  markRead,
  messagesOf,
  previewOf,
  recordAudit,
  withLiveAlertStatus,
} from './chatStore'
import { assertMockSession } from './session'

const delay = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

const MAX_TEXT = 2000
const MAX_AUDIO_SECONDS = 300
const MAX_AUDIO_BYTES = 10 * 1024 * 1024

// ── Aviso de privacidad ────────────────────────────────────────────────────────
// Guarda solo quién lo aceptó, qué versión y cuándo (nada clínico). Con la API real queda en la base de datos.

const PRIVACY_KEY = 'kc.mock.chat.privacy'
type StoredAcceptances = Record<string, { version: string; acceptedAt: string }>
let memoryAcceptances: StoredAcceptances = {}

function readAcceptances(): StoredAcceptances {
  try {
    const raw = sessionStorage.getItem(PRIVACY_KEY)
    if (raw) return JSON.parse(raw) as StoredAcceptances
  } catch {
    // Sin almacenamiento: se usa la memoria de la pestaña.
  }
  return memoryAcceptances
}

function writeAcceptances(value: StoredAcceptances): void {
  memoryAcceptances = value
  try {
    sessionStorage.setItem(PRIVACY_KEY, JSON.stringify(value))
  } catch {
    // Sin acción.
  }
}

function privacyStateOf(userId: string): PrivacyNoticeState {
  const accepted = readAcceptances()[userId]
  const current = accepted?.version === PRIVACY_NOTICE_VERSION
  return {
    version: PRIVACY_NOTICE_VERSION,
    acceptedAt: accepted?.acceptedAt ?? null,
    acceptedVersion: accepted?.version ?? null,
    needsAcceptance: !current,
  }
}

/** El servidor no entrega ni recibe mensajes de quien no aceptó la versión vigente del aviso. */
function assertPrivacyAccepted(userId: string): void {
  if (privacyStateOf(userId).needsAcceptance) {
    throw new ApiError('Antes de abrir el chat debes leer y aceptar el aviso de privacidad.', 428)
  }
}

export async function mockGetPrivacyNotice(): Promise<PrivacyNoticeState> {
  const userId = assertMockSession()
  await delay(150)
  return privacyStateOf(userId)
}

export async function mockAcceptPrivacyNotice(version: string): Promise<PrivacyNoticeState> {
  const userId = assertMockSession()
  await delay(200)
  if (version !== PRIVACY_NOTICE_VERSION) throw new ApiError('El aviso cambió. Léelo de nuevo antes de aceptarlo.', 409)
  const user = findAccount(userId)
  writeAcceptances({ ...readAcceptances(), [userId]: { version, acceptedAt: new Date().toISOString() } })
  recordAudit({ id: userId, role: user?.role ?? 'sistema' }, 'privacy_notice_accepted', { detail: version })
  return privacyStateOf(userId)
}

// ── Chats ──────────────────────────────────────────────────────────────────────

function currentUser() {
  const userId = assertMockSession()
  const user = findAccount(userId)
  if (!user) throw new ApiError('Tu sesión no es válida o expiró. Inicia sesión nuevamente.', 401)
  return user
}

function senderOf(user: { id: string; role: 'paciente' | 'kinesiologo'; name: string }) {
  return { id: user.id, role: user.role, name: user.name }
}

/** El chat del propio paciente (solo existe el que tiene con su kinesiólogo tratante). */
export async function mockGetMyChat(): Promise<Chat> {
  const user = currentUser()
  await delay(200)
  if (user.role !== 'paciente') throw new ApiError('No tienes permiso para realizar esta acción.', 403)
  assertPrivacyAccepted(user.id)
  const chat = buildChat(chatIdOf(user.id))
  if (!chat) throw new ApiError('No encontramos tu chat.', 404)
  return chat
}

function pendingPainAlerts(chatId: string): number {
  return messagesOf(chatId)
    .map(withLiveAlertStatus)
    .filter((m) => m.alert?.alertType === 'dolor' && m.alert.highPain && m.alert.status === 'pending').length
}

/** Lista de chats del kinesiólogo: sus pacientes asignados o tratados, lo más urgente primero. */
export async function mockListChats(): Promise<ChatSummary[]> {
  const user = currentUser()
  await delay(300)
  if (user.role !== 'kinesiologo') throw new ApiError('No tienes permiso para realizar esta acción.', 403)
  assertPrivacyAccepted(user.id)

  const rows = listPatients()
    .filter(() => user.id === KINESIOLOGIST_ID)
    .map((patient): ChatSummary => {
      const chatId = chatIdOf(patient.id)
      const chat = buildChat(chatId)!
      const last = messagesOf(chatId).at(-1)
      const pain = pendingPainAlerts(chatId)
      const unread = chat.unreadCountKinesiologist
      const status: ChatListStatus = !last ? 'sin-mensajes' : pain > 0 ? 'alerta-dolor' : unread > 0 ? 'nuevo-mensaje' : 'ultima-actividad'
      return {
        chatId,
        patientId: patient.id,
        patientName: patient.fullName,
        patientStatus: patient.status,
        status,
        lastMessageAt: last?.sentAt ?? null,
        lastMessagePreview: last ? previewOf(last) : null,
        unreadCount: unread,
        pendingPainAlerts: pain,
      }
    })

  return rows.sort((a, b) => {
    if ((b.pendingPainAlerts > 0 ? 1 : 0) !== (a.pendingPainAlerts > 0 ? 1 : 0)) return b.pendingPainAlerts > 0 ? 1 : -1
    if ((b.unreadCount > 0 ? 1 : 0) !== (a.unreadCount > 0 ? 1 : 0)) return b.unreadCount > 0 ? 1 : -1
    if (a.lastMessageAt && b.lastMessageAt) return b.lastMessageAt.localeCompare(a.lastMessageAt)
    if (a.lastMessageAt) return -1
    if (b.lastMessageAt) return 1
    return a.patientName.localeCompare(b.patientName, 'es')
  })
}

export async function mockGetConversation(chatId: string): Promise<ChatConversation> {
  const user = currentUser()
  await delay(250)
  const { chat } = authorizeChat(user.id, chatId)
  assertPrivacyAccepted(user.id)
  recordAudit({ id: user.id, role: user.role }, 'chat_opened', { chatId })
  const messages = messagesOf(chatId)
    .map(withLiveAlertStatus)
    .sort((a, b) => a.sentAt.localeCompare(b.sentAt))
  return { chat, messages }
}

export async function mockSendTextMessage(chatId: string, text: string): Promise<ChatMessage> {
  const user = currentUser()
  await delay(250)
  const { chat } = authorizeChat(user.id, chatId)
  assertPrivacyAccepted(user.id)
  const clean = text.trim()
  if (!clean) throw new ApiError('Escribe un mensaje antes de enviarlo.', 422)
  if (clean.length > MAX_TEXT) throw new ApiError(`El mensaje es muy largo (máximo ${MAX_TEXT} caracteres).`, 422)
  return withLiveAlertStatus(appendMessage(chat.id, senderOf(user), { type: 'text', text: clean, audio: null, alert: null }))
}

export async function mockSendAudioMessage(chatId: string, audio: Blob, durationSeconds: number): Promise<ChatMessage> {
  const user = currentUser()
  await delay(400)
  const { chat } = authorizeChat(user.id, chatId)
  assertPrivacyAccepted(user.id)
  if (audio.size === 0 || durationSeconds < 1) throw new ApiError('La grabación está vacía. Inténtalo de nuevo.', 422)
  if (durationSeconds > MAX_AUDIO_SECONDS || audio.size > MAX_AUDIO_BYTES) {
    throw new ApiError('El mensaje de voz es muy largo. Graba uno más corto.', 422)
  }
  // Con la API real el audio se sube a un almacenamiento privado y se entrega con una dirección firmada y de corta vigencia.
  const url = URL.createObjectURL(audio)
  return withLiveAlertStatus(
    appendMessage(chat.id, senderOf(user), { type: 'audio', text: null, audio: { url, durationSeconds: Math.round(durationSeconds) }, alert: null }),
  )
}

/** Marca como leído lo que escribió la otra persona. Si lee el kinesiólogo, sus alertas sin abrir pasan a «revisada». */
export async function mockMarkConversationRead(chatId: string): Promise<void> {
  const user = currentUser()
  await delay(100)
  authorizeChat(user.id, chatId)
  assertPrivacyAccepted(user.id)
  markRead(chatId, senderOf(user))
}

export async function mockGetUnreadSummary(): Promise<UnreadSummary> {
  const user = currentUser()
  await delay(80)
  const chats = getStore().messages
  let unread = 0
  for (const [chatId, messages] of chats) {
    const mine = user.role === 'paciente' ? chatId === chatIdOf(user.id) : user.id === KINESIOLOGIST_ID
    if (!mine) continue
    unread += messages.filter((m) => m.senderRole !== user.role && m.readAt === null).length
  }
  return { unreadMessages: unread }
}
