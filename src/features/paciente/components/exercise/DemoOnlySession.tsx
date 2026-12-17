import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, TriangleAlert } from 'lucide-react'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { EmergencyNotice } from '@/components/ui/EmergencyNotice'
import { TextArea } from '@/components/ui/TextArea'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { cn } from '@/lib/cn'
import { paths } from '@/routes/paths'
import { submitExerciseSession } from '@/services/routineService'
import type { Difficulty } from '@/types/clinical'
import type { Routine, RoutineExercise } from '@/types/routine'
import { PainScale } from '../PainScale'
import { DifficultyField } from './DifficultyField'
import { SessionSaved } from './SessionSaved'

const MAX_NOTE = 300

type Completion = 'completa' | 'parcial'

interface DemoOnlySessionProps {
  routine: Routine
  exercise: RoutineExercise
}

/**
 * Ejercicio de solo demostración (video propio de tu kinesiólogo/a): no usa la cámara ni evalúa el movimiento.
 * El paciente mira el video, lo hace y cuenta cómo le fue.
 */
export function DemoOnlySession({ routine, exercise }: DemoOnlySessionProps) {
  useDocumentTitle(exercise.name)
  const queryClient = useQueryClient()
  const [startedAt] = useState(() => new Date().toISOString())
  const [completion, setCompletion] = useState<Completion | null>(null)
  const [pain, setPain] = useState<number | null>(null)
  const [difficulty, setDifficulty] = useState<Difficulty | null>(null)
  const [note, setNote] = useState('')
  const [errors, setErrors] = useState<{ completion?: string; pain?: string; difficulty?: string }>({})
  const [saved, setSaved] = useState(false)

  const mutation = useMutation({
    mutationFn: submitExerciseSession,
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['routine'] }),
        queryClient.invalidateQueries({ queryKey: ['progress'] }),
        queryClient.invalidateQueries({ queryKey: ['treatment-summary'] }),
        queryClient.invalidateQueries({ queryKey: ['patient-record'] }),
      ])
      setSaved(true)
    },
  })

  if (saved) {
    const nextId = routine.nextExerciseId && routine.nextExerciseId !== exercise.id ? routine.nextExerciseId : null
    return <SessionSaved nextId={nextId} message="Guardamos tu registro. Tu kinesiólogo/a lo verá en tu seguimiento." />
  }

  function submit() {
    const next: typeof errors = {}
    if (completion === null) next.completion = 'Cuéntanos si completaste el ejercicio.'
    if (pain === null) next.pain = 'Elige cuánto dolor sentiste.'
    if (difficulty === null) next.difficulty = 'Cuéntanos qué tan difícil te resultó.'
    setErrors(next)
    if (completion === null || pain === null || difficulty === null) return
    const done = completion === 'completa'
    mutation.mutate({
      exerciseId: exercise.id,
      specId: null,
      exerciseName: exercise.name,
      startedAt,
      repsCompleted: done ? exercise.sets * exercise.reps : 0,
      setsCompleted: done ? exercise.sets : 0,
      completion,
      pain,
      difficulty,
      note: note.trim() || undefined,
      sendVideo: false,
    })
  }

  const options: { value: Completion; label: string }[] = [
    { value: 'completa', label: 'Lo completé' },
    { value: 'parcial', label: 'Hice solo una parte' },
  ]

  return (
    <div className="mx-auto w-full max-w-2xl px-4 pb-12 pt-4">
      <Link
        to={paths.paciente.rutina}
        className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-brand-700 underline-offset-4 hover:underline"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Volver a mi rutina
      </Link>

      <header className="mt-2">
        <p className="text-xs font-bold uppercase tracking-widest text-leaf-700">Siguiente ejercicio</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-brand-900">{exercise.name}</h1>
        <p className="mt-1 text-sm text-ink-soft">
          {exercise.sets} series de {exercise.reps} repeticiones · unos {exercise.estimatedMinutes} minutos
        </p>
      </header>

      <Alert tone="info" className="mt-4">
        Este ejercicio es solo de demostración: <strong>no usa la cámara</strong> ni evalúa tu movimiento. Mira el video, hazlo y
        cuéntanos cómo te fue.
      </Alert>

      <Card className="mt-4">
        <h2 className="text-base font-bold text-brand-900">Cómo se hace</h2>
        {exercise.demoVideo && (
          <video
            key={exercise.demoVideo.src}
            src={exercise.demoVideo.src}
            poster={exercise.demoVideo.poster}
            controls
            playsInline
            preload="metadata"
            aria-label={`Video de demostración: ${exercise.name}`}
            className="mt-3 aspect-video w-full rounded-xl bg-brand-900 object-contain"
          />
        )}
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-relaxed text-ink">
          {exercise.instructions.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      </Card>

      {exercise.precautions && (
        <Alert tone="warning" title="Precauciones: cuándo detenerte" className="mt-4">
          {exercise.precautions}
        </Alert>
      )}

      <Card className="mt-4">
        <h2 className="text-base font-bold text-brand-900">¿Cómo te fue?</h2>
        <div className="mt-4 flex flex-col gap-6">
          <fieldset aria-describedby={errors.completion ? 'completion-error' : undefined}>
            <legend className="text-sm font-semibold text-brand-900">¿Pudiste hacerlo?</legend>
            <div className="mt-3 grid grid-cols-2 gap-2">
              {options.map((option) => (
                <label key={option.value} className="relative">
                  <input
                    type="radio"
                    name="completion"
                    value={option.value}
                    checked={completion === option.value}
                    onChange={() => setCompletion(option.value)}
                    className="peer sr-only"
                  />
                  <span
                    className={cn(
                      'flex min-h-12 cursor-pointer items-center justify-center rounded-xl border border-line bg-white px-2 text-center text-sm font-bold text-brand-900 transition-colors',
                      'hover:border-brand-600 hover:bg-mint-50 peer-checked:border-brand-600 peer-checked:bg-brand-600 peer-checked:text-white',
                      'peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand-600',
                    )}
                  >
                    {option.label}
                  </span>
                </label>
              ))}
            </div>
            {errors.completion && (
              <p id="completion-error" className="mt-2 text-sm font-medium text-danger-700">
                {errors.completion}
              </p>
            )}
          </fieldset>

          <PainScale value={pain} onChange={setPain} error={errors.pain} />
          {pain !== null && pain >= 7 && (
            <Alert tone="warning" title="Dolor intenso">
              Si el dolor es fuerte o no pasa, avísale a tu kinesiólogo/a y consulta con un profesional de salud antes de seguir.
            </Alert>
          )}

          <DifficultyField value={difficulty} onChange={setDifficulty} error={errors.difficulty} />

          <TextArea
            label="¿Quieres contarle algo a tu kinesiólogo/a? (opcional)"
            rows={3}
            maxLength={MAX_NOTE}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            hint={`Hasta ${MAX_NOTE} caracteres.`}
          />
        </div>
      </Card>

      {mutation.isError && (
        <Alert tone="danger" className="mt-4">
          No pudimos guardar tu sesión. Revisa tu conexión e inténtalo de nuevo.
        </Alert>
      )}

      <div className="mt-6 flex flex-col gap-3">
        <Button size="lg" loading={mutation.isPending} onClick={submit}>
          Guardar
        </Button>
        <p className="flex items-center justify-center gap-2 text-center text-xs text-ink-soft">
          <TriangleAlert className="size-3.5" aria-hidden="true" />
          Si sientes dolor fuerte o mareo, detente y avisa a tu kinesiólogo/a.
        </p>
      </div>

      <EmergencyNotice className="mt-6" />
    </div>
  )
}
