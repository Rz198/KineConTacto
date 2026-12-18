import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Camera, CircleCheck, Circle, Clock, MessageCircle, Play } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Badge } from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import { ProgressBar } from '@/components/ui/Progress'
import { Alert } from '@/components/ui/Alert'
import { ErrorState, Skeleton } from '@/components/ui/StateViews'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { blocksRoutineToday } from '@/lib/pain'
import { paths } from '@/routes/paths'
import { getMyRoutine } from '@/services/routineService'
import type { Routine, RoutineExercise } from '@/types/routine'
import { PainAdvice, PainCheckInCard, PainCheckInDone } from '../components/PainCheckInCard'

function RutinaSkeleton() {
  return (
    <div role="status" aria-label="Cargando tu rutina" className="flex flex-col gap-4">
      <Skeleton className="h-24" />
      <Skeleton className="h-56" />
      <Skeleton className="h-20" />
      <Skeleton className="h-20" />
    </div>
  )
}

function ExerciseRow({ exercise, isNext }: { exercise: RoutineExercise; isNext: boolean }) {
  const done = exercise.status === 'completado'
  return (
    <li>
      <Card className="flex items-center gap-4 p-4">
        {done ? (
          <CircleCheck className="size-6 shrink-0 text-leaf-700" aria-hidden="true" />
        ) : (
          <Circle className="size-6 shrink-0 text-ink-soft" aria-hidden="true" />
        )}
        <div className="min-w-0 flex-1">
          <p className="font-bold text-brand-900">{exercise.name}</p>
          <p className="text-sm text-ink-soft">
            {exercise.sets} series de {exercise.reps} repeticiones
          </p>
        </div>
        {done ? (
          <Badge tone="success" icon={CircleCheck}>
            Hecho
          </Badge>
        ) : isNext ? (
          <Badge tone="info">Sigue</Badge>
        ) : (
          <Badge>Pendiente</Badge>
        )}
      </Card>
    </li>
  )
}

function RoutineView({ routine }: { routine: Routine }) {
  const total = routine.exercises.length
  const next = routine.exercises.find((exercise) => exercise.id === routine.nextExerciseId) ?? null
  const progress = total > 0 ? (routine.completedCount / total) * 100 : 0
  const checkIn = routine.todayPainCheckIn
  // Sin dolor registrado hoy no se puede comenzar. Si ya terminó toda la rutina no hay nada que preguntar.
  const mustCheckIn = checkIn === null && next !== null
  // Con el dolor máximo hoy no se hacen ejercicios.
  const blockedToday = checkIn !== null && blocksRoutineToday(checkIn.pain)

  return (
    <div className="flex flex-col gap-4">
      <header>
        <p className="text-xs font-bold uppercase tracking-widest text-leaf-700">Mi rutina de hoy</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-brand-900">{routine.treatmentName}</h1>
        <p className="mt-1 text-sm text-ink-soft">
          {routine.phaseName ? `${routine.phaseName} · ` : ''}Indicada por {routine.therapistName}
        </p>
      </header>

      <Card className="p-5">
        <ProgressBar
          value={progress}
          label={`${routine.completedCount} de ${total} ejercicios`}
        />
      </Card>

      {routine.followUpReminder && (
        <Alert tone="info" title={`Hace ${routine.followUpReminder.daysInactive} días que no haces tus ejercicios`}>
          Retomar hoy, aunque sea de a poco, ayuda a mantener tu avance. Si algo te lo ha impedido (dolor, falta de tiempo o dudas),
          cuéntaselo a tu kinesiólogo/a por el chat.
          <Link to={paths.paciente.chat} className="mt-2 flex w-fit items-center gap-1.5 font-semibold text-brand-700 underline underline-offset-2">
            <MessageCircle className="size-4" aria-hidden="true" />
            Escribir a mi kinesiólogo/a
          </Link>
          <span className="mt-2 block text-xs text-ink-soft">Aviso automático de KineConTacto. Desaparece cuando retomas tu rutina.</span>
        </Alert>
      )}

      {mustCheckIn && <PainCheckInCard />}
      {checkIn && next && (
        <>
          <PainCheckInDone checkIn={checkIn} />
          <PainAdvice pain={checkIn.pain} />
        </>
      )}

      {next && blockedToday ? null : next ? (
        <Card className={mustCheckIn ? 'p-6' : 'border-brand-600/40 p-6'}>
          <p className="text-xs font-bold uppercase tracking-widest text-leaf-700">Siguiente ejercicio</p>
          <h2 className="mt-1 text-xl font-bold tracking-tight text-brand-900">{next.name}</h2>
          <p className="mt-2 text-sm leading-relaxed text-ink-soft">{next.summary}</p>
          <p className="mt-3 flex items-center gap-2 text-sm font-medium text-ink">
            <Clock className="size-4 text-brand-600" aria-hidden="true" />
            {next.sets} series de {next.reps} · unos {next.estimatedMinutes} minutos
          </p>
          {mustCheckIn ? (
            <>
              <Button size="lg" className="mt-5 w-full" disabled aria-describedby="falta-dolor">
                <Play className="size-4" aria-hidden="true" />
                Comenzar ejercicio
              </Button>
              <p id="falta-dolor" className="mt-2 text-sm font-medium text-ink-soft">
                Primero marca tu dolor de hoy para poder comenzar.
              </p>
            </>
          ) : (
            <Link
              to={paths.paciente.ejercicio(next.id)}
              className="mt-5 inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-brand-600 px-5 text-base font-semibold text-white hover:bg-brand-700 active:bg-brand-800"
            >
              <Play className="size-4" aria-hidden="true" />
              Comenzar ejercicio
            </Link>
          )}
          <p className="mt-3 flex items-start gap-2 text-xs text-ink-soft">
            <Camera className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
            Necesitarás permitir el acceso a la cámara. Se usa solo durante el ejercicio.
          </p>
        </Card>
      ) : (
        <Alert tone="success" title="¡Terminaste tu rutina de hoy!">
          Completaste todos los ejercicios indicados. Tu kinesiólogo/a verá tu avance.
        </Alert>
      )}

      <section aria-labelledby="lista-ejercicios">
        <h2 id="lista-ejercicios" className="mb-3 text-base font-bold text-brand-900">
          Todos los ejercicios
        </h2>
        <ul className="flex flex-col gap-3">
          {routine.exercises.map((exercise) => (
            <ExerciseRow key={exercise.id} exercise={exercise} isNext={exercise.id === routine.nextExerciseId && !blockedToday} />
          ))}
        </ul>
      </section>
    </div>
  )
}

export function RutinaPage() {
  useDocumentTitle('Mi rutina')
  const query = useQuery({ queryKey: ['routine'], queryFn: getMyRoutine })

  if (query.isPending) return <RutinaSkeleton />
  if (query.isError) {
    return (
      <ErrorState
        title="No pudimos cargar tu rutina"
        message="Revisa tu conexión e inténtalo de nuevo."
        onRetry={() => void query.refetch()}
      />
    )
  }
  return <RoutineView routine={query.data} />
}
