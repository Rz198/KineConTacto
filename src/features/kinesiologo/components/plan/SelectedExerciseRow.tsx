import { Film, Trash2 } from 'lucide-react'
import { TextField } from '@/components/ui/TextField'
import type { CatalogExercise } from '@/types/plan'
import type { DraftItem, ItemField } from './planForm'

interface SelectedExerciseRowProps {
  item: DraftItem
  exercise: CatalogExercise
  errors?: Partial<Record<ItemField, string>>
  onChange: (field: ItemField, value: string) => void
  onRemove: () => void
}

/** Un ejercicio del plan con su dosificación: series, repeticiones, días por semana y meta del movimiento. */
export function SelectedExerciseRow({ item, exercise, errors, onChange, onRemove }: SelectedExerciseRowProps) {
  const prefix = `item-${item.exerciseId}`
  const numeric = { type: 'text', inputMode: 'numeric' as const, autoComplete: 'off' }

  return (
    <li className="rounded-2xl bg-canvas p-4">
      <div className="flex items-start justify-between gap-3">
        <p className="font-bold leading-snug text-brand-900">{exercise.name}</p>
        <button
          type="button"
          onClick={onRemove}
          aria-label={`Quitar del plan: ${exercise.name}`}
          className="-mr-2 -mt-2 flex size-11 shrink-0 items-center justify-center rounded-xl text-danger-700 hover:bg-danger-50"
        >
          <Trash2 className="size-5" aria-hidden="true" />
        </button>
      </div>

      <div className="mt-2 grid grid-cols-3 gap-3">
        <TextField
          id={`${prefix}-sets`}
          label="Series"
          {...numeric}
          value={item.sets}
          onChange={(event) => onChange('sets', event.target.value)}
          error={errors?.sets}
        />
        <TextField
          id={`${prefix}-reps`}
          label="Repeticiones"
          {...numeric}
          value={item.reps}
          onChange={(event) => onChange('reps', event.target.value)}
          error={errors?.reps}
        />
        <TextField
          id={`${prefix}-days`}
          label="Días/semana"
          {...numeric}
          value={item.days}
          onChange={(event) => onChange('days', event.target.value)}
          error={errors?.days}
        />
      </div>
      {exercise.unit !== null ? (
        <TextField
          id={`${prefix}-target`}
          className="mt-3"
          label={`Meta del movimiento (${exercise.unit})`}
          hint="Lo que el paciente debe alcanzar; la cámara la usa para evaluar cada repetición."
          {...numeric}
          value={item.target}
          onChange={(event) => onChange('target', event.target.value)}
          error={errors?.target}
        />
      ) : (
        <p className="mt-3 flex items-start gap-2 text-sm text-ink-soft">
          <Film className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          Sin análisis automático: el paciente ve el video, se graba como respaldo y registra cómo le fue, sin meta de movimiento.
        </p>
      )}
    </li>
  )
}
