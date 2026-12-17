import { useEffect, type ReactNode } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, MessageCircle, UserRound } from 'lucide-react'
import { Alert } from '@/components/ui/Alert'
import { ButtonLink } from '@/components/ui/ButtonLink'
import { Card, SectionHeading } from '@/components/ui/Card'
import { ErrorState, Skeleton } from '@/components/ui/StateViews'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { formatDateTime, formatDayMonth, formatShortDate } from '@/lib/format'
import { paths } from '@/routes/paths'
import { getAlert, openAlert } from '@/services/alertService'
import type { ClinicalAlert } from '@/types/alert'
import { AlertActionForm } from '../alerts/AlertActionForm'
import { AlertSeverityBadge, AlertStatusBadge, AlertTypeBadge } from '../alerts/AlertBadges'
import { AlertTimeline } from '../alerts/AlertTimeline'
import { alertKeys } from '../alerts/hooks'

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-xs font-semibold text-ink-soft">{label}</dt>
      <dd className="mt-0.5 text-sm text-ink">{children}</dd>
    </div>
  )
}

function Detail({ alert }: { alert: ClinicalAlert }) {
  const queryClient = useQueryClient()
  const key = alertKeys.detail(alert.id)

  function refresh(updated: ClinicalAlert) {
    queryClient.setQueryData(key, updated)
    void queryClient.invalidateQueries({ queryKey: ['alerts'] })
    void queryClient.invalidateQueries({ queryKey: ['chat'] })
  }

  // Abrir la alerta la pasa de «pendiente» a «revisada» y queda registrado.
  const open = useMutation({ mutationFn: () => openAlert(alert.id), onSuccess: refresh })
  useEffect(() => {
    if (alert.status === 'pending') open.mutate()
    // Solo al entrar en esta alerta.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [alert.id])

  const fromProgress = alert.source === 'progress_screen'
  const closed = alert.status === 'resolved'

  return (
    <div className="flex flex-col gap-6">
      <div>
        <Link to={paths.kine.alertas} className="inline-flex items-center gap-1 text-sm font-semibold text-brand-700 hover:underline">
          <ArrowLeft className="size-4" aria-hidden="true" />
          Volver a alertas
        </Link>
        <h1 className="mt-3 text-2xl font-bold tracking-tight text-brand-900">{alert.patientName}</h1>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <AlertTypeBadge type={alert.type} />
          <AlertSeverityBadge severity={alert.severity} />
          <AlertStatusBadge status={alert.status} />
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <div className="flex flex-col gap-6">
          <Card>
            <SectionHeading title="Qué pasó" />
            <dl className="grid grid-cols-2 gap-4">
              <Fact label="Generada">{formatDateTime(alert.createdAt)}</Fact>
              <Fact label="Período evaluado">
                {alert.periodStart === alert.periodEnd ? formatShortDate(alert.periodEnd) : `${formatDayMonth(alert.periodStart)} – ${formatDayMonth(alert.periodEnd)}`}
              </Fact>
              <Fact label="Origen">{fromProgress ? 'Enviada por el paciente desde Progreso' : 'Generada por las reglas del sistema'}</Fact>
              {alert.painLevel !== null && <Fact label="Nivel de dolor">{alert.painLevel}/10</Fact>}
              {alert.relatedExerciseName && <Fact label="Ejercicio relacionado">{alert.relatedExerciseName}</Fact>}
              {alert.followUp?.daysInactive != null && <Fact label="Días sin actividad">{alert.followUp.daysInactive}</Fact>}
              {alert.followUp && alert.followUp.missedStreak > 0 && <Fact label="Sesiones omitidas seguidas">{alert.followUp.missedStreak}</Fact>}
              {alert.followUp && (
                <Fact label="Recordatorios automáticos al paciente">
                  {alert.followUp.remindersSent === 0
                    ? 'Ninguno'
                    : `${alert.followUp.remindersSent}${alert.followUp.lastReminderAt ? ` (último: ${formatDateTime(alert.followUp.lastReminderAt)})` : ''}`}
                </Fact>
              )}
              <Fact label="Última actualización">{formatDateTime(alert.updatedAt)}</Fact>
              {alert.status === 'postponed' && alert.postponedUntil && <Fact label="Pospuesta hasta">{formatShortDate(alert.postponedUntil)}</Fact>}
            </dl>
            <blockquote className="mt-4 rounded-xl border border-line bg-canvas p-3 text-sm leading-relaxed text-ink">
              <span className="block text-xs font-semibold text-ink-soft">{fromProgress ? 'Comentario del paciente' : 'Detalle'}</span>
              {alert.summary}
            </blockquote>
            <div className="mt-4 flex flex-wrap gap-3">
              <ButtonLink to={paths.kine.chatCon(alert.chatId)} variant="outline">
                <MessageCircle className="size-4" aria-hidden="true" />
                Abrir chat
              </ButtonLink>
              <ButtonLink to={paths.kine.ficha(alert.patientId)} variant="ghost">
                <UserRound className="size-4" aria-hidden="true" />
                Ver ficha
              </ButtonLink>
            </div>
          </Card>

          <Card>
            <SectionHeading title="Registro de acciones" />
            <AlertTimeline actions={alert.actions} />
          </Card>
        </div>

        <Card className="self-start">
          <SectionHeading title={closed ? 'Alerta resuelta' : 'Registrar una acción'} />
          {closed ? (
            <Alert tone="success">
              {alert.actions[alert.actions.length - 1]?.kind === 'cierre-automatico'
                ? 'Este caso se cerró solo porque el paciente retomó su actividad. Su registro queda como historial y no se modifica.'
                : 'Esta alerta está resuelta. Su registro queda como historial y no se modifica.'}
            </Alert>
          ) : (
            <AlertActionForm alert={alert} onRegistered={refresh} />
          )}
        </Card>
      </div>
    </div>
  )
}

export function AlertaDetallePage() {
  const { alertId = '' } = useParams()
  useDocumentTitle('Alerta')
  const query = useQuery({ queryKey: alertKeys.detail(alertId), queryFn: () => getAlert(alertId), staleTime: 0 })

  if (query.isPending) return <Skeleton className="h-96" />
  if (query.isError) {
    return <ErrorState title="No encontramos esta alerta" message="Puede que no exista o que no sea de uno de tus pacientes." onRetry={() => void query.refetch()} />
  }
  return <Detail key={query.data.id} alert={query.data} />
}
