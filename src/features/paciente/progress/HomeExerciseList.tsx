import { Link } from 'react-router-dom'
import { Check, Clock, Dumbbell, Plus, Play, Video } from 'lucide-react'
import { Badge } from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import { paths } from '@/routes/paths'
import type { HomeExercise } from '@/types/progress'

const linkSoft =
  'inline-flex h-9 items-center gap-1.5 rounded-lg border border-line bg-white px-3 text-xs font-semibold text-brand-700 hover:border-brand-600 hover:bg-mint-50'

function Thumb({ exercise }: { exercise: HomeExercise }) {
  return (
    <div className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-gradient-to-b from-mint-50 to-mint-100 text-brand-600">
      {exercise.poster ? (
        <img src={exercise.poster} alt="" loading="lazy" className="size-full object-cover" />
      ) : (
        <Dumbbell className="size-6" aria-hidden="true" />
      )}
    </div>
  )
}

function VideoAction({ exercise }: { exercise: HomeExercise }) {
  const target = exercise.routineExerciseId ? paths.paciente.ejercicio(exercise.routineExerciseId) : paths.paciente.rutina
  switch (exercise.video) {
    case 'enviado':
      return (
        <Badge tone="info" icon={Video}>
          Video enviado
        </Badge>
      )
    case 'revisado':
      return (
        <Badge tone="success" icon={Check}>
          Revisado
        </Badge>
      )
    case 'nueva-grabacion':
      return (
        <Link to={target} className={linkSoft}>
          <Video className="size-3.5" aria-hidden="true" />
          Grabar de nuevo
        </Link>
      )
    default:
      return (
        <Link to={target} className={linkSoft} aria-label={`Agregar video de ${exercise.name}`}>
          <Plus className="size-3.5" aria-hidden="true" />
          Agregar video
        </Link>
      )
  }
}

function Row({ exercise }: { exercise: HomeExercise }) {
  return (
    <li className="flex gap-3 rounded-xl border border-line bg-white p-3">
      <Thumb exercise={exercise} />
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="min-w-0">
          <p className="font-semibold leading-snug text-brand-900">{exercise.name}</p>
          <p className="mt-0.5 text-xs text-ink-soft">
            Sesión {exercise.sessionNumber} · {exercise.sets} {exercise.sets === 1 ? 'serie' : 'series'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {exercise.done ? (
            <>
              <Badge tone="success" icon={Check}>
                Realizado
              </Badge>
              <VideoAction exercise={exercise} />
            </>
          ) : (
            <>
              <Badge tone="warning" icon={Clock}>
                Pendiente
              </Badge>
              {exercise.routineExerciseId && (
                <Link to={paths.paciente.ejercicio(exercise.routineExerciseId)} className={linkSoft}>
                  <Play className="size-3.5" aria-hidden="true" />
                  Comenzar
                </Link>
              )}
            </>
          )}
        </div>
      </div>
    </li>
  )
}

function ExerciseCard({ id, title, items, empty }: { id: string; title: string; items: HomeExercise[]; empty: string }) {
  return (
    <Card role="region" aria-labelledby={id}>
      <h2 id={id} className="mb-3 text-base font-bold text-brand-900">
        {title} <span className="font-semibold text-ink-soft">({items.length})</span>
      </h2>
      {items.length === 0 ? (
        <p className="rounded-xl border border-dashed border-line p-4 text-sm text-ink-soft">{empty}</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {items.map((exercise) => (
            <Row key={exercise.id} exercise={exercise} />
          ))}
        </ul>
      )}
    </Card>
  )
}

interface HomeExerciseListProps {
  exercises: HomeExercise[]
  /** Sesión elegida en la grilla; null = todas. */
  sessionNumber: number | null
}

/** Dos tarjetas, «Ejercicios completados» y «Ejercicios pendientes», filtradas por la sesión elegida. */
export function HomeExerciseList({ exercises, sessionNumber }: HomeExerciseListProps) {
  const visible = sessionNumber === null ? exercises : exercises.filter((e) => e.sessionNumber === sessionNumber)
  const suffix = sessionNumber === null ? '' : ` · Sesión ${sessionNumber}`
  return (
    <div className="flex flex-col gap-4" aria-live="polite">
      {sessionNumber !== null && visible.length === 0 && (
        <p className="rounded-xl bg-white p-4 text-sm text-ink-soft">En esta sesión no hay ejercicios para hacer en casa.</p>
      )}
      {(sessionNumber === null || visible.length > 0) && (
        <>
          <ExerciseCard
            id="ej-completados"
            title={`Ejercicios completados${suffix}`}
            items={visible.filter((e) => e.done)}
            empty="Aún no completas ejercicios de esta parte del plan."
          />
          <ExerciseCard
            id="ej-pendientes"
            title={`Ejercicios pendientes${suffix}`}
            items={visible.filter((e) => !e.done)}
            empty="No tienes ejercicios pendientes aquí. ¡Buen trabajo!"
          />
        </>
      )}
    </div>
  )
}
