import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { CircleCheck } from 'lucide-react'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { EMERGENCY_CONTACTS } from '@/features/chat/emergency'
import { ApiError } from '@/services/http'
import { BLOCK_ROUTINE_FROM, CRITICAL_PAIN_FROM, HIGH_PAIN_FROM, blocksRoutineToday, getPainLevel } from '@/lib/pain'
import { formatTime } from '@/lib/format'
import { paths } from '@/routes/paths'
import { recordPainCheckIn } from '@/services/routineService'
import type { PainCheckIn } from '@/types/clinical'
import type { Routine } from '@/types/routine'
import { PainScale } from './PainScale'

/** Aviso según el dolor marcado. No bloquea la rutina: orienta al paciente y deja la decisión a su kinesiólogo/a. */
export function PainAdvice({ pain }: { pain: number }) {
  if (pain < HIGH_PAIN_FROM) return null
  const critical = pain >= CRITICAL_PAIN_FROM
  const samu = EMERGENCY_CONTACTS[0]
  if (blocksRoutineToday(pain)) {
    return (
      <Alert tone="danger" title="Hoy no haremos los ejercicios">
        Con este nivel de dolor los ejercicios de hoy quedan bloqueados para cuidarte. Avisa a tu kinesiólogo/a:{' '}
        <Link to={paths.paciente.chat} className="font-semibold underline">
          escríbele por el chat
        </Link>
        . Si el dolor es insoportable o aparecen otras señales de alarma, llama al {samu?.display ?? '131'}, {samu?.label ?? 'SAMU'}.
        Mañana podrás marcar tu dolor de nuevo y continuar.
      </Alert>
    )
  }
  return (
    <Alert tone={critical ? 'danger' : 'warning'} title={critical ? 'Tienes mucho dolor' : 'Tu dolor está alto hoy'}>
      Avisa a tu kinesiólogo/a antes de hacer los ejercicios:{' '}
      <Link to={paths.paciente.chat} className="font-semibold underline">
        escríbele por el chat
      </Link>
      .{' '}
      {critical && samu
        ? `Si el dolor es insoportable o aparecen otras señales de alarma, llama al ${samu.display}, ${samu.label}.`
        : 'Si sientes que no puedes hacer los ejercicios, puedes saltártelos y contarle cómo te sientes.'}
    </Alert>
  )
}

/** Resumen del dolor ya registrado hoy. */
export function PainCheckInDone({ checkIn }: { checkIn: PainCheckIn }) {
  const level = getPainLevel(checkIn.pain)
  return (
    <Card className="p-5" aria-labelledby="dolor-registrado">
      <p id="dolor-registrado" className="flex items-center gap-2 text-sm font-semibold text-leaf-700">
        <CircleCheck className="size-5" aria-hidden="true" />
        Dolor de hoy registrado
      </p>
      <p className="mt-2 text-sm text-ink">
        <span className="text-2xl font-bold text-brand-900">{checkIn.pain}/10</span>{' '}
        <span className="font-semibold">· {level.label}</span>
        <span className="text-ink-soft"> · marcado a las {formatTime(checkIn.recordedAt)}</span>
      </p>
      <p className="mt-1 text-xs text-ink-soft">Se pregunta una vez al día. Tu kinesiólogo/a lo verá en tu evolución.</p>
    </Card>
  )
}

/**
 * «Antes de empezar»: se pregunta UNA vez al día, antes del primer ejercicio. Mientras no se registre,
 * la rutina no deja comenzar (ver RutinaPage y EjercicioPage).
 */
export function PainCheckInCard() {
  const queryClient = useQueryClient()
  const [value, setValue] = useState<number | null>(null)
  const [error, setError] = useState('')

  const save = useMutation({
    mutationFn: (pain: number) => recordPainCheckIn(pain),
    onSuccess: (checkIn) => {
      queryClient.setQueryData<Routine>(['routine'], (routine) => (routine ? { ...routine, todayPainCheckIn: checkIn, followUpReminder: null } : routine))
    },
    onError: (err) => {
      // 409: ya estaba registrado (otra pestaña o dispositivo). Se recarga para mostrar el valor guardado.
      if (err instanceof ApiError && err.status === 409) {
        void queryClient.invalidateQueries({ queryKey: ['routine'] })
        return
      }
      setError('No pudimos guardar tu dolor. Revisa tu conexión e inténtalo de nuevo.')
    },
  })

  function handleSubmit(event: FormEvent) {
    event.preventDefault()
    if (value === null) {
      setError('Elige cuánto dolor sientes ahora.')
      return
    }
    setError('')
    save.mutate(value)
  }

  return (
    <Card className="border-brand-600/40 p-6">
      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-leaf-700">Antes de empezar</p>
          <h2 className="mt-1 text-xl font-bold tracking-tight text-brand-900">¿Cómo está tu dolor hoy?</h2>
          <p className="mt-1 text-sm text-ink-soft">
            Lo preguntamos una vez al día, antes de tus ejercicios. Una vez guardado no se puede cambiar. Si marcas {BLOCK_ROUTINE_FROM}, los
            ejercicios de hoy se bloquean.
          </p>
        </div>
        <PainScale
          value={value}
          onChange={(n) => {
            setValue(n)
            setError('')
          }}
          error={error}
          legend="¿Cuánto dolor sientes ahora, antes de empezar?"
        />
        {value !== null && <PainAdvice pain={value} />}
        <Button type="submit" size="lg" loading={save.isPending} className="w-full">
          {value !== null && blocksRoutineToday(value) ? 'Guardar' : 'Guardar y continuar'}
        </Button>
      </form>
    </Card>
  )
}
