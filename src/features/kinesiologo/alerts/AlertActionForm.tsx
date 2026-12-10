import { useId, useRef, useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { SelectField } from '@/components/ui/SelectField'
import { TextArea } from '@/components/ui/TextArea'
import { TextField } from '@/components/ui/TextField'
import { cn } from '@/lib/cn'
import { addDays, isoToday } from '@/lib/format'
import { registerAlertAction } from '@/services/alertService'
import { ESCALATION_DESTINATIONS, type AlertActionInput, type ClinicalAlert } from '@/types/alert'
import {
  CONTROL_MAX_DAYS,
  NOTE_MAX,
  POSTPONE_MAX_DAYS,
  hasErrors,
  needsDate,
  needsDestination,
  noteLabels,
  validateAlertAction,
  type AlertActionErrors,
} from './validation'

type Kind = AlertActionInput['kind']

const documentKinds: { id: Kind; label: string }[] = [
  { id: 'mensaje', label: 'Mensaje al paciente' },
  { id: 'control', label: 'Indicar un control' },
  { id: 'derivacion', label: 'Derivar' },
  { id: 'nota', label: 'Nota clínica' },
]

const statusKinds: { id: Kind; label: string }[] = [
  { id: 'posponer', label: 'Posponer' },
  { id: 'escalar', label: 'Escalar' },
  { id: 'resolver', label: 'Resolver' },
]

const doneLabels: Record<Kind, string> = {
  mensaje: 'Mensaje enviado al chat del paciente',
  control: 'Control registrado',
  derivacion: 'Derivación registrada',
  nota: 'Nota guardada',
  posponer: 'Alerta pospuesta',
  escalar: 'Alerta escalada',
  resolver: 'Alerta resuelta',
}

const submitLabels: Record<Kind, string> = {
  mensaje: 'Enviar y registrar',
  control: 'Registrar control',
  derivacion: 'Registrar derivación',
  nota: 'Guardar nota',
  posponer: 'Posponer alerta',
  escalar: 'Escalar alerta',
  resolver: 'Resolver alerta',
}

interface AlertActionFormProps {
  alert: ClinicalAlert
  onRegistered: (alert: ClinicalAlert) => void
}

/**
 * Registrar una acción sobre la alerta. Resolver, posponer y escalar exigen un motivo; las acciones que
 * documentan (mensaje, control, derivación, nota) también quedan en el historial con fecha, hora y autor.
 */
export function AlertActionForm({ alert, onRegistered }: AlertActionFormProps) {
  const group = useId()
  const [kind, setKind] = useState<Kind>('nota')
  const [note, setNote] = useState('')
  const [date, setDate] = useState('')
  const [destination, setDestination] = useState('')
  const [errors, setErrors] = useState<AlertActionErrors>({})
  const [done, setDone] = useState<string | null>(null)
  const noteRef = useRef<HTMLTextAreaElement>(null)
  const dateRef = useRef<HTMLInputElement>(null)
  const destRef = useRef<HTMLSelectElement>(null)
  const today = isoToday()

  const mutation = useMutation({
    mutationFn: (input: AlertActionInput) => registerAlertAction(alert.id, input),
    onSuccess: (updated, input) => {
      setDone(doneLabels[input.kind])
      setNote('')
      setDate('')
      setDestination('')
      onRegistered(updated)
    },
  })

  function submit() {
    const input: AlertActionInput = {
      kind,
      note,
      date: needsDate(kind) ? date : undefined,
      destination: needsDestination(kind) ? destination : undefined,
    }
    const found = validateAlertAction(input, today)
    setErrors(found)
    setDone(null)
    if (hasErrors(found)) {
      // El foco va al primer campo con error.
      ;(found.note ? noteRef : found.date ? dateRef : destRef).current?.focus()
      return
    }
    mutation.mutate(input)
  }

  function choose(next: Kind) {
    setKind(next)
    setErrors({})
    setDone(null)
    mutation.reset()
  }

  const radio = (item: { id: Kind; label: string }) => (
    <label key={item.id}>
      <input type="radio" name={group} checked={kind === item.id} onChange={() => choose(item.id)} className="peer sr-only" />
      <span
        className={cn(
          'flex min-h-11 cursor-pointer items-center justify-center rounded-xl border px-3 text-center text-sm font-semibold',
          'border-line bg-white text-brand-900 hover:border-brand-600',
          'peer-checked:border-brand-600 peer-checked:bg-mint-50 peer-checked:text-brand-700',
          'peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand-600',
        )}
      >
        {item.label}
      </span>
    </label>
  )

  const dateMax = addDays(today, kind === 'posponer' ? POSTPONE_MAX_DAYS : CONTROL_MAX_DAYS)
  const dateMin = kind === 'posponer' ? addDays(today, 1) : today

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        submit()
      }}
      className="flex flex-col gap-4"
    >
      <fieldset>
        <legend className="text-sm font-semibold text-brand-900">Documentar</legend>
        <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">{documentKinds.map(radio)}</div>
      </fieldset>
      <fieldset>
        <legend className="text-sm font-semibold text-brand-900">Cambiar el estado (exige un motivo)</legend>
        <div className="mt-2 grid grid-cols-3 gap-2">{statusKinds.map(radio)}</div>
      </fieldset>

      <TextArea
        ref={noteRef}
        label={noteLabels[kind]}
        value={note}
        onChange={(event) => setNote(event.target.value)}
        error={errors.note}
        rows={4}
        maxLength={NOTE_MAX}
        hint={kind === 'mensaje' ? 'Se envía al chat del paciente y queda registrado en la alerta.' : 'Queda en el historial con tu nombre, fecha y hora. No se puede borrar.'}
      />

      {needsDate(kind) && (
        <TextField
          ref={dateRef}
          type="date"
          label={kind === 'posponer' ? 'Posponer hasta' : 'Fecha del control'}
          value={date}
          min={dateMin}
          max={dateMax}
          onChange={(event) => setDate(event.target.value)}
          error={errors.date}
        />
      )}

      {needsDestination(kind) && (
        <div>
          <SelectField
            ref={destRef}
            label={kind === 'escalar' ? 'Escalar a' : 'Derivar a'}
            value={destination}
            onChange={(event) => setDestination(event.target.value)}
            options={[{ value: '', label: 'Elige una opción…' }, ...ESCALATION_DESTINATIONS.map((d) => ({ value: d, label: d }))]}
            aria-invalid={errors.destination ? true : undefined}
          />
          {errors.destination && <p className="mt-2 text-sm font-medium text-danger-700">{errors.destination}</p>}
        </div>
      )}

      {mutation.isError && (
        <Alert tone="danger" title="No pudimos registrar la acción">
          {mutation.error instanceof Error ? mutation.error.message : 'Inténtalo de nuevo.'}
        </Alert>
      )}
      {done && !mutation.isError && <Alert tone="success">{done}. Quedó en el registro de acciones.</Alert>}

      <div className="flex justify-end">
        <Button type="submit" loading={mutation.isPending} variant={kind === 'resolver' ? 'primary' : 'soft'}>
          {submitLabels[kind]}
        </Button>
      </div>
    </form>
  )
}
