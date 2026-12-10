import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { MessageCircle, TriangleAlert } from 'lucide-react'
import { Avatar } from '@/components/ui/Avatar'
import { Badge } from '@/components/ui/Badge'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/StateViews'
import { TextField } from '@/components/ui/TextField'
import { ConversationView } from '@/features/chat/components/ConversationView'
import { PrivacyGate } from '@/features/chat/components/PrivacyNotice'
import { CHAT_POLL_MS, chatKeys } from '@/features/chat/hooks'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { cn } from '@/lib/cn'
import { formatListTime, normalizeText } from '@/lib/format'
import { paths } from '@/routes/paths'
import { listChats } from '@/services/chatService'
import type { ChatListStatus, ChatSummary } from '@/types/chat'

type ListFilter = 'todos' | 'sin-leer' | 'alertas'

const filterLabels: Record<ListFilter, string> = { todos: 'Todos', 'sin-leer': 'Sin leer', alertas: 'Alertas de dolor' }

const statusBadge: Record<ChatListStatus, { label: string; tone: 'danger' | 'info' | 'neutral' }> = {
  'alerta-dolor': { label: 'Alerta de dolor', tone: 'danger' },
  'nuevo-mensaje': { label: 'Nuevo mensaje', tone: 'info' },
  'ultima-actividad': { label: 'Última actividad', tone: 'neutral' },
  'sin-mensajes': { label: 'Sin mensajes', tone: 'neutral' },
}

function ChatRow({ chat, selected }: { chat: ChatSummary; selected: boolean }) {
  const badge = statusBadge[chat.status]
  const urgent = chat.pendingPainAlerts > 0
  const unread = chat.unreadCount > 0
  return (
    <li>
      <Link
        to={paths.kine.chatCon(chat.chatId)}
        aria-current={selected ? 'page' : undefined}
        className={cn(
          'flex items-start gap-3 border-l-4 px-3 py-3 transition-colors hover:bg-mint-50',
          selected ? 'bg-mint-50' : 'bg-white',
          urgent ? 'border-danger-700' : selected ? 'border-brand-600' : 'border-transparent',
        )}
      >
        <Avatar name={chat.patientName} />
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="flex items-baseline justify-between gap-2">
            <span className={cn('truncate text-sm text-brand-900', unread ? 'font-bold' : 'font-semibold')}>{chat.patientName}</span>
            {chat.lastMessageAt && <time dateTime={chat.lastMessageAt} className="shrink-0 text-xs text-ink-soft">{formatListTime(chat.lastMessageAt)}</time>}
          </span>
          <span className={cn('truncate text-xs', unread ? 'font-semibold text-ink' : 'text-ink-soft')}>
            {chat.lastMessagePreview ?? 'Aún no hay mensajes'}
          </span>
          <span className="flex flex-wrap items-center gap-2">
            <Badge tone={badge.tone} icon={urgent ? TriangleAlert : undefined}>
              {badge.label}
            </Badge>
            {unread && (
              <span className="inline-flex min-w-6 items-center justify-center rounded-full bg-brand-600 px-2 text-xs font-bold leading-6 text-white">
                {chat.unreadCount}
                <span className="sr-only"> sin leer</span>
              </span>
            )}
          </span>
        </span>
      </Link>
    </li>
  )
}

function ChatList({ selectedId }: { selectedId: string | undefined }) {
  const query = useQuery({ queryKey: chatKeys.list, queryFn: listChats, refetchInterval: CHAT_POLL_MS, staleTime: 0 })
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<ListFilter>('todos')

  const rows = useMemo(() => {
    const term = normalizeText(search)
    return (query.data ?? []).filter((chat) => {
      if (term && !normalizeText(chat.patientName).includes(term)) return false
      if (filter === 'sin-leer') return chat.unreadCount > 0
      if (filter === 'alertas') return chat.pendingPainAlerts > 0
      return true
    })
  }, [query.data, search, filter])

  if (query.isPending) return <Skeleton className="h-96" />
  if (query.isError) return <ErrorState title="No pudimos cargar tus chats" onRetry={() => void query.refetch()} />

  const unreadChats = query.data.filter((c) => c.unreadCount > 0).length
  const alerts = query.data.filter((c) => c.pendingPainAlerts > 0).length

  return (
    <div className="flex min-h-0 flex-col overflow-hidden rounded-2xl border border-line bg-white">
      <div className="flex flex-col gap-3 border-b border-line p-3">
        <TextField label="Buscar paciente" type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Nombre del paciente…" />
        <div role="group" aria-label="Filtrar chats" className="flex flex-wrap gap-2">
          {(Object.keys(filterLabels) as ListFilter[]).map((key) => (
            <button
              key={key}
              type="button"
              aria-pressed={filter === key}
              onClick={() => setFilter(key)}
              className={cn(
                'min-h-9 rounded-full border px-3 text-xs font-semibold transition-colors',
                filter === key ? 'border-brand-600 bg-mint-50 text-brand-700' : 'border-line bg-white text-ink-soft hover:border-brand-600',
              )}
            >
              {filterLabels[key]}
              {key === 'sin-leer' && unreadChats > 0 ? ` (${unreadChats})` : key === 'alertas' && alerts > 0 ? ` (${alerts})` : ''}
            </button>
          ))}
        </div>
      </div>
      {rows.length === 0 ? (
        <p className="p-8 text-center text-sm text-ink-soft">No hay chats con esos filtros.</p>
      ) : (
        <ul className="min-h-0 flex-1 divide-y divide-line overflow-y-auto" aria-label="Chats con pacientes">
          {rows.map((chat) => (
            <ChatRow key={chat.chatId} chat={chat} selected={chat.chatId === selectedId} />
          ))}
        </ul>
      )}
    </div>
  )
}

/**
 * Chat del kinesiólogo: lista de sus pacientes (asignados o tratados) y la conversación del elegido.
 * En el celular se muestra una cosa a la vez; en pantallas grandes, las dos lado a lado.
 */
export function ChatsPage() {
  useDocumentTitle('Chat con pacientes')
  const { chatId } = useParams()

  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-bold tracking-tight text-brand-900">Chat con pacientes</h1>
      <PrivacyGate backTo={paths.kine.pacientes}>
        <div className="grid gap-4 lg:h-[calc(100dvh-12rem)] lg:grid-cols-[22rem_minmax(0,1fr)]">
          <div className={cn('min-h-0', chatId && 'hidden lg:block')}>
            <ChatList selectedId={chatId} />
          </div>
          <div className={cn('min-h-0', !chatId && 'hidden lg:block')}>
            {chatId ? (
              <ConversationView key={chatId} chatId={chatId} viewer="kinesiologo" backTo={paths.kine.chat} className="h-[calc(100dvh-11rem)] min-h-[26rem] lg:h-full" />
            ) : (
              <EmptyState icon={MessageCircle} title="Elige un paciente" description="Selecciona un chat de la lista para ver la conversación y las alertas que llegaron desde Progreso." />
            )}
          </div>
        </div>
      </PrivacyGate>
    </div>
  )
}
