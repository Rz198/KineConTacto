import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { CameraOff, TriangleAlert, X } from 'lucide-react'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { ButtonLink } from '@/components/ui/ButtonLink'
import { Card } from '@/components/ui/Card'
import { Dialog } from '@/components/ui/Dialog'
import { EmergencyNotice } from '@/components/ui/EmergencyNotice'
import { TextArea } from '@/components/ui/TextArea'
import { reportActivity } from '@/features/auth/useIdleTimeout'
import { SessionRecorder } from '@/features/vision/recorder'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { cn } from '@/lib/cn'
import { formatClock } from '@/lib/format'
import { paths } from '@/routes/paths'
import { submitExerciseSession } from '@/services/routineService'
import type { Difficulty } from '@/types/clinical'
import type { Routine, RoutineExercise } from '@/types/routine'
import { useCamera } from '../../hooks/useCamera'
import { PainScale } from '../PainScale'
import { DifficultyField } from './DifficultyField'
import { ExerciseIntro } from './ExerciseIntro'
import { FeedbackBanner } from './LiveHud'
import { LiveView, VideoChip } from './LiveView'
import { SessionSaved } from './SessionSaved'

type Step = 'intro' | 'preparando' | 'cuenta' | 'grabando' | 'guardando' | 'resumen' | 'enviado'
type Completion = 'completa' | 'parcial'

const MAX_NOTE = 300
/** Segundos para ponerte en posición después de pulsar «Iniciar». */
const COUNTDOWN_FROM = 5
/** Tope de una grabación: evita dejar la cámara encendida por olvido. */
const MAX_RECORDING_SECONDS = 30 * 60
/** Una grabación más corta que esto no se guarda. */
const MIN_RECORDING_SECONDS = 3
const KEEP_ALIVE_MS = 20_000

const LIVE_STEPS: readonly Step[] = ['preparando', 'cuenta', 'grabando', 'guardando']
const nowSeconds = () => performance.now() / 1000

interface RecordOnlySessionProps {
  routine: Routine
  exercise: RoutineExercise
}

/**
 * Ejercicio sin seguimiento por cámara (video propio de tu kinesiólogo/a): la cámara solo GRABA al paciente como
 * respaldo. No se carga el modelo de visión, no se detectan los 33 puntos del cuerpo y no hay análisis; el video se
 * guarda y se envía igual que los demás (el paciente decide al terminar), pero sin resultados automáticos.
 */
