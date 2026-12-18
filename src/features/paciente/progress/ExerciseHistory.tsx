import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, Clock, Play, Plus, Video } from 'lucide-react'
import { Badge } from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import { formatClock, formatShortDate } from '@/lib/format'
import { paths } from '@/routes/paths'
import type { ExerciseHistoryEntry, HistoryVideo } from '@/types/progress'

const linkSoft =
  'inline-flex h-9 items-center gap-1.5 rounded-lg border border-line bg-white px-3 text-xs font-semibold text-brand-700 hover:border-brand-600 hover:bg-mint-50'

function VideoBadge({ video }: { video: HistoryVideo }) {
  switch (video.state) {
    case 'revisado':
      return (
        <Badge tone="success" icon={Check}>
          Revisado por tu kinesiólogo
        </Badge>
      )
    case 'nueva-grabacion':
      return (
        <Badge tone="warning" icon={Clock}>
          Tu kinesiólogo pidió grabar de nuevo
        </Badge>
      )
    default:
      return (
        <Badge tone="info" icon={Video}>
          Video enviado
        </Badge>
      )
  }
}

function Entry({ entry }: { entry: ExerciseHistoryEntry }) {
  const [open, setOpen] = useState(false)
  const { video } = entry
  const playerId = `video-${entry.id}`
  const retarget = entry.routineExerciseId ? paths.paciente.ejercicio(entry.routineExerciseId) : paths.paciente.rutina

  return (
    <li className="rounded-xl border border-line bg-white p-3">
      <div className="flex gap-3">
        <div className="relative flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-gradient-to-b from-mint-50 to-mint-100 text-brand-600">
          {video ? (
            <img src={video.poster} alt="" loading="lazy" className="size-full object-cover" />
          ) : (
            <Check className="size-6" aria-hidden="true" />
          )}
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <div className="min-w-0">
            <p className="font-semibold leading-snug text-brand-900">{entry.exerciseName}</p>
            <p className="mt-0.5 text-xs text-ink-soft">
              {formatShortDate(entry.date)}
              {entry.sets !== null && ` · ${entry.sets} ${entry.sets === 1 ? 'serie' : 'series'}`}
              {video && video.durationSeconds > 0 && ` · video de ${formatClock(video.durationSeconds)}`}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {video ? (
              <>
                <VideoBadge video={video} />
                <button
                  type="button"
                  aria-expanded={open}
                  aria-controls={playerId}
                  onClick={() => setOpen((value) => !value)}
                  className={linkSoft}
                >
                  <Play className="size-3.5" aria-hidden="true" />
                  {open ? 'Ocultar video' : 'Ver mi video'}
                </button>
                {video.state === 'nueva-grabacion' && (
                  <Link to={retarget} className={linkSoft}>
                    <Video className="size-3.5" aria-hidden="true" />
                    Grabar de nuevo
                  </Link>
                )}
              </>
            ) : (
              <>
                <Badge tone="neutral">Sin video</Badge>
                {entry.routineExerciseId && (
                  <Link
                    to={retarget}
                    className={linkSoft}
                    aria-label={`Agregar video de ${entry.exerciseName}`}
                  >
                    <Plus className="size-3.5" aria-hidden="true" />
                    Agregar video
                  </Link>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      {video && open && (
        <video
          id={playerId}
          src={video.src}
          poster={video.poster}
          controls
          playsInline
          preload="metadata"
          aria-label={`Tu video de ${entry.exerciseName}`}
          className="mt-3 aspect-video w-full rounded-xl bg-black"
        />
      )}
    </li>
  )
}

/** Los ejercicios que el paciente ya hizo, con el video que envió de cada uno (si lo envió). Va al final del progreso. */
export function ExerciseHistory({ entries }: { entries: ExerciseHistoryEntry[] }) {
  return (
    <Card role="region" aria-labelledby="historial-ejercicios">
      <h2 id="historial-ejercicios" className="mb-3 text-base font-bold text-brand-900">
        Historial de ejercicios <span className="font-semibold text-ink-soft">({entries.length})</span>
      </h2>
      {entries.length === 0 ? (
        <p className="rounded-xl border border-dashed border-line p-4 text-sm text-ink-soft">
          Aquí verás los ejercicios que completes, con los videos que envíes a tu kinesiólogo.
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {entries.map((entry) => (
            <Entry key={entry.id} entry={entry} />
          ))}
        </ul>
      )}
    </Card>
  )
}
