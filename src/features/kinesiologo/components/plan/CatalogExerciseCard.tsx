import { Check, Film, Library, Lock, Plus, Play, Sparkles, Video } from 'lucide-react'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { exerciseCategoryLabels, exerciseIntensityLabels, type CatalogExercise } from '@/types/plan'
import { isExerciseId } from '@/features/vision/exercises'
import { ExerciseFigure } from './ExerciseFigure'

interface CatalogExerciseCardProps {
  exercise: CatalogExercise
  added: boolean
  onAdd: (exercise: CatalogExercise) => void
  onShowDemo: (exercise: CatalogExercise) => void
}

/** Tarjeta de un ejercicio del catálogo: imagen (o video de referencia), descripción y botón para agregarlo al plan. */
export function CatalogExerciseCard({ exercise, added, onAdd, onShowDemo }: CatalogExerciseCardProps) {
  const { demoVideo, recommendation } = exercise

  const media = (
    <div className="relative aspect-[16/10] w-full overflow-hidden bg-gradient-to-b from-mint-50 to-mint-100">
      {demoVideo?.poster ? (
        <img src={demoVideo.poster} alt="" className="size-full object-cover" />
      ) : isExerciseId(exercise.id) ? (
        <ExerciseFigure exerciseId={exercise.id} className="size-full" />
      ) : (
        <span className="flex size-full items-center justify-center text-brand-600">
          <Film className="size-12" aria-hidden="true" />
        </span>
      )}
      {demoVideo && (
        <span className="absolute inset-0 flex items-center justify-center bg-brand-900/25">
          <span className="flex size-12 items-center justify-center rounded-full bg-white/95 text-brand-700 shadow">
            <Play className="size-5 translate-x-px fill-current" aria-hidden="true" />
          </span>
        </span>
      )}
    </div>
  )

  return (
    <li className="flex flex-col overflow-hidden rounded-2xl border border-line bg-white">
      {demoVideo ? (
        <button
          type="button"
          onClick={() => onShowDemo(exercise)}
          // Atajo para el ratón: el botón "Ver demostración" de abajo es el que usan teclado y lector de pantalla.
          tabIndex={-1}
          aria-hidden="true"
          className="block w-full text-left"
        >
          {media}
        </button>
      ) : (
        media
      )}

      <div className="flex flex-1 flex-col p-4">
        <div className="flex flex-wrap items-center gap-2">
          {recommendation && (
            <Badge tone="success" icon={Sparkles}>
              Recomendado
            </Badge>
          )}
          <Badge>{exerciseCategoryLabels[exercise.category]}</Badge>
          {exercise.intensity && <Badge>{exerciseIntensityLabels[exercise.intensity]}</Badge>}
          {exercise.origin === 'propio' && (
            <Badge tone="info" icon={exercise.visibility === 'privado' ? Lock : Library}>
              {exercise.visibility === 'privado' ? 'Solo este paciente' : 'Mi biblioteca'}
            </Badge>
          )}
          {!exercise.supportsAiTracking && <Badge icon={Film}>Sin análisis</Badge>}
        </div>

        <h4 className="mt-3 text-lg font-bold leading-snug tracking-tight text-brand-900">{exercise.name}</h4>
        <p className="mt-1 text-sm text-ink-soft">{exercise.summary}</p>
        {exercise.region && <p className="mt-1 text-xs font-semibold text-ink-soft">Región: {exercise.region}</p>}

        {recommendation && (
          <ul className="mt-3 space-y-1 rounded-xl bg-leaf-50 p-3 text-sm text-leaf-700">
            {recommendation.reasons.map((reason) => (
              <li key={reason} className="flex gap-2">
                <Check className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                <span>{reason}</span>
              </li>
            ))}
          </ul>
        )}

        <div className="mt-auto flex flex-col gap-2 pt-4">
          {added ? (
            <Button variant="soft" disabled aria-label={`${exercise.name}: ya está en el plan`} className="w-full disabled:opacity-100">
              <Check className="size-4" aria-hidden="true" />
              Agregado
            </Button>
          ) : (
            <Button variant="outline" onClick={() => onAdd(exercise)} aria-label={`Agregar al plan: ${exercise.name}`} className="w-full">
              <Plus className="size-4" aria-hidden="true" />
              Agregar al plan
            </Button>
          )}
          {demoVideo && (
            <Button variant="ghost" onClick={() => onShowDemo(exercise)} className="w-full">
              <Video className="size-4" aria-hidden="true" />
              Ver demostración
            </Button>
          )}
        </div>
      </div>
    </li>
  )
}
