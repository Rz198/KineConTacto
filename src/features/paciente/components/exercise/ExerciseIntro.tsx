import { Link } from 'react-router-dom'
import { ArrowLeft, Camera, CameraOff, Lock, Ruler, ShieldCheck, Sun, UserRound } from 'lucide-react'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { EmergencyNotice } from '@/components/ui/EmergencyNotice'
import type { ExerciseSpec } from '@/features/vision/exercises'
import { paths } from '@/routes/paths'
import type { RoutineExercise } from '@/types/routine'
import type { CameraStatus } from '../../hooks/useCamera'

const problems: Partial<Record<CameraStatus, { title: string; text: string }>> = {
  denegada: {
    title: 'La cámara está bloqueada',
    text: 'Para hacer el ejercicio necesitamos la cámara. Permite el acceso desde el candado o el ícono de cámara que aparece junto a la dirección de la página (Permisos → Cámara → Permitir) y vuelve a intentarlo.',
  },
  'sin-camara': {
    title: 'No encontramos una cámara',
    text: 'Este dispositivo no tiene una cámara disponible. Abre KineConTacto desde un teléfono o computador con cámara.',
  },
  'en-uso': {
    title: 'La cámara está en uso',
    text: 'Otra aplicación o pestaña está usando la cámara. Ciérrala y vuelve a intentarlo.',
  },
  insegura: {
    title: 'Conexión no segura',
    text: 'El navegador solo permite usar la cámara en páginas seguras (https). Abre KineConTacto desde su dirección oficial.',
  },
  error: {
    title: 'No pudimos encender la cámara',
    text: 'Revisa que la cámara esté conectada y vuelve a intentarlo.',
  },
}

interface ExerciseIntroProps {
  exercise: RoutineExercise
  /** Reglas de seguimiento por cámara; null en ejercicios sin seguimiento (solo se graba el video). */
  spec: ExerciseSpec | null
  status: CameraStatus
  onRequestCamera: () => void
}

/** Antes de pedir la cámara se explica para qué se usa y cómo ubicarse. El permiso solo se pide al pulsar el botón. */
export function ExerciseIntro({ exercise, spec, status, onRequestCamera }: ExerciseIntroProps) {
  const problem = problems[status]
  const requesting = status === 'solicitando'

  return (
    <div className="mx-auto w-full max-w-2xl px-4 pb-10 pt-4">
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
          {exercise.sets} series de {exercise.reps} repeticiones
          {spec && exercise.unit ? ` · objetivo ${exercise.target}${exercise.unit}` : ''} · unos {exercise.estimatedMinutes} minutos
        </p>
      </header>

      <Card className="mt-5">
        <h2 className="text-base font-bold text-brand-900">Cómo se hace</h2>
        {exercise.demoVideo && (
          <video
            key={exercise.demoVideo.src}
            src={exercise.demoVideo.src}
            poster={exercise.demoVideo.poster}
            controls
            playsInline
            preload="metadata"
            aria-label={`Video de una persona haciendo correctamente: ${exercise.name}`}
            className="mt-3 aspect-video w-full rounded-xl bg-brand-900 object-contain"
          />
        )}
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-relaxed text-ink">
          {(spec?.instructions ?? exercise.instructions).map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
        {!spec && exercise.precautions && (
          <p className="mt-3 rounded-xl bg-warn-50 p-3 text-sm leading-relaxed text-warn-800">
            <strong>Precauciones:</strong> {exercise.precautions}
          </p>
        )}
      </Card>

      <Card className="mt-4">
        <h2 className="text-base font-bold text-brand-900">Antes de empezar</h2>
        <ul className="mt-3 space-y-3 text-sm leading-relaxed text-ink">
          <li className="flex gap-3">
            <Ruler className="mt-0.5 size-5 shrink-0 text-brand-600" aria-hidden="true" />
            Apoya el teléfono a la altura del pecho, a unos 2 metros, de modo que se vea tu cuerpo completo.
          </li>
          <li className="flex gap-3">
            <UserRound className="mt-0.5 size-5 shrink-0 text-brand-600" aria-hidden="true" />
            Colócate de frente a la cámara, con ropa que deje ver tus brazos.
          </li>
          <li className="flex gap-3">
            <Sun className="mt-0.5 size-5 shrink-0 text-brand-600" aria-hidden="true" />
            Busca buena luz de frente. Evita tener una ventana detrás de ti.
          </li>
          {spec && (
            <li className="flex gap-3">
              <Camera className="mt-0.5 size-5 shrink-0 text-brand-600" aria-hidden="true" />
              Posición de partida: {spec.startPose}
            </li>
          )}
        </ul>
      </Card>

      {!spec && (
        <Alert tone="info" className="mt-4">
          Este ejercicio <strong>no se evalúa automáticamente</strong>: la cámara solo graba tu video como respaldo, sin
          medir tu movimiento ni contar repeticiones. Tu kinesiólogo/a lo revisará.
        </Alert>
      )}

      <Alert tone="info" className="mt-4">
        <p className="flex items-start gap-2">
          <ShieldCheck className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <span>
            <strong>Tu privacidad:</strong> usamos la cámara solo mientras haces el ejercicio, sin audio
            {spec ? ', y el seguimiento ocurre en tu propio dispositivo' : ''}. Tu video solo se envía a tu kinesiólogo/a si
            tú lo decides al terminar.
          </span>
        </p>
      </Alert>

      <p className="mt-4 text-sm font-medium text-ink">
        Si sientes dolor fuerte o mareo, detente y avisa a tu kinesiólogo/a.
      </p>

      {problem && (
        <Alert tone="warning" title={problem.title} className="mt-4">
          <p className="flex items-start gap-2">
            <CameraOff className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <span>{problem.text}</span>
          </p>
        </Alert>
      )}

      <div className="mt-6 flex flex-col gap-3">
        <Button size="lg" onClick={onRequestCamera} loading={requesting} className="w-full">
          <Camera className="size-5" aria-hidden="true" />
          {requesting ? 'Esperando tu permiso…' : problem ? 'Intentar de nuevo' : 'Activar la cámara y comenzar'}
        </Button>
        {requesting && (
          <p role="status" className="text-center text-sm text-ink-soft">
            Acepta el permiso de cámara que muestra tu navegador.
          </p>
        )}
        <p className="flex items-center justify-center gap-2 text-center text-xs text-ink-soft">
          <Lock className="size-3.5" aria-hidden="true" />
          {spec ? 'Este ejercicio necesita la cámara para guiarte.' : 'Este ejercicio necesita la cámara para grabar tu video.'}{' '}
          <Link to={`${paths.paciente.soporteNuevo}?categoria=camara`} className="font-semibold text-brand-700 underline underline-offset-2">
            ¿Necesitas ayuda?
          </Link>
        </p>
      </div>

      <EmergencyNotice className="mt-6" />
    </div>
  )
}
