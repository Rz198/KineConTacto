import { useEffect, useId, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { CircleCheck } from 'lucide-react'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { ButtonLink } from '@/components/ui/ButtonLink'
import { Dialog } from '@/components/ui/Dialog'
import { EmergencyNotice } from '@/components/ui/EmergencyNotice'
import { SelectField } from '@/components/ui/SelectField'
import { TextArea } from '@/components/ui/TextArea'
import { cn } from '@/lib/cn'
import { paths } from '@/routes/paths'
import { sendConsultation } from '@/services/progressService'
import type { ConsultationKind } from '@/types/progress'
import { PainScale } from '../components/PainScale'

interface ConsultDialogProps {
  open: boolean
  initialKind?: ConsultationKind
  therapistName: string
  /** Ejercicios de la rutina vigente, para indicar con cuál se relaciona el mensaje. */
  exercises: string[]
  onClose: () => void
}

const kinds: { id: ConsultationKind; label: string }[] = [
  { id: 'duda', label: 'Tengo una duda' },
  { id: 'dolor', label: 'Siento una molestia' },
  { id: 'dificultad', label: 'Me cuesta un ejercicio' },
]

/** Duda o reporte de molestia para el kinesiólogo. Sin cámara ni video: solo un mensaje. */
export function ConsultDialog({ open, initialKind = 'duda', therapistName, exercises, onClose }: ConsultDialogProps) {
  const queryClient = useQueryClient()
  const groupName = useId()
  const [kind, setKind] = useState<ConsultationKind>(initialKind)
  const [message, setMessage] = useState('')
  const [pain, setPain] = useState<number | null>(null)
  const [exercise, setExercise] = useState('')
  const [errors, setErrors] = useState<{ message?: string; pain?: string; exercise?: string }>({})
  const mutation = useMutation({
    mutationFn: sendConsultation,
    // El mensaje llega al chat con el kinesiólogo: se actualiza lo que muestra el chat.
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['chat'] }),
  })

  // Cada vez que se abre, parte limpio y con el tipo que corresponde.
  useEffect(() => {
    if (!open) return
    setKind(initialKind)
    setMessage('')
    setPain(null)
    setExercise('')
    setErrors({})
    mutation.reset()
    // `mutation` cambia en cada render; solo importa abrir/cerrar.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialKind])

  function submit() {
    const next: { message?: string; pain?: string; exercise?: string } = {}
    if (message.trim().length < 5) next.message = 'Cuéntale a tu kinesiólogo qué necesitas (al menos unas palabras).'
    if (kind === 'dolor' && pain === null) next.pain = 'Elige un número de 0 a 10.'
    if (kind === 'dificultad' && !exercise) next.exercise = 'Elige el ejercicio que te cuesta.'
    setErrors(next)
    if (Object.keys(next).length > 0) return
    mutation.mutate({
      kind,
      message: message.trim(),
      pain: kind === 'dolor' ? (pain ?? undefined) : undefined,
      relatedExerciseName: kind === 'duda' ? null : exercise || null,
    })
  }

  const sent = mutation.isSuccess

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Consultar al kinesiólogo"
      actions={
        sent ? (
          <>
            <ButtonLink to={paths.paciente.chat} variant="outline" onClick={onClose}>
              Ver en el chat
            </ButtonLink>
            <Button onClick={onClose}>Listo</Button>
          </>
        ) : (
          <>
            <Button variant="ghost" onClick={onClose}>
              Cancelar
            </Button>
            <Button onClick={submit} loading={mutation.isPending}>
              Enviar a {therapistName}
            </Button>
          </>
        )
      }
    >
      {sent ? (
        <div className="flex flex-col gap-3">
          <Alert tone="success" title="Enviamos tu mensaje">
            <span className="flex items-start gap-2">
              <CircleCheck className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              Quedó en tu chat con {therapistName}, con la fecha y la hora de envío. Te responderá por ahí. Mientras tanto, si algo se
              siente peor, detén los ejercicios.
            </span>
          </Alert>
          {mutation.data?.urgent && (
            <Alert tone="danger" title="Contacta ahora a tu kinesiólogo o a urgencias">
              Si el dolor es muy intenso o sientes entumecimiento, debilidad, fiebre u otro síntoma grave, no esperes la respuesta del
              chat: llama a tu kinesiólogo, acude a tu centro de salud o llama al <strong>131 (SAMU)</strong>.
            </Alert>
          )}
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          <fieldset>
            <legend className="sr-only">Tipo de mensaje</legend>
            <div className="grid grid-cols-3 gap-2">
              {kinds.map((k) => (
                <label key={k.id}>
                  <input
                    type="radio"
                    name={groupName}
                    checked={kind === k.id}
                    onChange={() => setKind(k.id)}
                    className="peer sr-only"
                  />
                  <span
                    className={cn(
                      'flex min-h-14 cursor-pointer items-center justify-center rounded-xl border px-2 py-2 text-center text-sm font-semibold leading-tight',
                      'border-line bg-white text-brand-900 hover:border-brand-600',
                      'peer-checked:border-brand-600 peer-checked:bg-mint-50 peer-checked:text-brand-700',
                      'peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand-600',
                    )}
                  >
                    {k.label}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          {kind === 'dolor' && (
            <PainScale value={pain} onChange={setPain} error={errors.pain} legend="¿Cuánto dolor sientes ahora?" />
          )}

          {kind !== 'duda' && exercises.length > 0 && (
            <div>
              <SelectField
                label={kind === 'dificultad' ? '¿Con qué ejercicio?' : '¿Con qué ejercicio? (opcional)'}
                value={exercise}
                onChange={(event) => setExercise(event.target.value)}
                options={[{ value: '', label: kind === 'dificultad' ? 'Elige un ejercicio…' : 'Con ninguno en particular' }, ...exercises.map((name) => ({ value: name, label: name }))]}
                aria-invalid={errors.exercise ? true : undefined}
              />
              {errors.exercise && <p className="mt-2 text-sm font-medium text-danger-700">{errors.exercise}</p>}
            </div>
          )}

          <TextArea
            label={kind === 'dolor' ? '¿Dónde y cuándo lo sientes?' : kind === 'dificultad' ? '¿Qué te cuesta?' : '¿Cuál es tu duda?'}
            value={message}
            onChange={(event) => setMessage(event.target.value)}
            error={errors.message}
            rows={4}
            maxLength={500}
          />

          {mutation.isError && (
            <Alert tone="danger" title="No pudimos enviar tu mensaje">
              Revisa tu conexión e inténtalo de nuevo.
            </Alert>
          )}
          <EmergencyNotice />
        </div>
      )}
    </Dialog>
  )
}
