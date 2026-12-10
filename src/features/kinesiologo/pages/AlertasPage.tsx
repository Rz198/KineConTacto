import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { BellOff } from 'lucide-react'
import { Avatar } from '@/components/ui/Avatar'
import { ButtonLink } from '@/components/ui/ButtonLink'
import { Card } from '@/components/ui/Card'
import { SelectField } from '@/components/ui/SelectField'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/StateViews'
import { TextField } from '@/components/ui/TextField'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { cn } from '@/lib/cn'
import { formatDateTime, formatDayMonth, formatShortDate } from '@/lib/format'
import { paths } from '@/routes/paths'
import { listAlerts } from '@/services/alertService'
import { alertTypeLabels, type AlertFilters, type AlertStatusFilter, type ClinicalAlert } from '@/types/alert'
import type { AlertType } from '@/types/chat'
import { AlertSeverityBadge, AlertStatusBadge, AlertTypeBadge } from '../alerts/AlertBadges'
import { alertKeys, useAlertSummary } from '../alerts/hooks'

const statusFilters: { id: AlertStatusFilter; label: string }[] = [
  { id: 'abiertas', label: 'Abiertas' },
  { id: 'pending', label: 'Pendientes' },
  { id: 'postponed', label: 'Pospuestas' },
  { id: 'escalated', label: 'Escaladas' },
  { id: 'resolved', label: 'Resueltas' },
  { id: 'todas', label: 'Todas' },
]

function period(alert: ClinicalAlert): string {
  return alert.periodStart === alert.periodEnd ? formatShortDate(alert.periodEnd) : `${formatDayMonth(alert.periodStart)} – ${formatDayMonth(alert.periodEnd)}`
}

function AlertRow({ alert }: { alert: ClinicalAlert }) {
  const open = alert.status !== 'resolved'
  return (
    <li>
      <article
        className={cn(
          'flex flex-col gap-3 rounded-2xl border border-line border-l-4 bg-white p-4 sm:flex-row sm:items-center',
          alert.status === 'pending' && alert.severity === 'alta' ? 'border-l-danger-700' : alert.status === 'pending' ? 'border-l-warn-300' : 'border-l-transparent',
        )}
      >
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <div className="flex items-center gap-2">
            <Avatar name={alert.patientName} size="sm" />
            <Link to={paths.kine.alerta(alert.id)} className="truncate font-bold text-brand-900 hover:underline">
              {alert.patientName}
            </Link>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <AlertTypeBadge type={alert.type} />
            <AlertSeverityBadge severity={alert.severity} />
            <AlertStatusBadge status={alert.status} />
          </div>
          <p className="line-clamp-2 text-sm text-ink">{alert.summary}</p>
          <p className="text-xs text-ink-soft">
            <span>Generada: {formatDateTime(alert.createdAt)}</span>
            <span aria-hidden="true"> · </span>
            <span>Período evaluado: {period(alert)}</span>
            {alert.painLevel !== null && (
              <>
                <span aria-hidden="true"> · </span>
                <span>Dolor {alert.painLevel}/10</span>
              </>
            )}
            {alert.status === 'postponed' && alert.postponedUntil && (
              <>
                <span aria-hidden="true"> · </span>
                <span>Pospuesta hasta el {formatShortDate(alert.postponedUntil)}</span>
              </>
            )}
          </p>
        </div>
        <ButtonLink to={paths.kine.alerta(alert.id)} variant={open ? 'outline' : 'ghost'} className="shrink-0">
          {open ? 'Revisar' : 'Ver registro'}
          <span className="sr-only"> alerta de {alert.patientName}</span>
        </ButtonLink>
      </article>
    </li>
  )
}

function Stat({ label, value, highlight = false }: { label: string; value: number | undefined; highlight?: boolean }) {
  return (
    <Card className="p-4">
      <p className={cn('text-2xl font-bold tabular-nums', highlight && (value ?? 0) > 0 ? 'text-danger-700' : 'text-brand-900')}>{value ?? '–'}</p>
      <p className="mt-1 text-xs font-semibold text-ink-soft">{label}</p>
    </Card>
  )
}

/** Bandeja de alertas: paciente, tipo de riesgo, fecha y período evaluado. Cada una se abre para documentarla y cerrarla con motivo. */
export function AlertasPage() {
  useDocumentTitle('Alertas y seguimiento')
  const [status, setStatus] = useState<AlertStatusFilter>('abiertas')
  const [type, setType] = useState<AlertType | 'todos'>('todos')
  const [search, setSearch] = useState('')
  const debounced = useDebouncedValue(search, 250)
  const filters = useMemo<AlertFilters>(() => ({ status, type, search: debounced }), [status, type, debounced])
  const summary = useAlertSummary()
  const query = useQuery({ queryKey: alertKeys.list(filters), queryFn: () => listAlerts(filters), staleTime: 0 })

  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-brand-900">Alertas y seguimiento</h1>
        <p className="mt-1 text-sm text-ink-soft">
          Lo que necesita tu atención. Para resolver, posponer o escalar una alerta debes registrar el motivo; todo queda en el historial.
        </p>
      </header>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Pendientes de revisión" value={summary.data?.pending} />
        <Stat label="Prioridad alta sin abrir" value={summary.data?.pendingHigh} highlight />
        <Stat label="Pospuestas" value={summary.data?.postponed} />
        <Stat label="Escaladas" value={summary.data?.escalated} />
      </div>

      <div className="flex flex-col gap-4 rounded-2xl border border-line bg-white p-4">
        <div role="group" aria-label="Estado de las alertas" className="flex flex-wrap gap-2">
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
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField label="Buscar paciente" type="search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Nombre del paciente…" />
          <SelectField
            label="Tipo de riesgo"
            value={type}
            onChange={(e) => setType(e.target.value as AlertType | 'todos')}
            options={[{ value: 'todos', label: 'Todos los tipos' }, ...(Object.keys(alertTypeLabels) as AlertType[]).map((t) => ({ value: t, label: alertTypeLabels[t] }))]}
          />
        </div>
      </div>

      {query.isPending ? (
        <div className="flex flex-col gap-3" role="status" aria-label="Cargando alertas">
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
        </div>
      ) : query.isError ? (
        <ErrorState title="No pudimos cargar las alertas" onRetry={() => void query.refetch()} />
      ) : query.data.length === 0 ? (
        <EmptyState icon={BellOff} title="No hay alertas con estos filtros" description="Cuando un paciente envíe una consulta o el sistema detecte un riesgo, aparecerá aquí." />
      ) : (
        <>
          <p className="text-sm text-ink-soft" role="status">
            {query.data.length} {query.data.length === 1 ? 'alerta' : 'alertas'}
          </p>
          <ul className="flex flex-col gap-3">
            {query.data.map((alert) => (
              <AlertRow key={alert.id} alert={alert} />
            ))}
          </ul>
        </>
      )}
    </div>
  )
}
