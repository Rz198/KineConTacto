import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import type { PoseLandmarker } from '@mediapipe/tasks-vision'
import { CameraOff, Info, X } from 'lucide-react'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { ButtonLink } from '@/components/ui/ButtonLink'
import { Card } from '@/components/ui/Card'
import { Dialog } from '@/components/ui/Dialog'
import { ErrorState, Skeleton } from '@/components/ui/StateViews'
import { reportActivity } from '@/features/auth/useIdleTimeout'
import { ExerciseAnalyzer, type LiveState } from '@/features/vision/analyzer'
import { clearPose, drawPose } from '@/features/vision/drawing'
import { EXERCISES, isExerciseId } from '@/features/vision/exercises'
import { emptyStats, errorText, verror, vlog, vwarn, type PipelineStats } from '@/features/vision/diagnostics'
import {
  detectPose,
  EMPTY_FRAME,
  engineDelegate,
  isWebGLError,
  loadPoseLandmarker,
  switchToCpu,
  WEBGL_HELP,
  webglReport,
} from '@/features/vision/poseEngine'
import { SessionRecorder } from '@/features/vision/recorder'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { blocksRoutineToday } from '@/lib/pain'
import { paths } from '@/routes/paths'
import { getMyRoutine, submitExerciseSession } from '@/services/routineService'
import type { Routine, RoutineExercise } from '@/types/routine'
import type { ExerciseId, VideoAnalysis } from '@/types/vision'
import { ExerciseIntro } from '../components/exercise/ExerciseIntro'
import { DebugPanel } from '../components/exercise/DebugPanel'
import { FeedbackBanner, MovementGauge, SetRepCounter } from '../components/exercise/LiveHud'
import { LiveView, VideoChip } from '../components/exercise/LiveView'
import { RecordOnlySession } from '../components/exercise/RecordOnlySession'
import { SessionSaved } from '../components/exercise/SessionSaved'
import { SessionSummary, type SummaryValues } from '../components/exercise/SessionSummary'
import { useCamera } from '../hooks/useCamera'

type Step = 'intro' | 'preparando' | 'cuenta' | 'ejercicio' | 'descanso' | 'guardando' | 'resumen' | 'enviado'
type EngineStatus = 'cargando' | 'listo' | 'error'

/** Segundos para ponerte en posición después de pulsar «Iniciar». */
const COUNTDOWN_FROM = 5
const REST_SECONDS = 30
/** Tope de una sesión: evita dejar la cámara encendida por olvido. */
const MAX_SESSION_SECONDS = 30 * 60
const KEEP_ALIVE_MS = 20_000
const UI_EVERY_MS = 100
const ANNOUNCE_EVERY_MS = 2500
/** Errores seguidos al analizar cuadros antes de cambiar de GPU a CPU (o de avisar). */
const MAX_DETECT_ERRORS = 8
/** Si pasa este tiempo sin cuadros con la cámara activa, el bucle cambia de método. */
const WATCHDOG_MS = 2500

const LIVE_STEPS: readonly Step[] = ['preparando', 'cuenta', 'ejercicio', 'descanso', 'guardando']

interface SessionResult {
  analysis: VideoAnalysis
  video: Blob | null
  videoUrl: string | null
}

const nowSeconds = () => performance.now() / 1000

/** Ejercicio con seguimiento por cámara: tiene reglas de evaluación (specId). */
type TrackedExercise = RoutineExercise & { specId: ExerciseId }

function isTracked(exercise: RoutineExercise): exercise is TrackedExercise {
  return exercise.specId !== null && isExerciseId(exercise.specId)
}

interface ExerciseSessionProps {
  routine: Routine
  exercise: TrackedExercise
}

