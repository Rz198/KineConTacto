import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Activity, CalendarCheck, Play, Repeat } from 'lucide-react'
import { Badge } from '@/components/ui/Badge'
import { GoalList } from '@/components/clinical/GoalList'
import { Card } from '@/components/ui/Card'
import { MetricCard } from '@/components/ui/MetricCard'
import { ProgressBar, ProgressRing } from '@/components/ui/Progress'
import { ErrorState, Skeleton } from '@/components/ui/StateViews'
import { useAuthStore } from '@/features/auth/authStore'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { formatDaysFromToday, formatLongDate, formatShortDate, getFirstName } from '@/lib/format'
import { getPainLevel } from '@/lib/pain'
import { paths } from '@/routes/paths'
import { getTreatmentSummary } from '@/services/treatmentService'
import type { TreatmentSummary } from '@/types/treatment'

function percent(done: number, total: number): number {
  return total > 0 ? (done / total) * 100 : 0
}

function InicioSkeleton() {
  return (
    <div role="status" aria-label="Cargando tu progreso" className="flex flex-col gap-4">
      <Skeleton className="h-60" />
      <Skeleton className="h-32" />
      <div className="grid grid-cols-1 gap-4 min-[420px]:grid-cols-2">
        <Skeleton className="h-36" />
        <Skeleton className="h-36" />
      </div>
      <Skeleton className="h-64" />
    </div>
  )
}

function Summary({ data }: { data: TreatmentSummary }) {
  const planProgress = percent(data.completedSessions, data.totalSessions)
  const weeklyProgress = percent(data.weeklyDone, data.weeklyPrescribed)
  const pain = data.lastPain ? getPainLevel(data.lastPain.value) : null

  return (
    <div className="flex flex-col gap-4">
      {/* Avance del plan */}
      <Card className="p-6">
        <p className="text-xs font-bold uppercase tracking-widest text-leaf-700">Tu plan terapéutico</p>
        <h2 className="mt-1 text-xl font-bold tracking-tight text-brand-900">{data.planName}</h2>
        <p className="mt-1 text-sm text-ink-soft">
          Con {data.therapistName} · desde el {formatShortDate(data.startDate)}
        </p>

        <div className="mt-5 flex items-center gap-5">
          <ProgressRing value={planProgress} label="de tu plan" />
          <div className="min-w-0">
            <p className="text-2xl font-bold text-brand-900">
              {data.completedSessions} de {data.totalSessions}
            </p>
            <p className="text-sm text-ink-soft">sesiones completadas</p>
            <p className="mt-2 text-sm text-ink-soft">
              {data.frequencyPerWeek} sesiones por semana indicadas por tu kinesiólogo/a.
            </p>
          </div>
        </div>

        <Link
          to={paths.paciente.rutina}
          className="mt-6 inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-brand-600 px-5 text-base font-semibold text-white hover:bg-brand-700 sm:w-auto"
        >
          <Play className="size-4" aria-hidden="true" />
          Ir a mi rutina de hoy
        </Link>
      </Card>

      {/* Cumplimiento de la semana */}
      <MetricCard
        icon={Repeat}
        label="Esta semana"
        value={
          <>
            {data.weeklyDone} de {data.weeklyPrescribed}
            <span className="ml-2 text-base font-semibold text-ink-soft">sesiones</span>
          </>
        }
      >
        <ProgressBar label="Cumplimiento semanal" value={weeklyProgress} className="mt-1" />
      </MetricCard>

      <div className="grid grid-cols-1 gap-4 min-[420px]:grid-cols-2">
        {/* Último dolor registrado (EVA) */}
        <MetricCard
          icon={Activity}
          label="Último dolor (EVA)"
          value={
            data.lastPain ? (
              <>
                {data.lastPain.value}
                <span className="text-base font-semibold text-ink-soft">/10</span>
              </>
            ) : (
              '—'
            )
          }
          caption={
            data.lastPain
              ? `Registrado: ${formatDaysFromToday(data.lastPain.date).toLowerCase()}`
              : 'Aún no registras dolor'
          }
        >
          {pain && (
            <div>
              <Badge tone={pain.tone} icon={pain.icon}>
                {pain.label}
              </Badge>
            </div>
          )}
        </MetricCard>

        {/* Próxima revisión */}
        <MetricCard
          icon={CalendarCheck}
          label="Próxima revisión"
          value={formatDaysFromToday(data.nextReviewDate)}
          caption={formatShortDate(data.nextReviewDate)}
        />
      </div>

      <GoalList goals={data.goals} eyebrow="Plan terapéutico" title="Metas de tu plan" />
    </div>
  )
}

/** Inicio del paciente: avance de su plan terapéutico y métricas clave (sin chat). */
export function InicioPage() {
  useDocumentTitle('Inicio')
  const user = useAuthStore((state) => state.user)

  const query = useQuery({ queryKey: ['treatment-summary'], queryFn: getTreatmentSummary })

  return (
    <>
      <div className="mb-6">
        <p className="text-sm text-ink-soft">{formatLongDate()}</p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight text-brand-900">
          Hola, {user ? getFirstName(user.name) : ''}
        </h1>
        <p className="mt-2 text-base text-ink-soft">Así va tu recuperación. Un paso a la vez.</p>
      </div>

      {query.isPending && <InicioSkeleton />}
      {query.isError && <ErrorState onRetry={() => void query.refetch()} />}
      {query.data && <Summary data={query.data} />}
    </>
  )
}
