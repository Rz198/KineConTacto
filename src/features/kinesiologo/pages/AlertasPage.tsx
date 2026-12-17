import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { BellOff, BellRing, CircleCheck, Clock3, HeartPulse } from 'lucide-react'
import { Avatar } from '@/components/ui/Avatar'
import { Badge } from '@/components/ui/Badge'
import { Alert } from '@/components/ui/Alert'
import { ButtonLink } from '@/components/ui/ButtonLink'
import { Card } from '@/components/ui/Card'
import { SelectField } from '@/components/ui/SelectField'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/StateViews'
import { TextField } from '@/components/ui/TextField'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { cn } from '@/lib/cn'
import { formatDateTime, formatDayMonth, formatShortDate } from '@/lib/format'
import { ABANDON_AFTER_DAYS, ESCALATE_AFTER_DAYS, REMINDER_DAYS } from '@/lib/followUp'
import { paths } from '@/routes/paths'
import { listAlerts, listReminders } from '@/services/alertService'
import { alertGroupTypes, alertTypeLabels, isUrgentAlert, type AlertFilters, type AlertGroup, type AlertStatusFilter, type ClinicalAlert, type FollowUpReminder } from '@/types/alert'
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
  const urgent = isUrgentAlert(alert)
  return (
    <li>
      <article
        className={cn(
          'flex flex-col gap-3 rounded-2xl border border-line border-l-4 bg-white p-4 sm:flex-row sm:items-center',
          alert.status === 'pending' && urgent ? 'border-l-danger-700' : alert.status === 'pending' ? 'border-l-warn-300' : 'border-l-transparent',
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
            {urgent && (
              <Badge tone="danger" icon={HeartPulse}>
                Urgente: dolor alto
              </Badge>
            )}
            {alert.followUp === null && !urgent && <AlertSeverityBadge severity={alert.severity} />}
            <AlertStatusBadge status={alert.status} />
          </div>
          <p className="line-clamp-2 text-sm text-ink">{alert.summary}</p>
          <p className="text-xs text-ink-soft">
            <span>Generada: {formatDateTime(alert.createdAt)}</span>
            <span aria-hidden="true"> · </span>
            <span>Período evaluado: {period(alert)}</span>
            {alert.followUp && (
              <>
                {alert.followUp.daysInactive !== null && (
                  <>
                    <span aria-hidden="true"> · </span>
                    <span>Sin actividad: {alert.followUp.daysInactive} días</span>
                  </>
                )}
                <span aria-hidden="true"> · </span>
                <span>
                  Recordatorios al paciente: {alert.followUp.remindersSent}
                  {alert.followUp.lastReminderAt && ` (último: ${formatDateTime(alert.followUp.lastReminderAt)})`}
                </span>
              </>
            )}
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

const groupLabels: Record<AlertGroup, string> = { clinicas: 'Clínicas', seguimiento: 'Seguimiento' }

function ReminderStatus({ reminder }: { reminder: FollowUpReminder }) {
  if (reminder.respondedAt) {
    return (
      <Badge tone="success" icon={CircleCheck}>
        Retomó el {formatShortDate(reminder.respondedAt.slice(0, 10))}
      </Badge>
    )
  }
  return reminder.caseOpen ? (
    <Badge tone="info" icon={BellRing}>
      Sin respuesta: caso abierto
    </Badge>
  ) : (
    <Badge tone="warning" icon={Clock3}>
      Esperando respuesta
    </Badge>
  )
}

/** Lo que el sistema ya hizo solo: recordatorios al paciente, sin ningún aviso para el kinesiólogo. */
function RemindersPanel() {
  const query = useQuery({ queryKey: alertKeys.reminders, queryFn: listReminders, staleTime: 0 })
  const reminders = query.data ?? []
  return (
    <details className="group rounded-2xl border border-line bg-white p-4">
      <summary className="flex min-h-10 cursor-pointer list-none items-center justify-between gap-3 font-bold text-brand-900">
        <span>Recordatorios automáticos enviados{query.data ? ` (${reminders.length})` : ''}</span>
        <span className="text-xs font-semibold text-ink-soft group-open:hidden">Ver</span>
        <span className="hidden text-xs font-semibold text-ink-soft group-open:inline">Ocultar</span>
      </summary>
      <p className="mt-2 text-sm text-ink-soft">
        El sistema avisa solo al paciente: el primer recordatorio a los {REMINDER_DAYS[0]} días sin actividad y el segundo a los {REMINDER_DAYS[1]}. Tú recibes un caso únicamente si no
        responde. Últimos 14 días.
      </p>
      {query.isPending ? (
        <Skeleton className="mt-3 h-16" />
      ) : query.isError ? (
        <p className="mt-3 text-sm text-danger-700">No pudimos cargar los recordatorios.</p>
      ) : reminders.length === 0 ? (
        <p className="mt-3 text-sm text-ink-soft">Todavía no se envió ningún recordatorio.</p>
      ) : (
        <ul className="mt-3 flex flex-col divide-y divide-line">
          {reminders.map((reminder) => (
            <li key={reminder.id} className="flex flex-col gap-1 py-2 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-ink">{reminder.patientName}</p>
                <p className="text-xs text-ink-soft">
                  Enviado el {formatDateTime(reminder.sentAt)} · {reminder.daysInactive} días sin actividad · {reminder.channel}
                </p>
              </div>
              <ReminderStatus reminder={reminder} />
            </li>
          ))}
        </ul>
      )}
    </details>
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

/**
 * Dos bandejas. «Clínicas»: lo que el paciente escribió o reportó, con el dolor alto arriba y destacado.
 * «Seguimiento»: un resumen con un caso por paciente que no respondió a los recordatorios automáticos.
 * Para resolver, posponer o escalar hay que registrar el motivo; todo queda en el historial.
 */
export function AlertasPage() {
  useDocumentTitle('Alertas y seguimiento')
  const [group, setGroup] = useState<AlertGroup>('clinicas')
  const [status, setStatus] = useState<AlertStatusFilter>('abiertas')
  const [type, setType] = useState<AlertType | 'todos'>('todos')
  const [search, setSearch] = useState('')
  const debounced = useDebouncedValue(search, 250)
  const filters = useMemo<AlertFilters>(() => ({ group, status, type, search: debounced }), [group, status, type, debounced])
  const summary = useAlertSummary()
  const query = useQuery({ queryKey: alertKeys.list(filters), queryFn: () => listAlerts(filters), staleTime: 0 })
  const urgent = (query.data ?? []).filter(isUrgentAlert)
  const others = (query.data ?? []).filter((alert) => !isUrgentAlert(alert))
  const pendingOthers = Math.max(0, (summary.data?.pending ?? 0) - (summary.data?.pendingHigh ?? 0))
  const tabCounts: Record<AlertGroup, number | undefined> = { clinicas: summary.data?.pending, seguimiento: summary.data?.followUpOpen }

  function selectGroup(next: AlertGroup) {
    setGroup(next)
    setType('todos')
  }

  return (
    <div className="flex flex-col gap-6">
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-brand-900">Alertas y seguimiento</h1>
        <p className="mt-1 text-sm text-ink-soft">
          Lo urgente (dolor alto) va primero. La inactividad la maneja el sistema con el paciente y solo te llega si no responde. Para resolver, posponer o escalar debes registrar
          el motivo; todo queda en el historial.
        </p>
      </header>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Urgentes sin abrir (dolor alto)" value={summary.data?.pendingHigh} highlight />
        <Stat label="Consultas y reportes por revisar" value={summary.data ? pendingOthers : undefined} />
        <Stat label="Casos de seguimiento abiertos" value={summary.data?.followUpOpen} />
        <Stat label="Pacientes con recordatorio, esperando respuesta" value={summary.data?.remindersAwaiting} />
      </div>

      <div role="group" aria-label="Bandeja" className="flex flex-wrap gap-2">
        {(Object.keys(groupLabels) as AlertGroup[]).map((id) => (
          <button
            key={id}
            type="button"
            aria-pressed={group === id}
            onClick={() => selectGroup(id)}
            className={cn(
              'min-h-11 rounded-xl border px-5 text-sm font-bold transition-colors',
              group === id ? 'border-brand-600 bg-brand-600 text-white' : 'border-line bg-white text-brand-900 hover:border-brand-600',
            )}
          >
            {groupLabels[id]}
            {tabCounts[id] !== undefined && <span className="ml-2 tabular-nums">({tabCounts[id]})</span>}
          </button>
        ))}
      </div>

      {group === 'seguimiento' && (
        <>
          <Alert tone="info" title="Resumen de seguimiento">
            Aquí solo aparece un caso por paciente. Si un paciente pasa {ESCALATE_AFTER_DAYS} días sin actividad (después de dos recordatorios automáticos), o omite 3 sesiones
            seguidas, se abre el caso; a los {ABANDON_AFTER_DAYS} días pasa a «riesgo de abandono». El caso se actualiza solo y se cierra solo cuando el paciente vuelve a entrenar.
          </Alert>
          <RemindersPanel />
        </>
      )}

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
            label="Tipo"
            value={type}
            onChange={(e) => setType(e.target.value as AlertType | 'todos')}
            options={[{ value: 'todos', label: 'Todos los tipos' }, ...alertGroupTypes[group].map((t) => ({ value: t, label: alertTypeLabels[t] }))]}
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
        <EmptyState
          icon={BellOff}
          title={group === 'seguimiento' ? 'No hay casos de seguimiento con estos filtros' : 'No hay alertas con estos filtros'}
          description={
            group === 'seguimiento'
              ? 'Cuando un paciente no responda a los recordatorios automáticos, aparecerá aquí.'
              : 'Cuando un paciente envíe una consulta o registre un dolor alto, aparecerá aquí.'
          }
        />
      ) : (
        <>
          <p className="text-sm text-ink-soft" role="status">
            {query.data.length} {query.data.length === 1 ? (group === 'seguimiento' ? 'caso' : 'alerta') : group === 'seguimiento' ? 'casos' : 'alertas'}
          </p>
          {urgent.length > 0 && (
            <section aria-labelledby="urgentes" className="flex flex-col gap-3">
              <h2 id="urgentes" className="flex items-center gap-2 text-base font-bold text-danger-700">
                <HeartPulse className="size-5" aria-hidden="true" />
                Atender hoy: dolor alto ({urgent.length})
              </h2>
              <ul className="flex flex-col gap-3">
                {urgent.map((alert) => (
                  <AlertRow key={alert.id} alert={alert} />
                ))}
              </ul>
            </section>
          )}
          {others.length > 0 && (
            <section aria-labelledby="resto" className="flex flex-col gap-3">
              {urgent.length > 0 && (
                <h2 id="resto" className="text-base font-bold text-brand-900">
                  {group === 'clinicas' ? 'Consultas y reportes' : 'Casos'} ({others.length})
                </h2>
              )}
              <ul className="flex flex-col gap-3">
                {others.map((alert) => (
                  <AlertRow key={alert.id} alert={alert} />
                ))}
              </ul>
            </section>
          )}
        </>
      )}
    </div>
  )
}
