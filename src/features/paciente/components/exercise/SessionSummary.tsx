import { useMemo, useState } from 'react'
import { CircleCheck, TriangleAlert } from 'lucide-react'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { TextArea } from '@/components/ui/TextArea'
import { difficultyLabels, type Difficulty } from '@/types/clinical'
import { flagLabels, type AnalysisOverall, type CompensationFlag, type VideoAnalysis } from '@/types/vision'
import { PainScale } from '../PainScale'

const MAX_NOTE = 300

/** Mensajes para el paciente: orientan, no diagnostican ni alarman. */
const overallMessages: Record<AnalysisOverall, string> = {
  adecuada: 'Muy buena ejecución. Seguimos así.',
  revisar: 'Hay algunos detalles para mejorar. Los dejamos abajo.',
  insuficiente: 'La próxima vez intenta llegar un poco más lejos, siempre que no te duela.',
  'sin-datos': 'No alcanzamos a ver bien tu movimiento. Revisa la posición de la cámara la próxima vez.',
}

export interface SummaryValues {
  pain: number
  difficulty: Difficulty
  note: string
  sendVideo: boolean
}

interface SessionSummaryProps {
  analysis: VideoAnalysis
  repsPerSet: number
  setsPrescribed: number
  videoUrl: string | null
  submitting: boolean
  error: string | null
  onSubmit: (values: SummaryValues) => void
}

function improvementTips(analysis: VideoAnalysis): string[] {
  const flags = new Set<CompensationFlag>()
  for (const rep of analysis.repetitions) for (const flag of rep.flags) flags.add(flag)
  return [...flags].slice(0, 3).map((flag) => flagLabels[flag].tip)
}

