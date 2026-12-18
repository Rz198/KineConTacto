import { useCallback, useRef } from 'react'
import { Link, useLocation, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, VideoOff } from 'lucide-react'
import { Alert } from '@/components/ui/Alert'
import { ButtonLink } from '@/components/ui/ButtonLink'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/StateViews'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { useAuthStore } from '@/features/auth/authStore'
import { paths } from '@/routes/paths'
import { ApiError } from '@/services/http'
import { addVideoComment, getVideo, reviewVideo } from '@/services/videoService'
import type { NewVideoComment, VideoReviewInput } from '@/types/video'
import { AnalysisCard } from '../components/video/AnalysisCard'
import { RelatedVideos } from '../components/video/RelatedVideos'
import { ReviewPanel } from '../components/video/ReviewPanel'
import { VideoComments } from '../components/video/VideoComments'
import { VideoMeta } from '../components/video/VideoMeta'
import { VideoPlayer } from '../components/video/VideoPlayer'

/** Estado de navegación: permite volver a la ficha cuando el video se abrió desde allí. */
interface VideoLocationState {
  from?: 'ficha'
}

function readLocationState(state: unknown): VideoLocationState {
  if (typeof state === 'object' && state !== null && 'from' in state && state.from === 'ficha') return { from: 'ficha' }
  return {}
}

function VideoSkeleton() {
  return (
    <div role="status" aria-label="Cargando el video" className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_24rem]">
      <div className="flex flex-col gap-4">
        <Skeleton className="aspect-video" />
        <Skeleton className="h-8 w-2/3" />
        <Skeleton className="h-12" />
        <Skeleton className="h-28" />
      </div>
      <div className="flex flex-col gap-3">
        <Skeleton className="h-20" />
        <Skeleton className="h-20" />
      </div>
    </div>
  )
}

/** Revisión de un video de ejecución: reproductor, ejercicio, paciente y comentarios. */
export function RevisionVideoPage() {
  const { videoId = '' } = useParams()
  const location = useLocation()
  const queryClient = useQueryClient()
  const user = useAuthStore((state) => state.user)
  const videoRef = useRef<HTMLVideoElement>(null)
  const locationState = readLocationState(location.state)

  const query = useQuery({
    queryKey: ['video', videoId],
    queryFn: () => getVideo(videoId),
    enabled: videoId !== '',
  })
  const detail = query.data

  useDocumentTitle(detail ? `${detail.video.exerciseName} · ${detail.patient.fullName}` : 'Revisión de video')

  const commentMutation = useMutation({
    mutationFn: (input: NewVideoComment) => addVideoComment(videoId, input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['video', videoId] }),
  })

  const reviewMutation = useMutation({
    mutationFn: (input: VideoReviewInput) => reviewVideo(videoId, input),
    // Se actualiza todo lo que muestra este video: su pantalla, la cola y la ficha del paciente.
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: ['video', videoId] }),
        queryClient.invalidateQueries({ queryKey: ['videos'] }),
        queryClient.invalidateQueries({ queryKey: ['patient-record'] }),
      ]),
  })

  const getCurrentTime = useCallback(() => videoRef.current?.currentTime ?? 0, [])

  const seek = useCallback((seconds: number) => {
    const element = videoRef.current
    if (!element) return
    element.currentTime = seconds
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    element.scrollIntoView({ block: 'center', behavior: reduceMotion ? 'auto' : 'smooth' })
    void element.play().catch(() => undefined)
  }, [])

  if (query.isError && !detail) {
    const notFound = query.error instanceof ApiError && query.error.status === 404
    return notFound ? (
      <EmptyState
        icon={VideoOff}
        title="No encontramos este video"
        description="Puede que el enlace esté incompleto o que el video no sea de tus pacientes."
        action={<ButtonLink to={paths.kine.videos}>Ir a videos por revisar</ButtonLink>}
      />
    ) : (
      <ErrorState onRetry={() => void query.refetch()} />
    )
  }

  if (!detail) return <VideoSkeleton />

  const { video, patient } = detail
  const backTo =
    locationState.from === 'ficha'
      ? { to: `${paths.kine.ficha(patient.id)}?tab=videos`, label: `Volver a la ficha de ${patient.fullName}` }
      : { to: paths.kine.videos, label: 'Volver a videos por revisar' }

  return (
    <>
      <Link
        to={backTo.to}
        className="mb-4 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-brand-700 underline-offset-4 hover:underline"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        {backTo.label}
      </Link>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_24rem]">
        <div className="min-w-0">
          <VideoPlayer key={video.id} video={video} patientName={patient.fullName} videoRef={videoRef} />
          <VideoMeta detail={detail} />
          {detail.analysis && <AnalysisCard analysis={detail.analysis} onSeek={seek} />}
          {video.withoutAnalysis && (
            <Alert tone="info" title="Sin análisis automático" className="mt-4">
              Es una grabación de respaldo de un ejercicio sin seguimiento por cámara: no se midió el movimiento ni se
              contaron repeticiones. Revisa la ejecución en el video.
            </Alert>
          )}
          <div className="mt-4">
            <ReviewPanel
              status={video.status}
              patientName={patient.fullName}
              nextPending={detail.nextPending}
              onReview={(input) => reviewMutation.mutateAsync(input)}
            />
          </div>
          <VideoComments
            comments={detail.comments}
            authorName={user?.name ?? 'Tú'}
            canTimestamp={video.status !== 'procesando'}
            getCurrentTime={getCurrentTime}
            onSeek={seek}
            onSubmit={async (input) => {
              await commentMutation.mutateAsync(input)
            }}
          />
        </div>

        <aside aria-label="Más videos del paciente" className="min-w-0">
          <RelatedVideos patientName={patient.fullName} videos={detail.related} linkState={location.state} />
        </aside>
      </div>
    </>
  )
}
