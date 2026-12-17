import { difficultyLabels, type Difficulty } from '@/types/clinical'

interface DifficultyFieldProps {
  value: Difficulty | null
  onChange: (value: Difficulty) => void
  error?: string
  /** Distingue los grupos de opciones si hay más de uno en la página. */
  name?: string
}

/** "¿Qué tan difícil fue?": tres opciones grandes (fácil, adecuado, difícil). */
export function DifficultyField({ value, onChange, error, name = 'difficulty' }: DifficultyFieldProps) {
  const errorId = `${name}-error`
  return (
    <fieldset aria-describedby={error ? errorId : undefined}>
      <legend className="text-sm font-semibold text-brand-900">¿Qué tan difícil fue?</legend>
      <div className="mt-3 grid grid-cols-3 gap-2">
        {(Object.keys(difficultyLabels) as Difficulty[]).map((option) => (
          <label key={option} className="relative">
            <input
              type="radio"
              name={name}
              value={option}
              checked={value === option}
              onChange={() => onChange(option)}
              className="peer sr-only"
            />
            <span className="flex min-h-12 cursor-pointer items-center justify-center rounded-xl border border-line bg-white text-sm font-bold text-brand-900 transition-colors hover:border-brand-600 hover:bg-mint-50 peer-checked:border-brand-600 peer-checked:bg-brand-600 peer-checked:text-white peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand-600">
              {difficultyLabels[option]}
            </span>
          </label>
        ))}
      </div>
      {error && (
        <p id={errorId} className="mt-2 text-sm font-medium text-danger-700">
          {error}
        </p>
      )}
    </fieldset>
  )
}
