import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Card } from '@/components/ui/Card'
import { ErrorState, Skeleton } from '@/components/ui/StateViews'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { isoToday } from '@/lib/format'
import { getProgressOverview, setPlannedDay } from '@/services/progressService'
import type { ConsultationKind, ProgressOverview } from '@/types/progress'
import { progresoGeneral } from '../progress/calculations'
import { ConsultDialog } from '../progress/ConsultDialog'
import { HomeExerciseList } from '../progress/HomeExerciseList'
import { OverallProgress } from '../progress/OverallProgress'
import { SessionsGrid } from '../progress/SessionsGrid'
import { TherapistCard } from '../progress/TherapistCard'
import { WeeklyAdherence } from '../progress/WeeklyAdherence'

const QUERY_KEY = ['progress'] as const

function ProgresoSkeleton() {
  return (
    <div role="status" aria-label="Cargando tu progreso" className="flex flex-col gap-4">
      <Skeleton className="h-16" />
      <Skeleton className="h-40" />
      <Skeleton className="h-72" />
      <Skeleton className="h-64" />
    </div>
  )
}

function ProgressView({ data }: { data: ProgressOverview }) {
  const queryClient = useQueryClient()
  const today = isoToday()
  const [selectedSession, setSelectedSession] = useState<number | null>(null)
  const [consult, setConsult] = useState<{ open: boolean; kind: ConsultationKind }>({ open: false, kind: 'duda' })

  const inPersonDone = data.sessions.filter((s) => s.status === 'completada').length
  const homeDone = data.homeExercises.filter((e) => e.done).length
  const general = useMemo(
    () =>
      progresoGeneral({
        sesionesPresencialesHechas: inPersonDone,
        sesionesPresencialesTotal: data.sessions.length,
        ejerciciosCasaHechos: homeDone,
        ejerciciosCasaTotal: data.homeExercises.length,
      }),
    [inPersonDone, homeDone, data.sessions.length, data.homeExercises.length],
  )

  // Marcar un día planeado se ve al instante; si falla, se vuelve al estado anterior.
  const planned = useMutation({
    mutationFn: ({ date, value }: { date: string; value: boolean }) => setPlannedDay(date, value),
    onMutate: async ({ date, value }) => {
      await queryClient.cancelQueries({ queryKey: QUERY_KEY })
      const previous = queryClient.getQueryData<ProgressOverview>(QUERY_KEY)
      if (previous) {
        const dates = new Set(previous.currentWeek.plannedDates)
        if (value) dates.add(date)
        else dates.delete(date)
        queryClient.setQueryData<ProgressOverview>(QUERY_KEY, {
          ...previous,
          currentWeek: { ...previous.currentWeek, plannedDates: [...dates].sort() },
        })
      }
      return { previous }
    },
    onError: (_error, _vars, context) => {
      if (context?.previous) queryClient.setQueryData(QUERY_KEY, context.previous)
    },
  })

  const pendingSessions = data.sessions.length - inPersonDone

  return (
    <div className="flex flex-col gap-4">
      <header>
        <h1 className="text-2xl font-bold tracking-tight text-brand-900">Mi progreso</h1>
      </header>

      <OverallProgress
        progress={general}
        inPersonDone={inPersonDone}
        inPersonTotal={data.sessions.length}
        homeDone={homeDone}
        homeTotal={data.homeExercises.length}
      />

      <WeeklyAdherence
        week={data.currentWeek}
        today={today}
        lastClosedWeek={data.history[0] ?? null}
        onTogglePlanned={(date, value) => planned.mutate({ date, value })}
        onConsult={() => setConsult({ open: true, kind: 'dolor' })}
      />

      <TherapistCard
        therapistName={data.therapistName}
        nextSession={data.nextSession}
        feedback={data.lastFeedback}
        onConsult={() => setConsult({ open: true, kind: 'duda' })}
      />

      <Card className="flex flex-col gap-4">
        <div>
          <p className="font-bold text-brand-900">{data.planName}</p>
          <p className="mt-1 text-sm text-ink-soft">
            {data.therapistName} · {inPersonDone} {inPersonDone === 1 ? 'sesión completada' : 'sesiones completadas'} ·{' '}
            {pendingSessions} {pendingSessions === 1 ? 'pendiente' : 'pendientes'}
          </p>
        </div>
        <SessionsGrid sessions={data.sessions} selected={selectedSession} onSelect={setSelectedSession} />
      </Card>

      <HomeExerciseList exercises={data.homeExercises} sessionNumber={selectedSession} />

      <ConsultDialog
        open={consult.open}
        initialKind={consult.kind}
        therapistName={data.therapistName}
        exercises={data.homeExercises.filter((e) => e.routineExerciseId !== null).map((e) => e.name)}
        onClose={() => setConsult((c) => ({ ...c, open: false }))}
      />
    </div>
  )
}

export function ProgresoPage() {
  useDocumentTitle('Mi progreso')
  const query = useQuery({ queryKey: QUERY_KEY, queryFn: getProgressOverview })

  if (query.isPending) return <ProgresoSkeleton />
  if (query.isError) {
    return (
      <ErrorState
        title="No pudimos cargar tu progreso"
        message="Revisa tu conexión e inténtalo de nuevo."
        onRetry={() => void query.refetch()}
      />
    )
  }
  return <ProgressView data={query.data} />
}
