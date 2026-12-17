import { Link } from 'react-router-dom'
import { Avatar } from '@/components/ui/Avatar'
import { ButtonLink } from '@/components/ui/ButtonLink'
import { formatClock, formatDaysFromToday, formatShortDate } from '@/lib/format'
import { paths } from '@/routes/paths'
import { affectedSideLabels } from '@/types/clinical'
import type { VideoDetail } from '@/types/video'
import { VideoStatusBadge } from './VideoStatusBadge'

/** Título, paciente y detalles del video, como bajo un reproductor de YouTube. */
export function VideoMeta({ detail }: { detail: VideoDetail }) {
  const { video, patient } = detail

  return (
    <section aria-labelledby="video-title" className="mt-4">
      <h1 id="video-title" className="text-xl font-bold tracking-tight text-brand-900 sm:text-2xl">
        {video.exerciseName}
      </h1>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <Link
          to={paths.kine.ficha(patient.id)}
          className="flex min-h-11 items-center gap-3 rounded-xl pr-2 hover:bg-mint-50"
        >
          <Avatar name={patient.fullName} />
          <span className="min-w-0">
            <span className="block text-sm font-bold text-brand-900">
              <span className="sr-only">Paciente: </span>
              {patient.fullName}
            </span>
            <span className="block text-xs text-ink-soft">{patient.diagnosis}</span>
          </span>
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <VideoStatusBadge status={video.status} />
          <ButtonLink to={paths.kine.ficha(patient.id)} variant="outline">
            Ver ficha
          </ButtonLink>
        </div>
      </div>

      <div className="mt-4 rounded-xl bg-mint-50 p-4 text-sm">
        <p className="font-semibold text-brand-900">
          Enviado el {formatShortDate(video.date)} · {formatDaysFromToday(video.date)} · Duración{' '}
          {formatClock(video.durationSeconds)}
        </p>
        <p className="mt-1 text-ink-soft">Hombro afectado: {affectedSideLabels[patient.affectedSide].toLowerCase()}</p>
        <p className="mt-3 text-xs font-bold uppercase tracking-widest text-leaf-700">Nota del paciente</p>
        <p className="mt-1 leading-relaxed text-ink">{video.patientNote ?? 'El paciente no dejó una nota con este video.'}</p>
      </div>
    </section>
  )
}
