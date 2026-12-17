import { CircleCheck } from 'lucide-react'
import { Alert } from '@/components/ui/Alert'
import { ButtonLink } from '@/components/ui/ButtonLink'
import { paths } from '@/routes/paths'

interface SessionSavedProps {
  /** Texto bajo el título. */
  message: string
  /** El siguiente ejercicio pendiente, o null si terminó la rutina de hoy. */
  nextId: string | null
}

/** Pantalla final de un ejercicio guardado: lleva al siguiente o cierra la rutina del día. */
export function SessionSaved({ message, nextId }: SessionSavedProps) {
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-5 px-4 pb-12 pt-10">
      <div className="flex flex-col items-center gap-3 text-center">
        <span className="flex size-16 items-center justify-center rounded-full bg-leaf-50 text-leaf-700">
          <CircleCheck className="size-9" aria-hidden="true" />
        </span>
        <h1 className="text-2xl font-bold tracking-tight text-brand-900">Sesión guardada</h1>
        <p className="max-w-sm text-sm leading-relaxed text-ink-soft">{message}</p>
      </div>
      {nextId ? (
        <ButtonLink to={paths.paciente.ejercicio(nextId)} size="lg">
          Siguiente ejercicio
        </ButtonLink>
      ) : (
        <Alert tone="success" title="¡Terminaste tu rutina de hoy!">
          Completaste todos los ejercicios indicados.
        </Alert>
      )}
      <ButtonLink to={paths.paciente.rutina} variant="outline" size="lg">
        Volver a mi rutina
      </ButtonLink>
    </div>
  )
}