function ExerciseSession({ routine, exercise }: ExerciseSessionProps) {
  const spec = EXERCISES[exercise.specId]
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { status: cameraStatus, stream, request: requestCamera, stop: stopCamera } = useCamera()
  useDocumentTitle(exercise.name)

  const [step, setStep] = useState<Step>('intro')
  const [live, setLive] = useState<LiveState | null>(null)
  const [engine, setEngine] = useState<EngineStatus>('cargando')
  const [videoReady, setVideoReady] = useState(false)
  const [aspect, setAspect] = useState(3 / 4)
  const [count, setCount] = useState(COUNTDOWN_FROM)
  const [restLeft, setRestLeft] = useState(REST_SECONDS)
  const [exitOpen, setExitOpen] = useState(false)
  const [result, setResult] = useState<SessionResult | null>(null)
  const [sentWithVideo, setSentWithVideo] = useState(false)
  const [announcement, setAnnouncement] = useState('')
  const [engineError, setEngineError] = useState('')
  const [recorderError, setRecorderError] = useState('')
  /** El motor no pudo iniciar: se permite grabar y enviar el video sin análisis de movimiento. */
  const [noTracking, setNoTracking] = useState(false)

  const stepRef = useRef<Step>('intro')
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const analyzerRef = useRef<ExerciseAnalyzer | null>(null)
  const recorderRef = useRef<SessionRecorder | null>(null)
  const landmarkerRef = useRef<PoseLandmarker | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const mountedRef = useRef(false)
  const finishingRef = useRef(false)
  const sessionStartRef = useRef(0)
  const startedAtRef = useRef('')
  const thumbnailRef = useRef<string | undefined>(undefined)
  const lastTimestampRef = useRef(0)
  const lastUiRef = useRef<LiveState | null>(null)
  const lastUiAtRef = useRef(0)
  const lastAnnounceRef = useRef({ code: '', at: 0 })
  const continueButtonRef = useRef<HTMLButtonElement>(null)
  const statsRef = useRef<PipelineStats>(emptyStats())

  const go = useCallback((next: Step) => {
    stepRef.current = next
    setStep(next)
  }, [])

  const liveVisible = LIVE_STEPS.includes(step)
  // Con video grabado de al menos 3 s se puede guardar aunque aún no haya repeticiones contadas.
  /** Se evalúa en el momento (no en el render): el tiempo grabado cambia sin que React vuelva a dibujar. */
  const canSaveNow = () =>
    (live?.totalReps ?? 0) > 0 || (sessionStartRef.current > 0 && nowSeconds() - sessionStartRef.current >= 3 && !recorderError)
  const capturing = step === 'ejercicio' || step === 'descanso'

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

  // ── Motor de seguimiento ───────────────────────────────────────────────────
  const startEngine = useCallback(() => {
    if (landmarkerRef.current) {
      setEngine('listo')
      return
    }
    setEngine('cargando')
    setEngineError('')
    statsRef.current.engine = 'cargando'
    statsRef.current.engineError = ''
    loadPoseLandmarker()
      .then((landmarker) => {
        if (!mountedRef.current) return
        landmarkerRef.current = landmarker
        statsRef.current.engine = 'listo'
        statsRef.current.engineDelegate = engineDelegate() ?? '—'
        statsRef.current.webgl = `${webglReport().version} · ${webglReport().renderer}`
        setEngine('listo')
      })
      .catch((error: unknown) => {
        const text = errorText(error)
        statsRef.current.engine = 'error'
        statsRef.current.engineError = text
        statsRef.current.webgl = webglReport().ok ? `${webglReport().version} · ${webglReport().renderer}` : 'NO disponible'
        if (!mountedRef.current) return
        setEngineError(text)
        setEngine('error')
      })
  }, [])

  /** Se pide la cámara solo al pulsar el botón; el motor se carga en paralelo para ganar tiempo. */
  async function onRequestCamera() {
    vlog('botón «Comenzar ejercicio»: pidiendo cámara y cargando motor')
    startEngine()
    const ok = await requestCamera()
    if (!ok || !mountedRef.current) {
      vwarn('la cámara no quedó activa')
      return
    }
    analyzerRef.current = new ExerciseAnalyzer(
      spec,
      { sets: exercise.sets, repsPerSet: exercise.reps, target: exercise.target },
      routine.affectedSide,
    )
    recorderRef.current = new SessionRecorder()
    finishingRef.current = false
    lastUiRef.current = null
    setRecorderError('')
    vlog('cámara activa: analizador y grabadora creados')
    go('preparando')
  }

  /** Cuando el video ya tiene dimensiones se ajusta la proporción y se habilita el bucle de cuadros. */
  const handleMetadata = useCallback((video: HTMLVideoElement) => {
    if (video.videoWidth <= 0 || video.videoHeight <= 0) return
    setAspect(video.videoWidth / video.videoHeight)
    const size = `${video.videoWidth}×${video.videoHeight}`
    if (statsRef.current.videoSize !== size) {
      statsRef.current.videoSize = size
      vlog('el <video> tiene metadatos', { ancho: video.videoWidth, alto: video.videoHeight, readyState: video.readyState })
    }
    setVideoReady(true)
  }, [])

  // Conecta la cámara con el elemento de video cada vez que aparece en pantalla.
  useEffect(() => {
    const video = videoRef.current
    if (!liveVisible || !video || !stream) return
    if (video.srcObject !== stream) {
      video.srcObject = stream
      const settings = stream.getVideoTracks()[0]?.getSettings()
      vlog('cámara conectada al <video>', { ancho: settings?.width, alto: settings?.height, fps: settings?.frameRate })
    }
    // Si el evento "loadedmetadata" ocurrió antes de enganchar el escuchador (o React lo perdió), se comprueba a mano.
    const onReady = () => handleMetadata(video)
    video.addEventListener('loadedmetadata', onReady)
    video.addEventListener('loadeddata', onReady)
    video.addEventListener('playing', onReady)
    if (video.readyState >= 1) onReady()
    video
      .play()
      .then(() => vlog('video reproduciendo'))
      .catch((error: unknown) => vwarn('video.play() falló', errorText(error)))
    return () => {
      video.removeEventListener('loadedmetadata', onReady)
      video.removeEventListener('loadeddata', onReady)
      video.removeEventListener('playing', onReady)
    }
  }, [liveVisible, stream, handleMetadata])

  /** El paciente decide cuándo empezar: cuenta regresiva y luego grabación, sin esperar a que el análisis lo autorice. */
  const startSession = useCallback(() => {
    if (stepRef.current !== 'preparando') return
    vlog('botón «Iniciar»: comienza la cuenta regresiva')
    setCount(COUNTDOWN_FROM)
    go('cuenta')
  }, [go])

  // ── Transiciones ───────────────────────────────────────────────────────────
  const beginCapture = useCallback(() => {
    const analyzer = analyzerRef.current
    if (!analyzer) return
    const now = nowSeconds()
    analyzer.beginCapture(now)
    sessionStartRef.current = now
    startedAtRef.current = new Date().toISOString()
    const recorder = recorderRef.current
    if (streamRef.current && recorder) {
      const ok = recorder.start(streamRef.current)
      setRecorderError(ok ? '' : recorder.error || 'No se pudo iniciar la grabación.')
    }
    vlog('comienza el ejercicio (análisis y grabación)')
    go('ejercicio')
  }, [go])

  const startRest = useCallback(() => {
    const now = nowSeconds()
    analyzerRef.current?.pause(now)
    recorderRef.current?.pause()
    setRestLeft(REST_SECONDS)
    go('descanso')
  }, [go])

  const endRest = useCallback(() => {
    const now = nowSeconds()
    analyzerRef.current?.nextSet()
    analyzerRef.current?.resume(now)
    recorderRef.current?.resume()
    go('ejercicio')
  }, [go])

  const finishSession = useCallback(async () => {
    const analyzer = analyzerRef.current
    const recorder = recorderRef.current
    if (!analyzer || finishingRef.current) return
    finishingRef.current = true
    const wasResting = stepRef.current === 'descanso'
    const now = nowSeconds()
    go('guardando')
    setExitOpen(false)
    if (wasResting) {
      analyzer.resume(now)
      recorder?.resume()
    }
    const analysis = analyzer.finish(now)
    const video = (await recorder?.stop()) ?? null
    stopCamera()
    if (!mountedRef.current) return
    setResult({ analysis, video, videoUrl: video ? URL.createObjectURL(video) : null })
    go('resumen')
  }, [go, stopCamera])

  const captureThumbnail = useCallback((video: HTMLVideoElement) => {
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

  // ── Bucle de cuadros: detecta, analiza y dibuja ────────────────────────────
  // Se inicia solo cuando están listos, en cadena: cámara → <video> con metadatos → modelo → canvas → analizador.
  useEffect(() => {
    const stats = statsRef.current
    if (!liveVisible || step === 'guardando') return
    if (engine !== 'listo' || !videoReady) {
      vlog('bucle en espera', { motor: engine, videoListo: videoReady })
      return
    }
    const video = videoRef.current
    const canvas = canvasRef.current
    const landmarker = landmarkerRef.current
    const analyzer = analyzerRef.current
    const ctx = canvas?.getContext('2d')
    if (!video || !canvas || !landmarker || !analyzer || !ctx) {
      vwarn('bucle no iniciado: falta un elemento', {
        video: !!video,
        canvas: !!canvas,
        contexto2d: !!ctx,
        detector: !!landmarker,
        analizador: !!analyzer,
      })
      return
    }

    let stopped = false
    let handle = 0
    let lastVideoTime = -1
    let consecutiveErrors = 0
    let emptyStreak = 0
    let lastFrameAt = performance.now()
    let fpsFrames = 0
    let fpsSince = performance.now()
    let lastStage = ''
    // requestVideoFrameCallback no existe (o no siempre avisa) en todos los navegadores: si falta o se queda
    // callado, se usa requestAnimationFrame comparando el tiempo del video.
    const rvfc = video as unknown as {
      requestVideoFrameCallback?: (callback: () => void) => number
      cancelVideoFrameCallback?: (handle: number) => void
    }
    let mode: 'rvfc' | 'raf' = typeof rvfc.requestVideoFrameCallback === 'function' ? 'rvfc' : 'raf'
    stats.loop = mode
    vlog(`bucle de cuadros iniciado (${mode})`, { delegado: engineDelegate(), video: `${video.videoWidth}×${video.videoHeight}` })

    const handleState = (state: LiveState) => {
      const current = stepRef.current
      if (state.stage !== lastStage) {
        lastStage = state.stage
        vlog(`etapa del análisis: ${state.stage}`, state.feedback.message)
      }
      if (current === 'ejercicio') {
        if (state.totalReps >= 1 && !thumbnailRef.current) captureThumbnail(video)
        if (state.allSetsComplete) void finishSession()
        else if (state.setComplete) startRest()
      }
    }

    /** Un detector que falla en cada cuadro dejaba la pantalla "congelada" sin avisar: se cambia de GPU a CPU o se informa. */
    const recover = () => {
      stopped = true
      const webglProblem = isWebGLError(stats.lastDetectError)
      // Si falla WebGL, el modo CPU de MediaPipe falla igual (también lo usa para leer el video): no se reintenta.
      if (engineDelegate() === 'GPU' && !webglProblem) {
        vwarn('la GPU falla al analizar cuadros; se cambia a CPU', stats.lastDetectError)
        try {
          landmarker.close()
        } catch {
          // El detector ya estaba inutilizable.
        }
        landmarkerRef.current = null
        switchToCpu()
        stats.detectErrors = 0
        startEngine()
      } else {
        const detail = `El detector falló ${MAX_DETECT_ERRORS} veces seguidas: ${stats.lastDetectError}`
        const text = webglProblem ? `${WEBGL_HELP} (${detail})` : detail
        verror('el detector no logra analizar cuadros', text)
        try {
          landmarker.close()
        } catch {
          // El detector ya estaba inutilizable.
        }
        landmarkerRef.current = null
        switchToCpu() // «Reintentar» crea un detector nuevo en vez de reutilizar el que falla
        stats.engine = 'error'
        stats.engineError = text
        setEngineError(text)
        setEngine('error')
      }
    }

    const process = () => {
      stats.videoState = `readyState ${video.readyState}${video.paused ? ' · en pausa' : ''}`
      if (video.readyState < 2 || video.videoWidth === 0) return
      if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
        canvas.width = video.videoWidth
        canvas.height = video.videoHeight
        vlog('canvas ajustado al video', { ancho: canvas.width, alto: canvas.height })
      }
      stats.canvasSize = `${canvas.width}×${canvas.height} (CSS ${canvas.clientWidth}×${canvas.clientHeight})`
      lastFrameAt = performance.now()
      const nowMs = lastFrameAt
      const timestamp = Math.max(lastTimestampRef.current + 1, nowMs)
      lastTimestampRef.current = timestamp
      let frame = EMPTY_FRAME
      try {
        frame = detectPose(landmarker, video, timestamp)
        consecutiveErrors = 0
      } catch (error) {
        consecutiveErrors += 1
        stats.detectErrors += 1
        stats.lastDetectError = errorText(error)
        if (stats.detectErrors === 1) verror('detectForVideo lanzó un error (se cuenta como "sin persona")', error)
        if (consecutiveErrors >= MAX_DETECT_ERRORS) {
          recover()
          return
        }
      }

      stats.frames += 1
      stats.landmarks = frame.image.length
      fpsFrames += 1
      if (nowMs - fpsSince >= 1000) {
        stats.fps = (fpsFrames * 1000) / (nowMs - fpsSince)
        fpsFrames = 0
        fpsSince = nowMs
      }
      if (stats.frames === 1) vlog('primer cuadro procesado', { puntos: frame.image.length })
      if (frame.image.length === 0) {
        emptyStreak += 1
        if (emptyStreak === 90) vwarn('90 cuadros seguidos sin detectar a nadie (¿poca luz, cuerpo fuera del cuadro o cámara tapada?)')
      } else {
        emptyStreak = 0
      }

      const state = analyzer.update(frame, nowMs / 1000)
      stats.stage = `${state.stage} · ${state.feedback.code}`
      const recorder = recorderRef.current
      if (recorder) {
        stats.recorder = recorder.state
        stats.recorderBytes = recorder.bytes
      }
      if (frame.image.length > 0) {
        drawPose(ctx, frame.image, routine.affectedSide, { warn: state.activeFlags.length > 0 })
      } else {
        clearPose(ctx)
      }

      const prev = lastUiRef.current
      const changed =
        !prev ||
        prev.stage !== state.stage ||
        prev.feedback.code !== state.feedback.code ||
        prev.totalReps !== state.totalReps ||
        prev.setIndex !== state.setIndex ||
        prev.setComplete !== state.setComplete
      if (changed || nowMs - lastUiAtRef.current >= UI_EVERY_MS) {
        lastUiRef.current = state
        lastUiAtRef.current = nowMs
        setLive(state)
      }
      handleState(state)
    }

    const schedule = () => {
      if (stopped) return
      if (mode === 'rvfc') {
        handle =
          rvfc.requestVideoFrameCallback?.(() => {
            if (stopped) return
            process()
            schedule()
          }) ?? 0
      } else {
        handle = requestAnimationFrame(() => {
          if (stopped) return
          if (video.currentTime !== lastVideoTime) {
            lastVideoTime = video.currentTime
            process()
          }
          schedule()
        })
      }
    }
    schedule()

    // Vigilante: si no llegan cuadros, se cambia de método y se intenta reanudar el video.
    const watchdog = setInterval(() => {
      if (stopped || performance.now() - lastFrameAt < WATCHDOG_MS) return
      vwarn('no llegan cuadros del video', { modo: mode, readyState: video.readyState, enPausa: video.paused, tiempo: video.currentTime })
      if (video.paused) void video.play().catch(() => undefined)
      if (mode === 'rvfc') {
        rvfc.cancelVideoFrameCallback?.(handle)
        mode = 'raf'
        stats.loop = 'raf'
        vwarn('se cambia el bucle a requestAnimationFrame')
        schedule()
      }
      lastFrameAt = performance.now()
    }, WATCHDOG_MS)

    return () => {
      stopped = true
      clearInterval(watchdog)
      if (mode === 'rvfc') rvfc.cancelVideoFrameCallback?.(handle)
      else cancelAnimationFrame(handle)
      stats.loop = 'detenido'
      clearPose(ctx)
      vlog('bucle de cuadros detenido')
    }
  }, [liveVisible, step === 'guardando', engine, videoReady, routine.affectedSide, go, startRest, finishSession, captureThumbnail, startEngine]) // eslint-disable-line react-hooks/exhaustive-deps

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

  // Descanso entre series.
  useEffect(() => {
    if (step !== 'descanso') return
    if (restLeft <= 0) {
      endRest()
      return
    }
    const timer = setTimeout(() => setRestLeft((value) => value - 1), 1000)
    return () => clearTimeout(timer)
  }, [step, restLeft, endRest])

  // Mientras la cámara está activa se evita que la sesión caduque por inactividad, con un tope total.
  useEffect(() => {
    if (!liveVisible) return
    const timer = setInterval(() => {
      reportActivity()
      if (capturing && nowSeconds() - sessionStartRef.current > MAX_SESSION_SECONDS) void finishSession()
    }, KEEP_ALIVE_MS)
    return () => clearInterval(timer)
  }, [liveVisible, capturing, finishSession])

  // Mantiene la pantalla encendida mientras se ejercita.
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

  // Avisa antes de cerrar la pestaña si hay un ejercicio sin guardar.
  useEffect(() => {
    if (!capturing && step !== 'resumen') return
    const onBeforeUnload = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => window.removeEventListener('beforeunload', onBeforeUnload)
  }, [capturing, step])

  // Anuncios para lector de pantalla, sin repetir ni saturar.
  useEffect(() => {
    if (!live || !(step === 'preparando' || step === 'ejercicio')) return
    const { code } = live.feedback
    const last = lastAnnounceRef.current
    const now = performance.now()
    if (code !== last.code && now - last.at >= ANNOUNCE_EVERY_MS) {
      lastAnnounceRef.current = { code, at: now }
      setAnnouncement(live.feedback.message)
    }
  }, [live, step])

  useEffect(() => {
    if (step === 'descanso') setAnnouncement(`Descanso de ${REST_SECONDS} segundos.`)
    if (step === 'ejercicio' && live) setAnnouncement(`Serie ${live.setIndex}. Comienza cuando quieras.`)
    // Solo al cambiar de etapa.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step])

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

  function submit(values: SummaryValues) {
    if (!result) return
    const setsCompleted = Math.min(exercise.sets, Math.floor(result.analysis.repsDetected / Math.max(1, exercise.reps)))
    mutation.mutate({
      exerciseId: exercise.id,
      specId: exercise.specId,
      exerciseName: exercise.name,
      startedAt: startedAtRef.current || new Date().toISOString(),
      repsCompleted: result.analysis.repsDetected,
      setsCompleted,
      completion: setsCompleted >= exercise.sets ? 'completa' : 'parcial',
      pain: values.pain,
      difficulty: values.difficulty,
      note: values.note || undefined,
      sendVideo: values.sendVideo && result.video !== null,
      video: values.sendVideo ? (result.video ?? undefined) : undefined,
      thumbnail: values.sendVideo ? thumbnailRef.current : undefined,
      analysis: values.sendVideo ? result.analysis : undefined,
    })
  }

  // ── Pantallas ──────────────────────────────────────────────────────────────
  if (step === 'intro') {
    return <ExerciseIntro exercise={exercise} spec={spec} status={cameraStatus} onRequestCamera={() => void onRequestCamera()} />
  }

  if (step === 'resumen' && result) {
    return (
      <SessionSummary
        analysis={result.analysis}
        repsPerSet={exercise.reps}
        setsPrescribed={exercise.sets}
        videoUrl={result.videoUrl}
        submitting={mutation.isPending}
        error={mutation.isError ? 'No pudimos guardar tu sesión. Revisa tu conexión e inténtalo de nuevo.' : null}
        onSubmit={submit}
      />
    )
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

  // Etapas con la cámara encendida.
  const cameraLost = cameraStatus !== 'activa' && cameraStatus !== 'solicitando' && step !== 'guardando'
  const displayLive = noTracking ? null : (live ?? null)
  const engineLoading = engine === 'cargando'
  const prescriptionLabel = `${exercise.sets} series de ${exercise.reps}`

  return (
    <div className="min-h-dvh bg-canvas">
      <div role="status" aria-live="polite" className="sr-only">
        {announcement}
      </div>

      <header className="border-b border-line bg-white">
        <div className="mx-auto flex h-14 max-w-2xl items-center justify-between gap-3 px-4">
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-brand-900">{exercise.name}</p>
            <p className="text-xs text-ink-soft">{prescriptionLabel}</p>
          </div>
          {step !== 'guardando' && (
            <Button
              variant="ghost"
              onClick={() => (capturing ? setExitOpen(true) : navigate(paths.paciente.rutina))}
            >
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
          onMetadata={handleMetadata}
          loadingLabel={
            step === 'guardando'
              ? 'Guardando tu ejercicio…'
              : engineLoading
                ? 'Preparando el seguimiento de movimiento…'
                : undefined
          }
          topLeft={
            (capturing || step === 'preparando' || step === 'cuenta') && displayLive ? (
              <VideoChip>Serie {capturing ? displayLive.setIndex : 1} de {exercise.sets}</VideoChip>
            ) : null
          }
          topRight={
            (capturing || step === 'preparando' || step === 'cuenta') && displayLive ? (
              <VideoChip large>
                Repeticiones {capturing ? displayLive.repsInSet : 0} de {exercise.reps}
              </VideoChip>
            ) : null
          }
          bottomLeft={
            capturing && recorderRef.current && !recorderError ? (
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

        {recorderError && capturing && (
          <Alert tone="warning" title="No se está grabando el video">
            {recorderError} El conteo de repeticiones sigue funcionando, pero no podrás enviar el video.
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
            {capturing && (live?.totalReps ?? 0) > 0 && (
              <Button size="lg" onClick={() => void finishSession()}>
                Guardar lo que alcancé a hacer
              </Button>
            )}
            <ButtonLink to={paths.paciente.rutina} variant="outline" size="lg">
              Volver a mi rutina
            </ButtonLink>
          </div>
        ) : engine === 'error' && !noTracking ? (
          <div className="flex flex-col gap-3">
            <Alert tone="danger" title="No pudimos iniciar el seguimiento de movimiento">
              El seguimiento de tu postura no pudo iniciar o dejó de funcionar. Vuelve a intentarlo; si sigue igual, avisa a tu kinesiólogo/a.
              {engineError && <span className="mt-1 block break-words font-mono text-xs">Detalle técnico: {engineError}</span>}
            </Alert>
            <Button size="lg" onClick={startEngine}>
              Reintentar
            </Button>
            <Button
              variant="outline"
              size="lg"
              onClick={() => {
                vlog('el paciente continúa sin seguimiento de movimiento (solo video)')
                setNoTracking(true)
              }}
            >
              Continuar sin seguimiento (solo grabar el video)
            </Button>
            <ButtonLink to={paths.paciente.rutina} variant="outline" size="lg">
              Volver a mi rutina
            </ButtonLink>
          </div>
        ) : (
          <>
            {(step === 'preparando' || step === 'cuenta') && (
              <div className="flex flex-col gap-3">
                <FeedbackBanner
                  feedback={
                    step === 'cuenta'
                      ? { code: 'countdown', tone: 'good', message: 'Prepárate, ya comenzamos.' }
                      : noTracking
                        ? { code: 'no-tracking', tone: 'info', message: 'Sin seguimiento de movimiento: solo se grabará tu video.' }
                        : (displayLive?.feedback ?? { code: 'searching', tone: 'info', message: 'Buscando tu postura…' })
                  }
                />
                {step === 'preparando' && displayLive?.stage === 'calibrando' && (
                  <div
                    role="progressbar"
                    aria-label="Midiendo tu posición de partida"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={Math.round(displayLive.calibrationProgress * 100)}
                    className="h-2 overflow-hidden rounded-full bg-mint-100"
                  >
                    <div
                      className="h-full rounded-full bg-brand-600 transition-[width]"
                      style={{ width: `${displayLive.calibrationProgress * 100}%` }}
                    />
                  </div>
                )}
                <p className="text-sm text-ink-soft">
                  <strong className="text-brand-900">Posición de partida:</strong> {spec.startPose}
                </p>
                {spec.precision === 'baja' && (
                  <Alert tone="info">
                    <p className="flex items-start gap-2">
                      <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                      <span>
                        Con una sola cámara este ejercicio se mide con menos precisión. Tu kinesiólogo/a lo tendrá en
                        cuenta.
                      </span>
                    </p>
                  </Alert>
                )}
                {step === 'preparando' && (
                  <div className="flex flex-col gap-2">
                    <Button size="lg" onClick={startSession}>
                      Iniciar
                    </Button>
                    <p className="text-center text-xs text-ink-soft">
                      Al pulsar empieza una cuenta regresiva de {COUNTDOWN_FROM} segundos para que te pongas en
                      posición; luego se graba tu video y se cuentan las repeticiones.
                    </p>
                  </div>
                )}
                <Link
                  to={paths.paciente.rutina}
                  className="inline-flex min-h-11 items-center justify-center text-sm font-semibold text-brand-700 underline underline-offset-4"
                >
                  Cancelar y volver a mi rutina
                </Link>
              </div>
            )}

            {step === 'ejercicio' && displayLive && (
              <div className="flex flex-col gap-3">
                <FeedbackBanner feedback={displayLive.feedback} />
                <MovementGauge
                  label={spec.metricLabel}
                  unit={spec.unit}
                  value={displayLive.value}
                  target={displayLive.targetValue}
                />
                <SetRepCounter state={displayLive} repsPerSet={exercise.reps} sets={exercise.sets} />
                <p className="text-center text-xs text-ink-soft">
                  Si sientes dolor fuerte o mareo, detente y avisa a tu kinesiólogo/a.
                </p>
                <Button size="lg" onClick={() => (canSaveNow() ? void finishSession() : setExitOpen(true))}>
                  Finalizar y guardar video
                </Button>
              </div>
            )}

            {step === 'ejercicio' && noTracking && (
              <div className="flex flex-col gap-3">
                <FeedbackBanner
                  feedback={{ code: 'no-tracking', tone: 'info', message: 'Grabando tu video. Haz el ejercicio con calma.' }}
                />
                <p className="text-center text-xs text-ink-soft">
                  Las repeticiones no se cuentan en este modo; tu kinesiólogo/a verá el video. Si sientes dolor fuerte o
                  mareo, detente y avisa.
                </p>
                <Button size="lg" onClick={() => (canSaveNow() ? void finishSession() : setExitOpen(true))}>
                  Finalizar y guardar video
                </Button>
              </div>
            )}

            {step === 'descanso' && (
              <Card className="flex flex-col items-center gap-3 p-6 text-center">
                <h2 className="text-lg font-bold text-brand-900">Descanso</h2>
                <p aria-hidden="true" className="text-5xl font-bold tabular-nums text-brand-700">
                  {restLeft}
                  <span className="text-xl font-semibold text-ink-soft"> s</span>
                </p>
                <p className="text-sm text-ink-soft">
                  Serie {live?.setIndex ?? 1} terminada. Respira y relaja el brazo. La siguiente serie empieza sola.
                </p>
                <div className="mt-2 flex w-full flex-col gap-3">
                  <Button size="lg" onClick={endRest}>
                    Continuar ya
                  </Button>
                  <Button variant="outline" size="lg" onClick={() => void finishSession()}>
                    Finalizar y guardar video
                  </Button>
                </div>
              </Card>
            )}
          </>
        )}
        <DebugPanel stats={statsRef} />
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
        {(live?.totalReps ?? 0) > 0
          ? `Guardaremos las ${live?.totalReps} repeticiones que hiciste hasta ahora. Después podrás decidir si envías el video.`
          : canSaveNow()
            ? 'Todavía no se registró ninguna repetición, pero sí se grabó tu video. Puedes guardarlo y decidir si lo envías.'
            : 'Todavía no se registró ninguna repetición. Si sales ahora no se guarda nada.'}
      </Dialog>
    </div>
  )
}

function SessionSkeleton() {
  return (
    <div role="status" aria-label="Cargando el ejercicio" className="mx-auto flex max-w-2xl flex-col gap-4 p-4">
      <Skeleton className="h-10" />
      <Skeleton className="h-48" />
      <Skeleton className="h-48" />
    </div>
  )
}

export function EjercicioPage() {
  const { exerciseId } = useParams()
  const query = useQuery({ queryKey: ['routine'], queryFn: getMyRoutine })

  if (query.isPending) return <SessionSkeleton />
  if (query.isError) {
    return (
      <div className="mx-auto max-w-2xl p-4">
        <ErrorState title="No pudimos cargar el ejercicio" onRetry={() => void query.refetch()} />
      </div>
    )
  }

  // Sin el dolor de hoy, o con el dolor máximo, no se entra a ningún ejercicio (tampoco escribiendo la dirección a mano).
  const todayCheckIn = query.data.todayPainCheckIn
  if (todayCheckIn === null || blocksRoutineToday(todayCheckIn.pain)) return <Navigate to={paths.paciente.rutina} replace />

  const exercise = query.data.exercises.find((item) => item.id === exerciseId)
  // Ejercicio sin seguimiento (video propio del kinesiólogo): la cámara solo graba un respaldo, sin visión computacional.
  if (exercise && exercise.specId === null) return <RecordOnlySession key={exercise.id} routine={query.data} exercise={exercise} />
  if (!exercise || !isTracked(exercise)) {
    return (
      <div className="mx-auto flex max-w-2xl flex-col gap-4 p-4">
        <ErrorState title="No encontramos este ejercicio" message="Puede que ya no esté en tu rutina." />
        <ButtonLink to={paths.paciente.rutina} variant="outline" size="lg">
          Volver a mi rutina
        </ButtonLink>
      </div>
    )
  }

  return <ExerciseSession key={exercise.id} routine={query.data} exercise={exercise} />
}
