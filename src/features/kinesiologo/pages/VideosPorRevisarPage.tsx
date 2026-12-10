import { useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { CircleCheck, SearchX, TriangleAlert, X } from 'lucide-react'
import { Avatar } from '@/components/ui/Avatar'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { SelectField } from '@/components/ui/SelectField'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/StateViews'
import { TextField } from '@/components/ui/TextField'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { cn } from '@/lib/cn'
import { formatDaysFromToday, isoToday } from '@/lib/format'
import { paths } from '@/routes/paths'
import { listVideos } from '@/services/videoService'
import type { VideoSummary } from '@/types/video'
import { AnalysisBadge } from '../components/video/AnalysisBadge'
import { VideoThumb } from '../components/video/VideoThumb'
import {
  applyQueueFilters,
  countByResult,
  DEFAULT_FILTERS,
  HIGH_PAIN_FROM,
  dateLabels,
  hasHighPain,
  isFiltering,
  resultLabels,
  sortLabels,
  type DateFilter,
  type QueueFilters,
  type ResultFilter,
  type SortKey,
} from '../video/queue'

const resultOrder: ResultFilter[] = ['todos', 'atencion', 'sin-analisis', 'esperado']

function VideoCard({ video }: { video: VideoSummary }) {
  return (
    <li>
      <Link
        to={paths.kine.video(video.id)}
        className="group flex h-full flex-col overflow-hidden rounded-2xl border border-line bg-white transition-colors hover:border-brand-600"
      >
        <VideoThumb poster={video.poster} durationSeconds={video.durationSeconds} className="rounded-none" />
        <span className="flex flex-1 flex-col gap-3 p-4">
          <span className="text-base font-bold leading-snug text-brand-900 group-hover:underline">{video.exerciseName}</span>
          <span className="flex items-center gap-2 text-sm text-ink">
            <Avatar name={video.patient.fullName} size="sm" />
            <span className="sr-only">Paciente: </span>
            {video.patient.fullName}
          </span>
          <span className="mt-auto flex flex-wrap items-center gap-2">
            {video.analysisOverall ? <AnalysisBadge overall={video.analysisOverall} /> : null}
            {hasHighPain(video) && (
              <Badge tone="warning" icon={TriangleAlert}>
                Dolor {video.pain}/10
              </Badge>
            )}
          </span>
          <span className="text-xs text-ink-soft">Enviado: {formatDaysFromToday(video.date).toLowerCase()}</span>
        </span>
      </Link>
    </li>
  )
}

function QueueSkeleton() {
  return (
    <div role="status" aria-label="Cargando videos" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {Array.from({ length: 6 }, (_, index) => (
        <Skeleton key={index} className="h-64" />
      ))}
    </div>
  )
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        'inline-flex min-h-10 items-center gap-2 rounded-full border px-4 text-sm font-semibold transition-colors',
        active ? 'border-brand-600 bg-brand-600 text-white' : 'border-line bg-white text-brand-900 hover:border-brand-600',
      )}
    >
      {children}
    </button>
  )
}

/** Cola de revisión: solo los videos que esperan al profesional. Por defecto, el que lleva más tiempo, arriba. */
export function VideosPorRevisarPage() {
  useDocumentTitle('Videos por revisar')
  const [filters, setFilters] = useState<QueueFilters>(DEFAULT_FILTERS)
  const query = useQuery({ queryKey: ['videos'], queryFn: listVideos })

  const today = isoToday()
  const data = query.data
  const pending = useMemo(() => data?.items.filter((v) => v.status === 'pendiente-revision') ?? [], [data])
  const visible = useMemo(() => applyQueueFilters(pending, filters, today), [pending, filters, today])
  const counts = useMemo(() => countByResult(pending, filters, today), [pending, filters, today])
  const filtering = isFiltering(filters)

  const update = (patch: Partial<QueueFilters>) => setFilters((current) => ({ ...current, ...patch }))

  return (
    <>
      <header className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight text-brand-900 sm:text-3xl">Videos por revisar</h1>
        <p className="mt-1 text-sm text-ink-soft">
          Revisa cómo hacen sus ejercicios tus pacientes y déjales tus indicaciones.
        </p>
      </header>

      {query.isError && !data ? (
        <ErrorState onRetry={() => void query.refetch()} />
      ) : !data ? (
        <QueueSkeleton />
      ) : pending.length === 0 ? (
        <EmptyState
          icon={CircleCheck}
          title="No tienes videos pendientes"
          description="Cuando un paciente envíe una grabación, aparecerá aquí para que la revises."
        />
      ) : (
        <>
          <section aria-label="Buscar y filtrar" className="mb-5 flex flex-col gap-4">
            <TextField
              label="Buscar"
              type="search"
              placeholder="Buscar por paciente o ejercicio..."
              value={filters.search}
              onChange={(event) => update({ search: event.target.value })}
              autoComplete="off"
              hint="Por ejemplo: «Diego Fuentes» o «Retracción escapular»."
            />

            <div role="group" aria-label="Resultado del análisis automático" className="flex flex-wrap gap-2">
              {resultOrder.map((id) => (
                <Chip key={id} active={filters.result === id} onClick={() => update({ result: id })}>
                  {resultLabels[id]}
                  <span className={cn('text-xs font-bold', filters.result === id ? 'text-white/90' : 'text-ink-soft')}>
                    {counts[id]}
                  </span>
                </Chip>
              ))}
              <Chip active={filters.highPain} onClick={() => update({ highPain: !filters.highPain })}>
                <TriangleAlert className="size-4" aria-hidden="true" />
                Dolor alto ({HIGH_PAIN_FROM}+)
              </Chip>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <SelectField
                label="Fecha de publicación"
                value={filters.published}
                onChange={(event) => update({ published: event.target.value as DateFilter })}
                options={(Object.keys(dateLabels) as DateFilter[]).map((value) => ({ value, label: dateLabels[value] }))}
              />
              <SelectField
                label="Ordenar por"
                value={filters.sort}
                onChange={(event) => update({ sort: event.target.value as SortKey })}
                options={(Object.keys(sortLabels) as SortKey[]).map((value) => ({ value, label: sortLabels[value] }))}
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <p role="status" aria-live="polite" className="text-sm font-semibold text-ink">
                {visible.length} {visible.length === 1 ? 'video por revisar' : 'videos por revisar'}
                {filtering && <span className="font-normal text-ink-soft"> de {pending.length}</span>}
              </p>
              {filtering && (
                <Button variant="ghost" onClick={() => setFilters({ ...DEFAULT_FILTERS, sort: filters.sort })}>
                  <X className="size-4" aria-hidden="true" />
                  Quitar filtros
                </Button>
              )}
            </div>
          </section>

          {visible.length === 0 ? (
            <EmptyState
              icon={SearchX}
              title="Ningún video coincide con tu búsqueda"
              description="Prueba con otro nombre o quita algún filtro."
            />
          ) : (
            <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {visible.map((video) => (
                <VideoCard key={video.id} video={video} />
              ))}
            </ul>
          )}
        </>
      )}
    </>
  )
}
