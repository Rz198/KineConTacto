import { Sparkles } from 'lucide-react'
import { Card } from '@/components/ui/Card'
import type { CatalogExercise } from '@/types/plan'
import type { ExerciseId } from '@/types/vision'
import { CatalogExerciseCard } from './CatalogExerciseCard'

interface CatalogPanelProps {
  exercises: CatalogExercise[]
  /** Ejercicios que están en el plan que se está editando (incluye los aún sin guardar). */
  addedIds: ReadonlySet<ExerciseId>
  lastPain: number | null
  onAdd: (exercise: CatalogExercise) => void
  onShowDemo: (exercise: CatalogExercise) => void
}

/** Biblioteca integrada: arriba los ejercicios recomendados para este paciente y, debajo, el resto. */
export function CatalogPanel({ exercises, addedIds, lastPain, onAdd, onShowDemo }: CatalogPanelProps) {
  const recommended = exercises
    .filter((exercise) => exercise.recommendation)
    .sort((a, b) => (a.recommendation?.rank ?? 0) - (b.recommendation?.rank ?? 0))
  const others = exercises.filter((exercise) => !exercise.recommendation)

  const grid = 'mt-4 grid gap-4 sm:grid-cols-2'

  return (
    <Card className="p-6 sm:p-8">
      <p className="text-xs font-bold uppercase tracking-widest text-leaf-700">Biblioteca integrada</p>
      <h2 className="mt-1 text-2xl font-bold tracking-tight text-brand-900">Catálogo de hombro</h2>

      <section aria-labelledby="catalogo-recomendados" className="mt-6">
        <div className="flex items-center gap-2">
          <Sparkles className="size-5 text-leaf-600" aria-hidden="true" />
          <h3 id="catalogo-recomendados" className="text-lg font-bold text-brand-900">
            Recomendados para este paciente
          </h3>
        </div>
        <p className="mt-1 text-sm text-ink-soft">
          Sugerencias según la fase del plan{lastPain !== null ? ` y su dolor reciente (${lastPain}/10)` : ''}. Son un punto de partida: la
          indicación es del profesional.
        </p>
        {recommended.length > 0 ? (
          <ul className={grid}>
            {recommended.map((exercise) => (
              <CatalogExerciseCard
                key={exercise.id}
                exercise={exercise}
                added={addedIds.has(exercise.id)}
                onAdd={onAdd}
                onShowDemo={onShowDemo}
              />
            ))}
          </ul>
        ) : (
          <p className="mt-4 rounded-xl bg-mint-50 p-4 text-sm text-ink-soft">
            No hay ejercicios nuevos para sugerir: el plan ya incluye los que corresponden a esta fase y a su dolor reciente.
          </p>
        )}
      </section>

      {others.length > 0 && (
        <section aria-labelledby="catalogo-otros" className="mt-8 border-t border-line pt-6">
          <h3 id="catalogo-otros" className="text-lg font-bold text-brand-900">
            {recommended.length > 0 ? 'Otros ejercicios' : 'Todos los ejercicios'}
          </h3>
          <ul className={grid}>
            {others.map((exercise) => (
              <CatalogExerciseCard
                key={exercise.id}
                exercise={exercise}
                added={addedIds.has(exercise.id)}
                onAdd={onAdd}
                onShowDemo={onShowDemo}
              />
            ))}
          </ul>
        </section>
      )}
    </Card>
  )
}