/** Resultado del ejercicio, registro de dolor (NRS) y decisión de enviar o no el video. */
export function SessionSummary({ analysis, repsPerSet, setsPrescribed, videoUrl, submitting, error, onSubmit }: SessionSummaryProps) {
  const [pain, setPain] = useState<number | null>(null)
  const [difficulty, setDifficulty] = useState<Difficulty | null>(null)
  const [note, setNote] = useState('')
  const [errors, setErrors] = useState<{ pain?: string; difficulty?: string }>({})
  const tips = useMemo(() => improvementTips(analysis), [analysis])
  const setsDone = Math.min(setsPrescribed, Math.floor(analysis.repsDetected / Math.max(1, repsPerSet)))

  function submit(sendVideo: boolean) {
    const next: typeof errors = {}
    if (pain === null) next.pain = 'Elige cuánto dolor sentiste.'
    if (difficulty === null) next.difficulty = 'Cuéntanos qué tan difícil te resultó.'
    setErrors(next)
    if (pain === null || difficulty === null) return
    onSubmit({ pain, difficulty, note: note.trim(), sendVideo })
  }

  return (
    <div className="mx-auto w-full max-w-2xl px-4 pb-12 pt-6">
      <header>
        <p className="text-xs font-bold uppercase tracking-widest text-leaf-700">Ejercicio terminado</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-brand-900">¡Buen trabajo!</h1>
      </header>

      <Card className="mt-5">
        <dl className="grid grid-cols-2 gap-4">
          <div>
            <dt className="text-sm text-ink-soft">Repeticiones</dt>
            <dd className="text-2xl font-bold text-brand-900">
              {analysis.repsDetected}
              <span className="text-base font-semibold text-ink-soft"> de {analysis.repsPrescribed}</span>
            </dd>
          </div>
          <div>
            <dt className="text-sm text-ink-soft">Series completas</dt>
            <dd className="text-2xl font-bold text-brand-900">
              {setsDone}
              <span className="text-base font-semibold text-ink-soft"> de {setsPrescribed}</span>
            </dd>
          </div>
          {analysis.repsDetected > 0 && (
            <div className="col-span-2">
              <dt className="text-sm text-ink-soft">{analysis.metricLabel}</dt>
              <dd className="text-base font-bold text-brand-900">
                Tu máximo: {Math.round(analysis.maxValue)}
                {analysis.unit}
                <span className="font-semibold text-ink-soft">
                  {' '}
                  · objetivo {analysis.targetValue}
                  {analysis.unit}
                </span>
              </dd>
            </div>
          )}
        </dl>
        <p className="mt-4 flex items-start gap-2 text-sm font-medium text-ink">
          {analysis.overall === 'adecuada' ? (
            <CircleCheck className="mt-0.5 size-4 shrink-0 text-leaf-700" aria-hidden="true" />
          ) : (
            <TriangleAlert className="mt-0.5 size-4 shrink-0 text-warn-800" aria-hidden="true" />
          )}
          {overallMessages[analysis.overall]}
        </p>
        {tips.length > 0 && (
          <ul className="mt-3 list-disc space-y-1 pl-9 text-sm text-ink-soft">
            {tips.map((tip) => (
              <li key={tip}>{tip}</li>
            ))}
          </ul>
        )}
      </Card>

      {videoUrl && (
        <Card className="mt-4">
          <h2 className="text-base font-bold text-brand-900">Tu video</h2>
          <video src={videoUrl} controls playsInline preload="metadata" className="mt-3 aspect-video w-full rounded-xl bg-black" aria-label="Tu video del ejercicio" />
        </Card>
      )}

      <Card className="mt-4">
        <h2 className="text-base font-bold text-brand-900">¿Cómo te sentiste?</h2>
        <div className="mt-4 flex flex-col gap-6">
          <PainScale value={pain} onChange={setPain} error={errors.pain} />
          {pain !== null && pain >= 7 && (
            <Alert tone="warning" title="Dolor intenso">
              Si el dolor es fuerte o no pasa, avísale a tu kinesiólogo/a y consulta con un profesional de salud antes de seguir.
            </Alert>
          )}

          <fieldset aria-describedby={errors.difficulty ? 'difficulty-error' : undefined}>
            <legend className="text-sm font-semibold text-brand-900">¿Qué tan difícil fue?</legend>
            <div className="mt-3 grid grid-cols-3 gap-2">
              {(Object.keys(difficultyLabels) as Difficulty[]).map((option) => (
                <label key={option} className="relative">
                  <input
                    type="radio"
                    name="difficulty"
                    value={option}
                    checked={difficulty === option}
                    onChange={() => setDifficulty(option)}
                    className="peer sr-only"
                  />
                  <span className="flex min-h-12 cursor-pointer items-center justify-center rounded-xl border border-line bg-white text-sm font-bold text-brand-900 transition-colors hover:border-brand-600 hover:bg-mint-50 peer-checked:border-brand-600 peer-checked:bg-brand-600 peer-checked:text-white peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand-600">
                    {difficultyLabels[option]}
                  </span>
                </label>
              ))}
            </div>
            {errors.difficulty && (
              <p id="difficulty-error" className="mt-2 text-sm font-medium text-danger-700">
                {errors.difficulty}
              </p>
            )}
          </fieldset>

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

      {error && (
        <Alert tone="danger" className="mt-4">
          {error}
        </Alert>
      )}

      <div className="mt-6 flex flex-col gap-3">
        {videoUrl ? (
          <>
            <Button size="lg" loading={submitting} onClick={() => submit(true)}>
              Guardar y enviar el video
            </Button>
            <Button size="lg" variant="outline" disabled={submitting} onClick={() => submit(false)}>
              Guardar sin enviar el video
            </Button>
            <p className="text-center text-xs text-ink-soft">
              Si no lo envías, el video se borra de tu dispositivo al cerrar esta pantalla.
            </p>
          </>
        ) : (
          <>
            <Button size="lg" loading={submitting} onClick={() => submit(false)}>
              Guardar
            </Button>
            <p className="text-center text-xs text-ink-soft">En este dispositivo no se pudo grabar el video.</p>
          </>
        )}
      </div>
    </div>
  )
}
