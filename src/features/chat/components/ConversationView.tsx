import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, CircleCheck, Search, ShieldCheck, X } from 'lucide-react'
import { Avatar } from '@/components/ui/Avatar'
import { ButtonLink } from '@/components/ui/ButtonLink'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/StateViews'
import { TextField } from '@/components/ui/TextField'
import { normalizeText } from '@/lib/format'
import { paths } from '@/routes/paths'
import { getConversation, markConversationRead, sendAudioMessage, sendTextMessage } from '@/services/chatService'
import type { ChatMessage } from '@/types/chat'
import type { Role } from '@/types'
import { alertHeadline } from '../alertText'
import { CHAT_POLL_MS, chatKeys } from '../hooks'
import { Composer } from './Composer'
import { EmergencyButton } from './EmergencyButton'
import { MessageList } from './MessageList'
import { PrivacyNoticeDialog } from './PrivacyNotice'

interface ConversationViewProps {
  chatId: string
  viewer: Role
  /** Solo en pantallas pequeñas del kinesiólogo: vuelve a la lista de chats. */
  backTo?: string
  className?: string
}

/** Pasa un tiempo antes de marcar como leído, para que el kinesiólogo alcance a ver qué llegó nuevo. */
const MARK_READ_DELAY_MS = 1500

function matches(message: ChatMessage, search: string): boolean {
  const haystack = [message.text ?? '', message.senderName, message.alert ? alertHeadline(message.alert) : '', message.type === 'audio' ? 'mensaje de voz' : '']
  return normalizeText(haystack.join(' ')).includes(search)
}

