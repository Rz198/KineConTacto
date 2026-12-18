import { Link } from 'react-router-dom'
import { Clock, Dumbbell, Play } from 'lucide-react'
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

function Row({ exercise }: { exercise: HomeExercise }) {
  return (
    <li className="flex gap-3 rounded-xl border border-line bg-white p-3">
      <Thumb exercise={exercise} />
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="min-w-0">
          <p className="font-semibold leading-snug text-brand-900">{exercise.name}</p>
          <p className="mt-0.5 text-xs text-ink-soft">
            {exercise.sets} {exercise.sets === 1 ? 'serie' : 'series'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="warning" icon={Clock}>
            Pendiente
          </Badge>
          {exercise.routineExerciseId && (
            <Link to={paths.paciente.ejercicio(exercise.routineExerciseId)} className={linkSoft}>
              <Play className="size-3.5" aria-hidden="true" />
              Comenzar
            </Link>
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
  /** Nombre de la fase vigente; se agrega al título de la tarjeta. */
  phaseName: string | null
}

/** Los ejercicios que faltan por hacer del plan de la fase vigente. Los ya hechos están en el historial. */
export function HomeExerciseList({ exercises, phaseName }: HomeExerciseListProps) {
  return (
    <ExerciseCard
      id="ej-pendientes"
      title={`Ejercicios pendientes${phaseName ? ` · ${phaseName}` : ''}`}
      items={exercises.filter((e) => !e.done)}
      empty="No tienes ejercicios pendientes aquí. ¡Buen trabajo!"
    />
  )
}
