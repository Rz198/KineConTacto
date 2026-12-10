import { Link } from 'react-router-dom'
import { Check, CheckCheck, CircleAlert, MessageSquareWarning, TriangleAlert } from 'lucide-react'
import { Badge } from '@/components/ui/Badge'
import { cn } from '@/lib/cn'
import { formatChatDay, formatDateTime, formatTime, localDateOf } from '@/lib/format'
import { paths } from '@/routes/paths'
import { alertStatusLabels } from '@/types/alert'
import type { ChatMessage } from '@/types/chat'
import type { Role } from '@/types'
import { alertHeadline, alertSentence } from '../alertText'
import { AudioPlayer } from './AudioPlayer'

interface MessageListProps {
  messages: ChatMessage[]
  viewer: Role
}

/** Lo que dice la alerta si el dolor es crítico o describe síntomas de alarma. */
const URGENT_ADVICE =
  'Si el dolor es muy intenso o sientes entumecimiento, debilidad, fiebre u otro síntoma grave, contacta de inmediato a tu kinesiólogo, a tu centro de salud o llama al 131.'

function Delivery({ message }: { message: ChatMessage }) {
  const read = message.readAt !== null
  const Icon = read ? CheckCheck : Check
  return (
    <span className="inline-flex items-center gap-1">
      <Icon className="size-3.5" aria-hidden="true" />
      {read ? 'Leído' : 'Enviado'}
    </span>
  )
}

function AlertMessage({ message, viewer }: { message: ChatMessage; viewer: Role }) {
  const alert = message.alert
  if (!alert) return null
  const forKine = viewer === 'kinesiologo'
  const strong = alert.highPain || alert.urgent
  // Colores de alerta con moderación: el paciente ve su propio aviso en tono cálido; el kinesiólogo, en rojo suave.
  const tone = strong ? (forKine ? 'danger' : 'warning') : alert.alertType === 'dolor' ? 'warning' : 'info'
  const box = {
    danger: 'border-danger-500/50 bg-danger-50',
    warning: 'border-warn-300 bg-warn-50',
    info: 'border-brand-600/30 bg-mint-50',
  }[tone]
  const Icon = strong ? CircleAlert : TriangleAlert
  const pending = alert.status === 'pending'

  return (
    <li className="flex justify-center" data-message-type="system_alert">
      <article
        aria-label={`${alertHeadline(alert)}, ${formatDateTime(message.sentAt)}`}
        className={cn('w-full max-w-[34rem] rounded-2xl border-2 p-4 text-sm', box, forKine && pending && strong && 'ring-2 ring-danger-500/30')}
      >
        <div className="flex flex-wrap items-center gap-2">
          <Icon className={cn('size-5 shrink-0', tone === 'danger' ? 'text-danger-700' : tone === 'warning' ? 'text-warn-800' : 'text-brand-700')} aria-hidden="true" />
          <h3 className="font-bold text-brand-900">{alertHeadline(alert)}</h3>
          <Badge tone="neutral" className="bg-white">
            Alerta automática
          </Badge>
          {forKine && (
            <Badge tone={pending ? (strong ? 'danger' : 'warning') : 'neutral'} className="bg-white">
              {pending ? 'Pendiente de revisión' : alertStatusLabels[alert.status]}
            </Badge>
          )}
        </div>

        <p className="mt-2 leading-relaxed text-ink">{alertSentence(alert, viewer)}</p>

        {message.text && (
          <blockquote className="mt-3 rounded-xl border border-line bg-white p-3 leading-relaxed text-ink">
            <span className="block text-xs font-semibold text-ink-soft">{forKine ? 'Comentario del paciente' : 'Tu mensaje'}</span>
            {message.text}
          </blockquote>
        )}

        <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-xs text-ink-soft">
          <div>
            <dt className="font-semibold">Enviada</dt>
            <dd>{formatDateTime(message.sentAt)}</dd>
          </div>
          {alert.painLevel !== null && (
            <div>
              <dt className="font-semibold">Nivel de dolor</dt>
              <dd>
                {alert.painLevel}/{alert.painScaleMax}
              </dd>
            </div>
          )}
        </dl>

        {alert.urgent && !forKine && (
          <p role="note" className="mt-3 rounded-xl border border-danger-500/40 bg-white p-3 font-semibold leading-relaxed text-danger-700">
            {URGENT_ADVICE}
          </p>
        )}

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="inline-flex items-center gap-1 font-semibold text-ink-soft">
            <MessageSquareWarning className="size-3.5" aria-hidden="true" />
            Alerta enviada desde Progreso
          </span>
          {forKine ? (
            <Link to={paths.kine.alerta(alert.alertId)} className="font-semibold text-brand-700 underline underline-offset-2">
              Ver y registrar acciones
            </Link>
          ) : (
            <Link to={paths.paciente.progreso} className="font-semibold text-brand-700 underline underline-offset-2">
              Ver mi progreso
            </Link>
          )}
        </div>
        {message.senderRole === viewer && (
          <p className="mt-2 text-right text-xs text-ink-soft">
            <Delivery message={message} />
          </p>
        )}
      </article>
    </li>
  )
}

/** Conversación en orden cronológico, con separador por día y tres estilos: paciente, kinesiólogo y alerta automática. */
export function MessageList({ messages, viewer }: MessageListProps) {
  let lastDay = ''
  return (
    <ol className="flex flex-col gap-3" aria-label="Mensajes">
      {messages.map((message) => {
        const day = localDateOf(message.sentAt)
        const separator =
          day !== lastDay ? (
            <li key={`day-${message.id}`} className="flex justify-center py-1" aria-hidden="true">
              <span className="rounded-full bg-mint-50 px-3 py-1 text-xs font-semibold text-ink-soft">{formatChatDay(message.sentAt)}</span>
            </li>
          ) : null
        lastDay = day

        if (message.type === 'system_alert') {
          return [separator, <AlertMessage key={message.id} message={message} viewer={viewer} />]
        }

        const own = message.senderRole === viewer
        return [
          separator,
          <li key={message.id} className={cn('flex flex-col', own ? 'items-end' : 'items-start')} data-message-type={message.type}>
            {!own && <span className="mb-1 px-1 text-xs font-semibold text-ink-soft">{message.senderName}</span>}
            <div
              className={cn(
                'max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed',
                own ? 'rounded-br-md bg-brand-600 text-white' : 'rounded-bl-md border border-line bg-white text-ink',
              )}
            >
              {message.type === 'audio' && message.audio ? (
                <AudioPlayer src={message.audio.url} durationSeconds={message.audio.durationSeconds} tone={own ? 'own' : 'other'} />
              ) : (
                <p className="whitespace-pre-wrap break-words">{message.text}</p>
              )}
            </div>
            <p className="mt-1 flex items-center gap-2 px-1 text-xs text-ink-soft">
              <time dateTime={message.sentAt}>{formatTime(message.sentAt)}</time>
              {own && <Delivery message={message} />}
            </p>
          </li>,
        ]
      })}
    </ol>
  )
}
