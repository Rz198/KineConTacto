import type { ReactNode } from 'react'
import { Library, Plus, Sparkles, Video } from 'lucide-react'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Tabs } from '@/components/ui/Tabs'
import type { CatalogExercise } from '@/types/plan'
import { CatalogExerciseCard } from './CatalogExerciseCard'

export type CatalogTab = 'catalogo' | 'videos'

interface CatalogPanelProps {
  exercises: CatalogExercise[]
  /** Ejercicios que están en el plan que se está editando (incluye los aún sin guardar). */
  addedIds: ReadonlySet<string>
  lastPain: number | null
  tab: CatalogTab
  onTabChange: (tab: CatalogTab) => void
  /** Abre el formulario "Subir nuevo ejercicio". */
  onUpload: () => void
  /** Contenido de la pestaña "Videos de kinesiólogo". */
  videosTab: ReactNode
  /** Cantidad de videos propios (se muestra junto al nombre de la pestaña). */
  ownCount: number | null
  onAdd: (exercise: CatalogExercise) => void
  onShowDemo: (exercise: CatalogExercise) => void
}

/**
 * Catálogo del plan. Se arma con tres fuentes: el catálogo base del sistema, mis ejercicios aprobados de
 * "Mi biblioteca" y mis ejercicios aprobados "solo para este paciente". La pestaña "Videos de kinesiólogo"
 * administra lo que subí (borradores incluidos).
 */
export function CatalogPanel({ exercises, addedIds, lastPain, tab, onTabChange, onUpload, videosTab, ownCount, onAdd, onShowDemo }: CatalogPanelProps) {
  const recommended = exercises
    .filter((exercise) => exercise.recommendation)
    .sort((a, b) => (a.recommendation?.rank ?? 0) - (b.recommendation?.rank ?? 0))
  const own = exercises.filter((exercise) => exercise.origin === 'propio')
  const others = exercises.filter((exercise) => !exercise.recommendation && exercise.origin === 'base')

  const grid = 'mt-4 grid gap-4 sm:grid-cols-2'

  const card = (exercise: CatalogExercise) => (
    <CatalogExerciseCard key={exercise.id} exercise={exercise} added={addedIds.has(exercise.id)} onAdd={onAdd} onShowDemo={onShowDemo} />
  )

  return (
    <Card className="p-6 sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-leaf-700">Biblioteca</p>
          <h2 className="mt-1 text-2xl font-bold tracking-tight text-brand-900">Catálogo de ejercicios</h2>
        </div>
        <Button variant="outline" onClick={onUpload}>
          <Plus className="size-4" aria-hidden="true" />
          Subir nuevo ejercicio
        </Button>
      </div>

      <div className="mt-4">
        <Tabs
          label="Secciones del catálogo"
          value={tab}
          onChange={(id) => onTabChange(id === 'videos' ? 'videos' : 'catalogo')}
          items={[
            { id: 'catalogo', label: 'Catálogo', icon: Library },
            {
              id: 'videos',
              label: 'Videos de kinesiólogo',
              icon: Video,
              badge: ownCount !== null ? <Badge tone="neutral">{ownCount}</Badge> : undefined,
            },
          ]}
        >
          {tab === 'videos' ? (
            videosTab
          ) : (
            <>
              <section aria-labelledby="catalogo-recomendados">
                <div className="flex items-center gap-2">
                  <Sparkles className="size-5 text-leaf-600" aria-hidden="true" />
                  <h3 id="catalogo-recomendados" className="text-lg font-bold text-brand-900">
                    Recomendados para este paciente
                  </h3>
                </div>
                <p className="mt-1 text-sm text-ink-soft">
                  Sugerencias según la fase del plan{lastPain !== null ? ` y su dolor reciente (${lastPain}/10)` : ''}. Son un punto de
                  partida: la indicación es del profesional.
                </p>
                {recommended.length > 0 ? (
                  <ul className={grid}>{recommended.map(card)}</ul>
                ) : (
                  <p className="mt-4 rounded-xl bg-mint-50 p-4 text-sm text-ink-soft">
                    No hay ejercicios nuevos para sugerir: el plan ya incluye los que corresponden a esta fase y a su dolor reciente.
                  </p>
                )}
              </section>

              {own.length > 0 && (
                <section aria-labelledby="catalogo-propios" className="mt-8 border-t border-line pt-6">
                  <h3 id="catalogo-propios" className="text-lg font-bold text-brand-900">
                    Mis ejercicios
                  </h3>
                  <p className="mt-1 text-sm text-ink-soft">
                    Videos que subiste y aprobaste: los de tu biblioteca y los que hiciste solo para este paciente. Nadie más los ve.
                  </p>
                  <ul className={grid}>{own.map(card)}</ul>
                </section>
              )}

              {others.length > 0 && (
                <section aria-labelledby="catalogo-otros" className="mt-8 border-t border-line pt-6">
                  <h3 id="catalogo-otros" className="text-lg font-bold text-brand-900">
                    {recommended.length > 0 ? 'Otros ejercicios' : 'Todos los ejercicios'}
                  </h3>
                  <ul className={grid}>{others.map(card)}</ul>
                </section>
              )}
            </>
          )}
        </Tabs>
      </div>
    </Card>
  )
}