export function RecordOnlySession({ routine, exercise }: RecordOnlySessionProps) {
  useDocumentTitle(exercise.name)
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { status: cameraStatus, stream, request: requestCamera, stop: stopCamera } = useCamera()

  const [step, setStep] = useState<Step>('intro')
  const [count, setCount] = useState(COUNTDOWN_FROM)
  const [elapsed, setElapsed] = useState(0)
  const [aspect, setAspect] = useState(3 / 4)
  const [exitOpen, setExitOpen] = useState(false)
  const [recorderError, setRecorderError] = useState('')
  const [announcement, setAnnouncement] = useState('')
  const [result, setResult] = useState<{ video: Blob | null; videoUrl: string | null; seconds: number } | null>(null)
  const [sentWithVideo, setSentWithVideo] = useState(false)
  const [completion, setCompletion] = useState<Completion | null>(null)
  const [pain, setPain] = useState<number | null>(null)
  const [difficulty, setDifficulty] = useState<Difficulty | null>(null)
  const [note, setNote] = useState('')
  const [errors, setErrors] = useState<{ completion?: string; pain?: string; difficulty?: string }>({})

  const stepRef = useRef<Step>('intro')
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const recorderRef = useRef<SessionRecorder | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const mountedRef = useRef(false)
  const finishingRef = useRef(false)
  const recordingStartRef = useRef(0)
  const startedAtRef = useRef('')
  const thumbnailRef = useRef<string | undefined>(undefined)
  const continueButtonRef = useRef<HTMLButtonElement>(null)

  const go = useCallback((next: Step) => {
    stepRef.current = next
    setStep(next)
  }, [])

  const liveVisible = LIVE_STEPS.includes(step)
  const recording = step === 'grabando'
  const canSaveNow = () =>
    recordingStartRef.current > 0 && nowSeconds() - recordingStartRef.current >= MIN_RECORDING_SECONDS && !recorderError

  // ── Ciclo de vida ──────────────────────────────────────────────────────────
  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      void recorderRef.current?.stop()
    }
  }, [])

  useEffect(() => {
    streamRef.current = stream
  }, [stream])

  // Libera el video local al salir o al reemplazarlo.
  useEffect(() => {
    const url = result?.videoUrl
    return () => {
      if (url) URL.revokeObjectURL(url)
    }
  }, [result])

  // Conecta la cámara con el elemento de video cada vez que aparece en pantalla.
  useEffect(() => {
    const video = videoRef.current
    if (!liveVisible || !video || !stream) return
    if (video.srcObject !== stream) video.srcObject = stream
    const onReady = () => {
      if (video.videoWidth > 0 && video.videoHeight > 0) setAspect(video.videoWidth / video.videoHeight)
    }
    video.addEventListener('loadedmetadata', onReady)
    video.addEventListener('playing', onReady)
    if (video.readyState >= 1) onReady()
    void video.play().catch(() => undefined)
    return () => {
      video.removeEventListener('loadedmetadata', onReady)
      video.removeEventListener('playing', onReady)
    }
  }, [liveVisible, stream])

  /** La cámara se pide solo al pulsar el botón, después de explicar para qué se usa. */
  async function onRequestCamera() {
    const ok = await requestCamera()
    if (!ok || !mountedRef.current) return
    recorderRef.current = new SessionRecorder()
    finishingRef.current = false
    recordingStartRef.current = 0
    setRecorderError('')
    go('preparando')
  }

  const startSession = useCallback(() => {
    if (stepRef.current !== 'preparando') return
    setCount(COUNTDOWN_FROM)
    go('cuenta')
  }, [go])

  const beginCapture = useCallback(() => {
    startedAtRef.current = new Date().toISOString()
    recordingStartRef.current = nowSeconds()
    setElapsed(0)
    const recorder = recorderRef.current
    if (streamRef.current && recorder) {
      const ok = recorder.start(streamRef.current)
      setRecorderError(ok ? '' : recorder.error || 'No se pudo iniciar la grabación.')
    }
    go('grabando')
  }, [go])

  const captureThumbnail = useCallback(() => {
    const video = videoRef.current
    if (!video || video.videoWidth <= 0 || video.videoHeight <= 0) return
    try {
      const width = 320
      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = Math.round((width * video.videoHeight) / video.videoWidth)
      canvas.getContext('2d')?.drawImage(video, 0, 0, canvas.width, canvas.height)
      thumbnailRef.current = canvas.toDataURL('image/jpeg', 0.7)
    } catch {
      thumbnailRef.current = undefined
    }
  }, [])

  const finishSession = useCallback(async () => {
    const recorder = recorderRef.current
    if (finishingRef.current) return
    finishingRef.current = true
    const seconds = Math.max(0, nowSeconds() - recordingStartRef.current)
    go('guardando')
    setExitOpen(false)
    if (!thumbnailRef.current) captureThumbnail()
    const video = (await recorder?.stop()) ?? null
    stopCamera()
    if (!mountedRef.current) return
    setResult({ video, videoUrl: video ? URL.createObjectURL(video) : null, seconds })
    go('resumen')
  }, [captureThumbnail, go, stopCamera])

  // Cuenta regresiva antes de empezar a grabar.
  useEffect(() => {
    if (step !== 'cuenta') return
    setAnnouncement(count > 0 ? String(count) : 'Ya')
    if (count <= 0) {
      beginCapture()
      return
    }
    const timer = setTimeout(() => setCount((value) => value - 1), 1000)
    return () => clearTimeout(timer)
  }, [step, count, beginCapture])

  // Tiempo grabado y tope de seguridad; la portada se toma unos segundos después de empezar.
  useEffect(() => {
    if (!recording) return
    const timer = setInterval(() => {
      const seconds = nowSeconds() - recordingStartRef.current
      setElapsed(Math.floor(seconds))
      if (seconds > MAX_RECORDING_SECONDS) void finishSession()
    }, 500)
    const thumb = setTimeout(captureThumbnail, 2000)
    return () => {
      clearInterval(timer)
      clearTimeout(thumb)
    }
  }, [recording, finishSession, captureThumbnail])

  // Mientras la cámara está activa se evita que la sesión caduque por inactividad.
  useEffect(() => {
    if (!liveVisible) return
    const timer = setInterval(reportActivity, KEEP_ALIVE_MS)
    return () => clearInterval(timer)
  }, [liveVisible])

  // Mantiene la pantalla encendida mientras se graba.
  useEffect(() => {
    if (!liveVisible || !('wakeLock' in navigator)) return
    let sentinel: WakeLockSentinel | null = null
    let cancelled = false
    const acquire = () => {
      navigator.wakeLock
        .request('screen')
        .then((lock) => {
          if (cancelled) void lock.release()
          else sentinel = lock
        })
        .catch(() => undefined)
    }
    const onVisible = () => {
      if (document.visibilityState === 'visible') acquire()
    }
    acquire()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      cancelled = true
      document.removeEventListener('visibilitychange', onVisible)
      void sentinel?.release()
    }
  }, [liveVisible])

  // Avisa antes de cerrar la pestaña si hay una grabación sin guardar.
  useEffect(() => {
    if (!recording && step !== 'resumen') return
    const onBeforeUnload = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [recording, step])

  // ── Envío ──────────────────────────────────────────────────────────────────
  const mutation = useMutation({
    mutationFn: submitExerciseSession,
    onSuccess: async (_receipt, variables) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['routine'] }),
        queryClient.invalidateQueries({ queryKey: ['progress'] }),
        queryClient.invalidateQueries({ queryKey: ['treatment-summary'] }),
        queryClient.invalidateQueries({ queryKey: ['videos'] }),
        queryClient.invalidateQueries({ queryKey: ['patient-record'] }),
      ])
      setSentWithVideo(variables.sendVideo)
      go('enviado')
    },
  })

  function submit(sendVideo: boolean) {
    const next: typeof errors = {}
    if (completion === null) next.completion = 'Cuéntanos si completaste el ejercicio.'
    if (pain === null) next.pain = 'Elige cuánto dolor sentiste.'
    if (difficulty === null) next.difficulty = 'Cuéntanos qué tan difícil te resultó.'
    setErrors(next)
    if (!result || completion === null || pain === null || difficulty === null) return
    const done = completion === 'completa'
    const withVideo = sendVideo && result.video !== null
    mutation.mutate({
      exerciseId: exercise.id,
      specId: null,
      exerciseName: exercise.name,
      startedAt: startedAtRef.current || new Date().toISOString(),
      repsCompleted: done ? exercise.sets * exercise.reps : 0,
      setsCompleted: done ? exercise.sets : 0,
      completion,
      pain,
      difficulty,
      note: note.trim() || undefined,
      sendVideo: withVideo,
      video: withVideo ? (result.video ?? undefined) : undefined,
      videoSeconds: withVideo ? Math.round(result.seconds) : undefined,
      thumbnail: withVideo ? thumbnailRef.current : undefined,
      // Sin análisis: no hay visión computacional en este ejercicio.
    })
  }

  // ── Pantallas ──────────────────────────────────────────────────────────────
  if (step === 'intro') {
    return <ExerciseIntro exercise={exercise} spec={null} status={cameraStatus} onRequestCamera={() => void onRequestCamera()} />
  }

  if (step === 'enviado') {
    const nextId = routine.nextExerciseId && routine.nextExerciseId !== exercise.id ? routine.nextExerciseId : null
    return (
      <SessionSaved
        nextId={nextId}
        message={
          sentWithVideo
            ? 'Enviamos tu video a tu kinesiólogo/a. Lo revisará y te responderá si hay algo que ajustar.'
            : 'Guardamos tu registro. Tu video no se envió y se borró de tu dispositivo.'
        }
      />
    )
  }

  if (step === 'resumen' && result) {
    const options: { value: Completion; label: string }[] = [
      { value: 'completa', label: 'Lo completé' },
      { value: 'parcial', label: 'Hice solo una parte' },
    ]
    return (
      <div className="mx-auto w-full max-w-2xl px-4 pb-12 pt-6">
        <header>
          <p className="text-xs font-bold uppercase tracking-widest text-leaf-700">Ejercicio terminado</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-brand-900">¡Buen trabajo!</h1>
          <p className="mt-1 text-sm text-ink-soft">{exercise.name}</p>
        </header>

        {result.videoUrl && (
          <Card className="mt-5">
            <h2 className="text-base font-bold text-brand-900">Tu video</h2>
            <video
              src={result.videoUrl}
              controls
              playsInline
              preload="metadata"
              className="mt-3 aspect-video w-full rounded-xl bg-black"
              aria-label="Tu video del ejercicio"
            />
            <p className="mt-3 text-sm text-ink-soft">
              Este ejercicio no se evalúa automáticamente: tu kinesiólogo/a verá el video, sin análisis de movimiento.
            </p>
          </Card>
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
          {result.video ? (
            <>
              <Button size="lg" loading={mutation.isPending} onClick={() => submit(true)}>
                Guardar y enviar el video
              </Button>
              <Button size="lg" variant="outline" disabled={mutation.isPending} onClick={() => submit(false)}>
                Guardar sin enviar el video
              </Button>
              <p className="text-center text-xs text-ink-soft">
                Si no lo envías, el video se borra de tu dispositivo al cerrar esta pantalla.
              </p>
            </>
          ) : (
            <>
              <Button size="lg" loading={mutation.isPending} onClick={() => submit(false)}>
                Guardar
              </Button>
              <p className="text-center text-xs text-ink-soft">En este dispositivo no se pudo grabar el video.</p>
            </>
          )}
          <p className="flex items-center justify-center gap-2 text-center text-xs text-ink-soft">
            <TriangleAlert className="size-3.5" aria-hidden="true" />
            Si sientes dolor fuerte o mareo, detente y avisa a tu kinesiólogo/a.
          </p>
        </div>

        <EmergencyNotice className="mt-6" />
      </div>
    )
  }

  // Etapas con la cámara encendida (preparación, cuenta regresiva, grabación).
  const cameraLost = cameraStatus !== 'activa' && cameraStatus !== 'solicitando' && step !== 'guardando'

  return (
    <div className="min-h-dvh bg-canvas">
      <div role="status" aria-live="polite" className="sr-only">
        {announcement}
      </div>

      <header className="border-b border-line bg-white">
        <div className="mx-auto flex h-14 max-w-2xl items-center justify-between gap-3 px-4">
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-brand-900">{exercise.name}</p>
            <p className="text-xs text-ink-soft">
              {exercise.sets} series de {exercise.reps}
            </p>
          </div>
          {step !== 'guardando' && (
            <Button variant="ghost" onClick={() => (recording ? setExitOpen(true) : navigate(paths.paciente.rutina))}>
              <X className="size-4" aria-hidden="true" />
              Salir
            </Button>
          )}
        </div>
      </header>

      <main className="mx-auto flex max-w-2xl flex-col gap-4 px-4 pb-10 pt-4">
        <LiveView
          videoRef={videoRef}
          canvasRef={canvasRef}
          aspect={aspect}
          onMetadata={(video) => {
            if (video.videoWidth > 0 && video.videoHeight > 0) setAspect(video.videoWidth / video.videoHeight)
          }}
          loadingLabel={step === 'guardando' ? 'Guardando tu video…' : undefined}
          topRight={recording ? <VideoChip large>{formatClock(elapsed)}</VideoChip> : null}
          bottomLeft={
            recording && !recorderError ? (
              <VideoChip>
                <span className="mr-1.5 inline-block size-2.5 animate-pulse rounded-full bg-red-500" aria-hidden="true" />
                Grabando
              </VideoChip>
            ) : null
          }
          center={
            step === 'cuenta' ? (
              <span aria-hidden="true" className="text-8xl font-bold text-white [text-shadow:0_2px_12px_rgba(0,0,0,0.7)]">
                {count > 0 ? count : '¡Ya!'}
              </span>
            ) : null
          }
        />

        {recorderError && recording && (
          <Alert tone="warning" title="No se está grabando el video">
            {recorderError} Puedes terminar el ejercicio y registrar cómo te fue, pero no podrás enviar el video.
          </Alert>
        )}

        {cameraLost ? (
          <div className="flex flex-col gap-3">
            <Alert tone="danger" title="Se perdió la señal de la cámara">
              <p className="flex items-start gap-2">
                <CameraOff className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                <span>Otra aplicación pudo tomarla o se desconectó. Cierra lo que la esté usando y vuelve a intentarlo.</span>
              </p>
            </Alert>
            {recording && canSaveNow() && (
              <Button size="lg" onClick={() => void finishSession()}>
                Guardar lo que alcancé a grabar
              </Button>
            )}
            <ButtonLink to={paths.paciente.rutina} variant="outline" size="lg">
              Volver a mi rutina
            </ButtonLink>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {(step === 'preparando' || step === 'cuenta') && (
              <>
                <FeedbackBanner
                  feedback={
                    step === 'cuenta'
                      ? { code: 'countdown', tone: 'good', message: 'Prepárate, ya comenzamos.' }
                      : { code: 'no-tracking', tone: 'info', message: 'Sin seguimiento de movimiento: solo se grabará tu video.' }
                  }
                />
                {step === 'preparando' && (
                  <div className="flex flex-col gap-2">
                    <Button size="lg" onClick={startSession}>
                      Iniciar
                    </Button>
                    <p className="text-center text-xs text-ink-soft">
                      Al pulsar empieza una cuenta regresiva de {COUNTDOWN_FROM} segundos para que te pongas en posición;
                      luego se graba tu video. Asegúrate de que se vea tu cuerpo completo.
                    </p>
                  </div>
                )}
                <Link
                  to={paths.paciente.rutina}
                  className="inline-flex min-h-11 items-center justify-center text-sm font-semibold text-brand-700 underline underline-offset-4"
                >
                  Cancelar y volver a mi rutina
                </Link>
              </>
            )}

            {recording && (
              <>
                <FeedbackBanner feedback={{ code: 'no-tracking', tone: 'info', message: 'Grabando tu video. Haz el ejercicio con calma.' }} />
                <p className="text-center text-xs text-ink-soft">
                  Las repeticiones no se cuentan en este ejercicio; tu kinesiólogo/a verá el video. Si sientes dolor fuerte o
                  mareo, detente y avisa.
                </p>
                <Button size="lg" onClick={() => (canSaveNow() ? void finishSession() : setExitOpen(true))}>
                  Finalizar y guardar video
                </Button>
              </>
            )}
          </div>
        )}
      </main>

      <Dialog
        open={exitOpen}
        onClose={() => setExitOpen(false)}
        title="¿Terminar el ejercicio?"
        initialFocusRef={continueButtonRef}
        actions={
          <>
            {canSaveNow() ? (
              <Button variant="outline" onClick={() => void finishSession()}>
                Terminar y guardar
              </Button>
            ) : (
              <Button variant="outline" onClick={() => navigate(paths.paciente.rutina)}>
                Salir sin guardar
              </Button>
            )}
            <Button ref={continueButtonRef} onClick={() => setExitOpen(false)}>
              Seguir ejercitando
            </Button>
          </>
        }
      >
        {canSaveNow()
          ? 'Guardaremos el video que grabaste hasta ahora. Después podrás decidir si lo envías.'
          : 'Todavía no hay una grabación suficiente. Si sales ahora no se guarda nada.'}
      </Dialog>
    </div>
  )
}
