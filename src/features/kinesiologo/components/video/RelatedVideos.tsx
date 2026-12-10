import { Link } from 'react-router-dom'
import { formatDaysFromToday } from '@/lib/format'
import { paths } from '@/routes/paths'
import type { VideoSummary } from '@/types/video'
import { VideoStatusBadge } from './VideoStatusBadge'
import { VideoThumb } from './VideoThumb'

interface RelatedVideosProps {
  patientName: string
  videos: VideoSummary[]
  /** Se conserva el origen (ficha o cola) al pasar de un video a otro. */
  linkState?: unknown
}

/** Otros videos del mismo paciente, en la columna lateral. */
export function RelatedVideos({ patientName, videos, linkState }: RelatedVideosProps) {
  return (
    <section aria-labelledby="related-title">
      <h2 id="related-title" className="text-base font-bold text-brand-900">
        Otros videos de {patientName}
      </h2>
      {videos.length === 0 ? (
        <p className="mt-3 text-sm text-ink-soft">Este paciente no ha enviado otros videos.</p>
      ) : (
        <ul className="mt-3 flex flex-col gap-3">
          {videos.map((video) => (
            <li key={video.id}>
              <Link
                to={paths.kine.video(video.id)}
                state={linkState}
                className="flex gap-3 rounded-xl p-1.5 hover:bg-mint-50"
              >
                <VideoThumb poster={video.poster} durationSeconds={video.durationSeconds} className="w-36 shrink-0" />
                <span className="flex min-w-0 flex-col items-start gap-1">
                  <span className="text-sm font-bold leading-snug text-brand-900">{video.exerciseName}</span>
                  <span className="text-xs text-ink-soft">{formatDaysFromToday(video.date)}</span>
                  <VideoStatusBadge status={video.status} />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
