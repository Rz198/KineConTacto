import { useState, type RefObject } from 'react'
import { CircleAlert, Hourglass } from 'lucide-react'
import { cn } from '@/lib/cn'
import type { VideoItem } from '@/types/clinical'

const RATES = [0.25, 0.5, 1, 1.5] as const

interface VideoPlayerProps {
  video: VideoItem
  patientName: string
  videoRef: RefObject<HTMLVideoElement | null>
}

/** Reproductor del video de ejecución, con velocidad lenta para revisar la técnica. */
export function VideoPlayer({ video, patientName, videoRef }: VideoPlayerProps) {
  const [rate, setRate] = useState<number>(1)
  const [failed, setFailed] = useState(false)

  function changeRate(next: number) {
    setRate(next)
    if (videoRef.current) videoRef.current.playbackRate = next
  }

  if (video.status === 'procesando') {
    return (
      <div
        role="status"
        className="flex aspect-video flex-col items-center justify-center gap-3 rounded-2xl bg-brand-900 p-6 text-center text-white"
      >
        <Hourglass className="size-10 text-mint-100" aria-hidden="true" />
        <p className="text-lg font-bold">Estamos procesando este video</p>
        <p className="max-w-sm text-sm text-mint-100">Estará disponible para revisar en unos minutos.</p>
      </div>
    )
  }

  return (
    <div>
      <div className="overflow-hidden rounded-2xl bg-black">
        {failed ? (
          <div role="alert" className="flex aspect-video flex-col items-center justify-center gap-3 p-6 text-center text-white">
            <CircleAlert className="size-10" aria-hidden="true" />
            <p className="text-lg font-bold">No pudimos reproducir este video</p>
            <p className="max-w-sm text-sm text-mint-100">Recarga la página. Si el problema continúa, avísanos desde Soporte.</p>
          </div>
        ) : (
          <video
            ref={videoRef}
            className="aspect-video w-full"
            controls
            playsInline
            preload="metadata"
            poster={video.poster}
            src={video.src}
            aria-label={`${video.exerciseName}, video enviado por ${patientName}`}
            onError={() => setFailed(true)}
          >
            Tu navegador no puede reproducir este video.
          </video>
        )}
      </div>

      {!failed && (
        <div role="group" aria-label="Velocidad de reproducción" className="mt-3 flex flex-wrap items-center gap-2">
          <span className="text-sm font-semibold text-ink-soft">Velocidad</span>
          {RATES.map((option) => (
            <button
              key={option}
              type="button"
              aria-pressed={rate === option}
              onClick={() => changeRate(option)}
              className={cn(
                'min-h-11 min-w-14 rounded-full border px-3 text-sm font-semibold transition-colors',
                rate === option
                  ? 'border-brand-600 bg-brand-600 text-white'
                  : 'border-line bg-white text-brand-900 hover:border-brand-600 hover:bg-mint-50',
              )}
            >
              {option === 1 ? 'Normal' : `${option}×`}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
