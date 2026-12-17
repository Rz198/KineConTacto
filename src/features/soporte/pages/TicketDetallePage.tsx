import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft } from 'lucide-react'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Card, SectionHeading } from '@/components/ui/Card'
import { ErrorState, Skeleton } from '@/components/ui/StateViews'
import { TextArea } from '@/components/ui/TextArea'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { formatDateTime } from '@/lib/format'
import { addTicketComment, getTicket, markTicketSeen } from '@/services/ticketService'
import { roleLabels, type Role } from '@/types'
import { ticketCategoryLabels, type SupportTicket } from '@/types/ticket'
import { ticketKeys } from '../hooks'
import { supportPaths } from '../supportPaths'
import { TicketPriorityBadge, TicketStatusBadge } from '../TicketBadges'
import { TicketProgress } from '../TicketProgress'
import { TicketTimeline } from '../TicketTimeline'
import { COMMENT_MAX, validateComment } from '../validation'

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-xs font-semibold text-ink-soft">{label}</dt>
      <dd className="mt-0.5 text-sm text-ink">{children}</dd>
    </div>
  )
}

function CommentForm({ ticket, onSaved }: { ticket: SupportTicket; onSaved: (updated: SupportTicket) => void }) {
  const [text, setText] = useState('')
  const [error, setError] = useState<string | undefined>()
  const ref = useRef<HTMLTextAreaElement>(null)
  const mutation = useMutation({
    mutationFn: (value: string) => addTicketComment(ticket.id, value),
    onSuccess: (updated) => {
      setText('')
      onSaved(updated)
    },
  })

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        const problem = validateComment(text)
        setError(problem)
        if (problem) {
          ref.current?.focus()
          return
        }
        mutation.mutate(text)
      }}
      className="flex flex-col gap-3"
    >
      <TextArea
        ref={ref}
        label="Agregar información"
        value={text}
        onChange={(event) => setText(event.target.value)}
        error={error}
        rows={3}
        maxLength={COMMENT_MAX}
        hint="Por ejemplo, si el problema vuelve a ocurrir o algo más que notaste."
      />
      {mutation.isError && (
        <Alert tone="danger" title="No pudimos guardar el comentario">
          {mutation.error instanceof Error ? mutation.error.message : 'Inténtalo de nuevo.'}
        </Alert>
      )}
      <div className="flex justify-end">
        <Button type="submit" variant="soft" loading={mutation.isPending}>
          Enviar comentario
        </Button>
      </div>
    </form>
  )
}

function Detail({ ticket, role }: { ticket: SupportTicket; role: Role }) {
  const queryClient = useQueryClient()
  const location = useLocation()
  const justSent = (location.state as { sent?: boolean } | null)?.sent === true
  const paths = supportPaths(role)
  useDocumentTitle(`${ticket.id} · Soporte`)

  // Abrir el ticket apaga las novedades pendientes.
  useEffect(() => {
    if (!ticket.hasUpdate) return
    void markTicketSeen(ticket.id).then(() => queryClient.invalidateQueries({ queryKey: ticketKeys.summary }))
    // Solo al entrar en este ticket.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ticket.id])

  function refresh(updated: SupportTicket) {
    queryClient.setQueryData(ticketKeys.detail(ticket.id), updated)
    void queryClient.invalidateQueries({ queryKey: ['tickets', 'list'] })
    void queryClient.invalidateQueries({ queryKey: ticketKeys.summary })
  }

  const closed = ticket.status === 'cerrado'

  return (
    <div className="flex flex-col gap-6">
      <div>
        <Link to={paths.list} className="inline-flex items-center gap-1 text-sm font-semibold text-brand-700 hover:underline">
          <ArrowLeft className="size-4" aria-hidden="true" />
          Volver a soporte
        </Link>
        <p className="mt-3 text-sm font-bold text-ink-soft">{ticket.id}</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-brand-900">{ticket.subject}</h1>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <TicketStatusBadge status={ticket.status} />
          <TicketPriorityBadge priority={ticket.priority} />
        </div>
      </div>

      {justSent && (
        <Alert tone="success" title="Reporte enviado">
          Lo recibió el equipo de soporte. Aquí verás cuándo lo asignen, cómo avanza y su resolución.
        </Alert>
      )}

      <Card>
        <SectionHeading title="Avance" />
        <TicketProgress status={ticket.status} />
      </Card>

      {closed && ticket.resolution && (
        <Card className="border-leaf-300 bg-leaf-50">
          <SectionHeading title="Resolución" />
          <p className="whitespace-pre-wrap text-sm leading-relaxed text-ink">{ticket.resolution}</p>
          <p className="mt-3 text-xs text-ink-soft">
            Cerrado por {ticket.assigneeName ?? 'soporte'} el {ticket.closedAt ? formatDateTime(ticket.closedAt) : ''}.
          </p>
        </Card>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="flex flex-col gap-6">
          <Card>
            <SectionHeading title="El reporte" />
            <dl className="grid grid-cols-2 gap-4">
              <Fact label="Solicitante">
                {ticket.requesterName} · {roleLabels[ticket.requesterRole]}
              </Fact>
              <Fact label="Categoría">{ticketCategoryLabels[ticket.category]}</Fact>
              <Fact label="Prioridad">
                <TicketPriorityBadge priority={ticket.priority} />
              </Fact>
              <Fact label="Estado">
                <TicketStatusBadge status={ticket.status} />
              </Fact>
              <Fact label="Responsable">{ticket.assigneeName ?? 'Sin asignar todavía'}</Fact>
              <Fact label="Fecha de envío">{formatDateTime(ticket.createdAt)}</Fact>
              <Fact label="Última actualización">{formatDateTime(ticket.updatedAt)}</Fact>
              {ticket.closedAt && <Fact label="Fecha de cierre">{formatDateTime(ticket.closedAt)}</Fact>}
            </dl>
            <blockquote className="mt-4 rounded-xl border border-line bg-canvas p-3 text-sm leading-relaxed text-ink">
              <span className="block text-xs font-semibold text-ink-soft">Descripción</span>
              <span className="whitespace-pre-wrap">{ticket.description}</span>
            </blockquote>
          </Card>

          {!closed ? (
            <Card>
              <SectionHeading title="¿Quieres agregar algo?" />
              <CommentForm ticket={ticket} onSaved={refresh} />
            </Card>
          ) : (
            <Alert tone="info">
              Este ticket está cerrado y su registro no se modifica. Si el problema continúa, escribe un{' '}
              <Link to={paths.nuevo} className="font-semibold underline underline-offset-2">
                reporte nuevo
              </Link>
              .
            </Alert>
          )}
        </div>

        <Card className="self-start">
          <SectionHeading title="Historial" />
          <TicketTimeline events={ticket.events} />
        </Card>
      </div>
    </div>
  )
}

export function TicketDetallePage({ role }: { role: Role }) {
  const { ticketId = '' } = useParams()
  const query = useQuery({ queryKey: ticketKeys.detail(ticketId), queryFn: () => getTicket(ticketId), staleTime: 0 })

  if (query.isPending) return <Skeleton className="h-96" />
  if (query.isError) {
    return <ErrorState title="No encontramos este ticket" message="Puede que no exista o que no sea tuyo." onRetry={() => void query.refetch()} />
  }
  return <Detail key={query.data.id} ticket={query.data} role={role} />
}