/** Conversación completa: cabecera, mensajes, aviso de emergencia y campo de entrada. Sirve para las dos vistas. */
export function ConversationView({ chatId, viewer, backTo, className = '' }: ConversationViewProps) {
  const queryClient = useQueryClient()
  const forKine = viewer === 'kinesiologo'
  const scrollRef = useRef<HTMLDivElement>(null)
  const stickToBottom = useRef(true)
  const [privacyOpen, setPrivacyOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [notice, setNotice] = useState<string | null>(null)

  const query = useQuery({
    queryKey: chatKeys.conversation(chatId),
    queryFn: () => getConversation(chatId),
    refetchInterval: CHAT_POLL_MS,
    staleTime: 0,
  })

  function refreshAll() {
    void queryClient.invalidateQueries({ queryKey: ['chat'] })
    void queryClient.invalidateQueries({ queryKey: ['alerts'] })
  }

  const text = useMutation({ mutationFn: (value: string) => sendTextMessage(chatId, value) })
  const audio = useMutation({ mutationFn: (v: { blob: Blob; seconds: number }) => sendAudioMessage(chatId, v.blob, v.seconds) })

  async function onSendText(value: string) {
    await text.mutateAsync(value)
    stickToBottom.current = true
    refreshAll()
    setNotice('Mensaje enviado')
  }

  async function onSendAudio(blob: Blob, seconds: number) {
    await audio.mutateAsync({ blob, seconds })
    stickToBottom.current = true
    refreshAll()
    setNotice('Mensaje de voz enviado')
  }

  useEffect(() => {
    if (!notice) return
    const id = window.setTimeout(() => setNotice(null), 3000)
    return () => window.clearTimeout(id)
  }, [notice])

  // Lo que escribió la otra persona se marca como leído al abrir la conversación.
  const hasUnread = query.data?.messages.some((m) => m.senderRole !== viewer && m.readAt === null) ?? false
  useEffect(() => {
    if (!hasUnread) return
    const id = window.setTimeout(() => {
      void markConversationRead(chatId).then(refreshAll, () => undefined)
    }, MARK_READ_DELAY_MS)
    return () => window.clearTimeout(id)
    // refreshAll solo usa queryClient, que es estable.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasUnread, chatId])

  const messages = query.data?.messages
  const visible = useMemo(() => {
    if (!messages) return []
    const term = normalizeText(search)
    return term ? messages.filter((m) => matches(m, term)) : messages
  }, [messages, search])

  // Baja al último mensaje al abrir y cuando llega uno nuevo (salvo que la persona esté leyendo mensajes antiguos).
  const lastId = messages?.at(-1)?.id
  useEffect(() => {
    const el = scrollRef.current
    if (el && stickToBottom.current && !search) el.scrollTop = el.scrollHeight
  }, [lastId, search])

  function onScroll() {
    const el = scrollRef.current
    if (el) stickToBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 120
  }

  if (query.isPending) return <Skeleton className={`min-h-[26rem] ${className}`} />
  if (query.isError) {
    return <ErrorState title="No pudimos abrir la conversación" message="Revisa tu conexión e inténtalo de nuevo." onRetry={() => void query.refetch()} />
  }

  const { chat } = query.data
  const peerName = forKine ? chat.patientName : chat.kinesiologistName
  const filtering = search.trim().length > 0

  return (
    <section aria-label={`Conversación con ${peerName}`} className={`flex min-h-0 flex-col overflow-hidden rounded-2xl border border-line bg-white ${className}`}>
      <header className="flex items-center gap-3 border-b border-line p-3">
        {backTo && (
          <ButtonLink to={backTo} variant="ghost" size="icon" aria-label="Volver a la lista de chats" className="lg:hidden">
            <ArrowLeft className="size-5" aria-hidden="true" />
          </ButtonLink>
        )}
        <Avatar name={peerName} />
        <div className="min-w-0 flex-1">
          <h2 className="truncate font-bold text-brand-900">{peerName}</h2>
          <p className="truncate text-xs text-ink-soft">
            {forKine ? (
              <>
                Paciente ·{' '}
                <Link className="font-semibold text-brand-700 underline underline-offset-2" to={paths.kine.ficha(chat.patientId)}>
                  Ver ficha
                </Link>
              </>
            ) : (
              'Kinesiólogo/a tratante'
            )}
          </p>
        </div>
        {forKine && (
          <button
            type="button"
            onClick={() => {
              setSearchOpen((open) => !open)
              setSearch('')
            }}
            aria-label={searchOpen ? 'Cerrar la búsqueda' : 'Buscar en la conversación'}
            aria-pressed={searchOpen}
            className="flex size-11 items-center justify-center rounded-xl text-ink-soft hover:bg-mint-50"
          >
            {searchOpen ? <X className="size-5" aria-hidden="true" /> : <Search className="size-5" aria-hidden="true" />}
          </button>
        )}
        <button
          type="button"
          onClick={() => setPrivacyOpen(true)}
          aria-label="Seguridad y privacidad del chat"
          className="flex size-11 items-center justify-center rounded-xl text-brand-600 hover:bg-mint-50"
        >
          <ShieldCheck className="size-5" aria-hidden="true" />
        </button>
      </header>

      {searchOpen && (
        <div className="border-b border-line p-3">
          <TextField
            label="Buscar en la conversación"
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Buscar mensajes o alertas…"
            hint={filtering ? `${visible.length} ${visible.length === 1 ? 'resultado' : 'resultados'}` : undefined}
          />
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-warn-300 bg-warn-50 px-3 py-2 text-xs text-warn-800">
        <p>
          <strong>Este chat no es un canal para emergencias.</strong>
        </p>
        {!forKine && <EmergencyButton />}
      </div>

      <div ref={scrollRef} onScroll={onScroll} className="min-h-0 flex-1 overflow-y-auto bg-canvas p-4">
        {messages && messages.length === 0 ? (
          <EmptyState
            title={forKine ? 'Aún no hay mensajes con este paciente' : 'Aún no tienes mensajes con tu kinesiólogo'}
            description={
              forKine
                ? 'Cuando el paciente escriba o envíe una consulta desde Progreso, aparecerá aquí.'
                : 'Escríbele tus dudas sobre la rehabilitación o cuéntale cómo te sientes. Te responderá por este mismo chat.'
            }
          />
        ) : visible.length === 0 ? (
          <p className="py-10 text-center text-sm text-ink-soft">No encontramos mensajes con esa búsqueda.</p>
        ) : (
          <MessageList messages={visible} viewer={viewer} />
        )}
      </div>

      <div aria-live="polite" className="min-h-0">
        {notice && (
          <p role="status" className="flex items-center justify-center gap-2 border-t border-leaf-300 bg-leaf-50 px-3 py-1.5 text-xs font-semibold text-leaf-700">
            <CircleCheck className="size-4" aria-hidden="true" />
            {notice}
          </p>
        )}
      </div>

      <Composer onSendText={onSendText} onSendAudio={onSendAudio} />
      <PrivacyNoticeDialog open={privacyOpen} onClose={() => setPrivacyOpen(false)} />
    </section>
  )
}
