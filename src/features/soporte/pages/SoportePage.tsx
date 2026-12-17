import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { LifeBuoy, Plus, Sparkles } from 'lucide-react'
import { Badge } from '@/components/ui/Badge'
import { ButtonLink } from '@/components/ui/ButtonLink'
import { SelectField } from '@/components/ui/SelectField'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/StateViews'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { cn } from '@/lib/cn'
import { formatDateTime } from '@/lib/format'
import { listTickets } from '@/services/ticketService'
import type { Role } from '@/types'
import { ticketCategoryLabels, type SupportTicket, type TicketCategory, type TicketStatusFilter } from '@/types/ticket'
import { ticketKeys } from '../hooks'
import { supportPaths } from '../supportPaths'
import { TicketPriorityBadge, TicketStatusBadge } from '../TicketBadges'

const statusFilters: { id: TicketStatusFilter; label: string }[] = [
  { id: 'abiertos', label: 'Sin cerrar' },
  { id: 'abierto', label: 'Abiertos' },
  { id: 'en-proceso', label: 'En proceso' },
  { id: 'cerrado', label: 'Cerrados' },
  { id: 'todos', label: 'Todos' },
]

function TicketRow({ ticket, role }: { ticket: SupportTicket; role: Role }) {
  const to = supportPaths(role).ticket(ticket.id)
  return (
    <li>
      <article
        className={cn(
          'flex flex-col gap-3 rounded-2xl border border-line border-l-4 bg-white p-4 sm:flex-row sm:items-center',
          ticket.hasUpdate ? 'border-l-brand-600' : 'border-l-transparent',
        )}
      >
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <div className="flex flex-wrap items-center gap-2 text-xs text-ink-soft">
            <span className="font-bold text-brand-900">{ticket.id}</span>
            <span aria-hidden="true">·</span>
            <span>{ticketCategoryLabels[ticket.category]}</span>
            {ticket.hasUpdate && (
              <Badge tone="info" icon={Sparkles}>
                Novedad de soporte
              </Badge>
            )}
          </div>
          <Link to={to} className="font-bold text-brand-900 hover:underline">
            {ticket.subject}
          </Link>
          <div className="flex flex-wrap items-center gap-2">
            <TicketStatusBadge status={ticket.status} />
            <TicketPriorityBadge priority={ticket.priority} />
          </div>
          <p className="text-xs text-ink-soft">
            <span>Responsable: {ticket.assigneeName ?? 'Sin asignar'}</span>
            <span aria-hidden="true"> · </span>
            <span>Enviado: {formatDateTime(ticket.createdAt)}</span>
            {ticket.closedAt && (
              <>
                <span aria-hidden="true"> · </span>
                <span>Cerrado: {formatDateTime(ticket.closedAt)}</span>
              </>
            )}
          </p>
        </div>
        <ButtonLink to={to} variant={ticket.status === 'cerrado' ? 'ghost' : 'outline'} className="shrink-0">
          {ticket.status === 'cerrado' ? 'Ver resolución' : 'Ver avance'}
          <span className="sr-only"> del ticket {ticket.id}</span>
        </ButtonLink>
      </article>
    </li>
  )
}

/** Mis reportes de soporte: lista con su estado, responsable y fecha, y acceso para escribir uno nuevo. */
export function SoportePage({ role }: { role: Role }) {
  useDocumentTitle('Soporte')
  const [status, setStatus] = useState<TicketStatusFilter>('abiertos')
  const [category, setCategory] = useState<TicketCategory | 'todas'>('todas')
  const filters = { status, category }
  const query = useQuery({ queryKey: ticketKeys.list(filters), queryFn: () => listTickets(filters), staleTime: 0 })
  const paths = supportPaths(role)

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-brand-900">Soporte</h1>
          <p className="mt-1 max-w-xl text-sm text-ink-soft">
            ¿Algo no funciona como esperabas? Cuéntanos y sigue aquí el avance de tu reporte hasta que soporte lo cierre con una resolución.
          </p>
        </div>
        <ButtonLink to={paths.nuevo}>
          <Plus className="size-4" aria-hidden="true" />
          Nuevo reporte
        </ButtonLink>
      </header>

      <div className="flex flex-col gap-4 rounded-2xl border border-line bg-white p-4">
        <div role="group" aria-label="Estado de los reportes" className="flex flex-wrap gap-2">
          {statusFilters.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={status === item.id}
              onClick={() => setStatus(item.id)}
              className={cn(
                'min-h-10 rounded-full border px-4 text-sm font-semibold transition-colors',
                status === item.id ? 'border-brand-600 bg-mint-50 text-brand-700' : 'border-line bg-white text-ink-soft hover:border-brand-600',
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
        <SelectField
          label="Categoría"
          value={category}
          onChange={(event) => setCategory(event.target.value as TicketCategory | 'todas')}
          options={[{ value: 'todas', label: 'Todas las categorías' }, ...(Object.keys(ticketCategoryLabels) as TicketCategory[]).map((c) => ({ value: c, label: ticketCategoryLabels[c] }))]}
          className="sm:max-w-sm"
        />
      </div>

      {query.isPending ? (
        <div className="flex flex-col gap-3" role="status" aria-label="Cargando tus reportes">
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
        </div>
      ) : query.isError ? (
        <ErrorState title="No pudimos cargar tus reportes" onRetry={() => void query.refetch()} />
      ) : query.data.length === 0 ? (
        <EmptyState
          icon={LifeBuoy}
          title={status === 'abiertos' && category === 'todas' ? 'No tienes reportes abiertos' : 'No hay reportes con estos filtros'}
          description="Si algo falla en la aplicación, escribe un reporte y lo verá el equipo de soporte."
          action={
            <ButtonLink to={paths.nuevo} variant="soft">
              Escribir un reporte
            </ButtonLink>
          }
        />
      ) : (
        <>
          <p className="text-sm text-ink-soft" role="status">
            {query.data.length} {query.data.length === 1 ? 'reporte' : 'reportes'}
          </p>
          <ul className="flex flex-col gap-3">
            {query.data.map((ticket) => (
              <TicketRow key={ticket.id} ticket={ticket} role={role} />
            ))}
          </ul>
        </>
      )}
    </div>
  )
}
