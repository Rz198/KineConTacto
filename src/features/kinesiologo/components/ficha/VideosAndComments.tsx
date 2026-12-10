import { Link } from 'react-router-dom'
import { ChevronRight, MessageSquareText, Video } from 'lucide-react'
import { Card, SectionHeading } from '@/components/ui/Card'
import { formatShortDate } from '@/lib/format'
import { paths } from '@/routes/paths'
import type { ClinicalComment, VideoItem } from '@/types/clinical'
import { AnalysisBadge } from '../video/AnalysisBadge'
import { VideoStatusBadge } from '../video/VideoStatusBadge'

/** Videos de ejecución enviados por el paciente; cada uno se abre en su pantalla de revisión. */
export function VideosCard({ videos }: { videos: VideoItem[] }) {
  return (
    <Card>
      <SectionHeading eyebrow="Evidencias" title="Videos de ejecución" />
      {videos.length === 0 ? (
        <p className="text-sm text-ink-soft">Este paciente aún no ha enviado videos.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {videos.map((video) => (
            <li key={video.id}>
              <Link
                to={paths.kine.video(video.id)}
                state={{ from: 'ficha' }}
                className="flex flex-wrap items-center gap-3 rounded-xl border border-line p-3 transition-colors hover:border-brand-600 hover:bg-mint-50"
              >
                <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-mint-50 text-brand-600">
                  <Video className="size-5" aria-hidden="true" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-bold text-brand-900">{video.exerciseName}</span>
                  <span className="block text-xs text-ink-soft">Enviado el {formatShortDate(video.date)}</span>
                </span>
                {video.analysisOverall && <AnalysisBadge overall={video.analysisOverall} />}
                <VideoStatusBadge status={video.status} />
                <ChevronRight className="size-4 shrink-0 text-ink-soft" aria-hidden="true" />
                <span className="sr-only">Abrir video</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}

/** Comentarios e indicaciones que el profesional ha enviado al paciente. */
export function CommentsCard({ comments }: { comments: ClinicalComment[] }) {
  return (
    <Card>
      <SectionHeading eyebrow="Comunicación clínica" title="Comentarios e indicaciones" />
      {comments.length === 0 ? (
        <p className="text-sm text-ink-soft">Aún no hay comentarios para este paciente.</p>
      ) : (
        <ul className="flex flex-col gap-4">
          {comments.map((comment) => (
            <li key={comment.id} className="flex gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-mint-50 text-brand-600">
                <MessageSquareText className="size-5" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <p className="text-xs text-ink-soft">
                  {comment.author} · {formatShortDate(comment.date)}
                </p>
                <p className="mt-1 text-sm leading-relaxed text-ink">{comment.text}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
