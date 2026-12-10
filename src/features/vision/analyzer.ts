import {
  flagLabels,
  type AnalysisEvent,
  type AnalysisOverall,
  type AnalysisSample,
  type CompensationFlag,
  type Prescription,
  type RepResult,
  type VideoAnalysis,
} from '@/types/vision'
import { baselineFrom, readBody, type Baseline, type Body, type ExerciseSpec, type ReadProblem } from './exercises'
import { distance, Ema, round1, round2 } from './geometry'
import type { PoseFrame, Side } from './landmarks'

export type LiveTone = 'info' | 'good' | 'warn'

export interface LiveFeedback {
  /** Identifica el mensaje para no repetir anuncios a un lector de pantalla. */
  code: string
  tone: LiveTone
  message: string
}

export type RepPhase = 'reposo' | 'subiendo' | 'bajando'

export interface LiveState {
  stage: 'sin-persona' | 'calibrando' | 'listo' | 'ejercitando' | 'pausa'
  /** 0–1 mientras se mide la postura de partida. */
  calibrationProgress: number
  /** Valor actual del movimiento (suavizado), en la unidad del ejercicio. */
  value: number | null
  targetValue: number
  repPhase: RepPhase
  /** Serie actual (desde 1). */
  setIndex: number
  repsInSet: number
  totalReps: number
  setComplete: boolean
  allSetsComplete: boolean
  activeFlags: CompensationFlag[]
  feedback: LiveFeedback
  lastRep: RepResult | null
}

const CALIBRATION_FRAMES = 20
const FLAG_ON_SECONDS = 0.3
const FLAG_MIN_SECONDS_IN_REP = 0.35
const SAMPLE_EVERY_SECONDS = 0.2
const MAX_SAMPLES = 600
const MAX_EVENTS = 30
const ENGINE = 'mediapipe-pose-landmarker'

const FLAG_ORDER: CompensationFlag[] = [
  'tronco',
  'hombro-elevado',
  'codo-flexionado',
  'codo-despegado',
  'codo-angulo',
  'plano-incorrecto',
  'movimiento-rapido',
]

const PROBLEM_MESSAGES: Record<ReadProblem, string> = {
  'no-visible': 'No te vemos completo. De frente a la cámara y con el cuerpo dentro del cuadro.',
  lejos: 'Acércate un poco a la cámara.',
  cerca: 'Aléjate un poco de la cámara.',
}

interface FlagTime {
  seconds: number
  first: number
}

/**
 * Convierte los puntos del cuerpo (cuadro a cuadro) en repeticiones, errores de ejecución y
 * un resultado final. No depende de MediaPipe ni del navegador: recibe cuadros y entrega
 * estado, por eso se puede probar con esqueletos sintéticos.
 *
 * Uso: `update()` en cada cuadro. Cuando el paciente queda quieto en la postura de partida se
 * fija su referencia ("listo"); `beginCapture()` marca el inicio del video y desde ahí se cuenta.
 * Los tiempos del resultado son segundos del video grabado: `pause()`/`resume()` descuentan
 * las pausas, igual que MediaRecorder.
 */
export class ExerciseAnalyzer {
  private readonly target: number
  private baseline: Baseline | null = null
  private readonly ema = new Ema(0.35)

  private anchor: { shoulder: [number, number, number]; wrist: [number, number, number] } | null = null
  private stableFrames = 0
  private startMessage: string | null = null
  private problem: ReadProblem | null = null

  private capturing = false
  private paused = false
  private origin = 0
  private pausedTotal = 0
  private pauseStart = 0
  private lastNow: number | null = null

  private repPhase: RepPhase = 'reposo'
  private repStart = 0
  private repPeak = 0
  private repPeakAt = 0
  private repValley = 0
  private repValleyAt = 0
  private repFlags = new Map<CompensationFlag, FlagTime>()

  private readonly flagHold = new Map<CompensationFlag, number>()
  private activeFlags: CompensationFlag[] = []

  private setIndex = 1
  private repsInSet = 0
  private readonly reps: RepResult[] = []
  private readonly events: AnalysisEvent[] = []
  private readonly series: AnalysisSample[] = []
  private lastSampleAt = -Infinity
  private framesTotal = 0
  private framesWithPose = 0

  private lastRep: RepResult | null = null
  private repFeedback: { feedback: LiveFeedback; until: number } | null = null
  private lastValue: number | null = null

  constructor(
    private readonly spec: ExerciseSpec,
    private readonly prescription: Prescription,
    private readonly side: Side,
  ) {
    this.target = prescription.target ?? spec.defaultTarget
  }

  /** Empieza a contar. `now` es el reloj (segundos) en que arranca la grabación. */
  beginCapture(now: number): void {
    this.capturing = true
    this.paused = false
    this.origin = now
    this.pausedTotal = 0
    this.resetRep()
  }

  pause(now: number): void {
    if (!this.capturing || this.paused) return
    this.paused = true
    this.pauseStart = now
    this.resetRep()
  }

  resume(now: number): void {
    if (!this.capturing || !this.paused) return
    this.paused = false
    this.pausedTotal += now - this.pauseStart
    this.ema.reset()
  }

  /** Pasa a la siguiente serie (después del descanso). */
  nextSet(): void {
    if (this.setIndex < this.prescription.sets) {
      this.setIndex += 1
      this.repsInSet = 0
    }
  }

  update(frame: PoseFrame, now: number): LiveState {
    const dt = this.lastNow === null ? 0 : Math.min(0.2, Math.max(0, now - this.lastNow))
    this.lastNow = now
    const counting = this.capturing && !this.paused
    if (counting) this.framesTotal += 1

    const read = readBody(frame, this.side, this.spec.required)
    if (!read.ok) {
      this.problem = read.problem
      this.lastValue = null
      if (counting) this.resetRep()
      return this.snapshot(now)
    }
    this.problem = null
    if (counting) this.framesWithPose += 1

    const { body } = read
    if (!this.baseline) {
      this.calibrate(body)
      return this.snapshot(now)
    }

    const measure = this.spec.measure(body, this.baseline)
    const value = this.ema.next(measure.value)
    this.lastValue = value
    this.trackFlags(measure.flags, dt)

    if (counting) {
      const t = this.relative(now)
      this.sample(value, t)
      this.step(value, dt, t, measure.flags)
    }
    return this.snapshot(now)
  }

  /** Cierra el análisis y entrega el resultado final. */
  finish(now: number): VideoAnalysis {
    const t = this.relative(now)
    if (this.repPhase !== 'reposo') this.finishExcursion(t)

    const prescribed = this.prescription.sets * this.prescription.repsPerSet
    const reached = this.reps.filter((r) => r.reachedTarget).length
    const peaks = this.reps.map((r) => r.peakValue)
    const maxFromSeries = this.series.reduce((max, s) => Math.max(max, s.value), 0)
    const coverage = this.framesTotal > 0 ? this.framesWithPose / this.framesTotal : 0

    return {
      exerciseId: this.spec.id,
      metricLabel: this.spec.metricLabel,
      unit: this.spec.unit,
      targetValue: this.target,
      durationSeconds: round1(Math.max(0, t)),
      repsPrescribed: prescribed,
      repsDetected: this.reps.length,
      repsReachedTarget: reached,
      maxValue: round1(peaks.length > 0 ? Math.max(...peaks) : maxFromSeries),
      meanPeak: round1(peaks.length > 0 ? peaks.reduce((a, b) => a + b, 0) / peaks.length : 0),
      coverage: round2(coverage),
      overall: this.classify(prescribed, reached, coverage),
      repetitions: this.reps.map((r) => ({ ...r })),
      events: [...this.events].sort((a, b) => a.seconds - b.seconds),
      series: downsample(this.series),
      engine: ENGINE,
      analyzedAt: new Date().toISOString(),
    }
  }

  // ── Interno ─────────────────────────────────────────────────────────────────

  private relative(now: number): number {
    return now - this.origin - this.pausedTotal
  }

  private resetRep(): void {
    this.repPhase = 'reposo'
    this.repFlags = new Map()
  }

  private calibrate(body: Body): void {
    const moved =
      !this.anchor ||
      distance(body.midShoulder, this.anchor.shoulder) > 0.025 ||
      distance(body.wrist, this.anchor.wrist) > 0.04
    if (moved) {
      this.anchor = { shoulder: body.midShoulder, wrist: body.wrist }
      this.stableFrames = 0
    } else {
      this.stableFrames += 1
    }

    this.startMessage = this.spec.startCheck?.(body) ?? null
    if (this.startMessage) this.stableFrames = 0

    if (this.stableFrames >= CALIBRATION_FRAMES) {
      this.baseline = baselineFrom(body)
      this.ema.reset()
    }
  }

  private trackFlags(flags: CompensationFlag[], dt: number): void {
    for (const flag of FLAG_ORDER) {
      const hold = this.flagHold.get(flag) ?? 0
      this.flagHold.set(flag, flags.includes(flag) ? Math.min(1, hold + dt) : Math.max(0, hold - dt))
    }
    this.activeFlags = FLAG_ORDER.filter((flag) => (this.flagHold.get(flag) ?? 0) >= FLAG_ON_SECONDS)
  }

  private sample(value: number, t: number): void {
    if (t - this.lastSampleAt < SAMPLE_EVERY_SECONDS) return
    this.lastSampleAt = t
    this.series.push({ t: round2(t), value: round1(value) })
  }

  private step(value: number, dt: number, t: number, flags: CompensationFlag[]): void {
    const { restMax, dropTolerance } = this.spec
    const repMin = this.target * this.spec.repMinFraction

    if (this.repPhase === 'reposo') {
      if (value > restMax) this.startExcursion(value, t)
      return
    }

    // Se acumula cuánto tiempo estuvo presente cada error durante la repetición.
    if (value > restMax) {
      for (const flag of flags) {
        const entry = this.repFlags.get(flag) ?? { seconds: 0, first: t }
        entry.seconds += dt
        this.repFlags.set(flag, entry)
      }
    }

    if (this.repPhase === 'subiendo') {
      if (value > this.repPeak) {
        this.repPeak = value
        this.repPeakAt = t
      }
      if (value <= restMax) {
        this.finishExcursion(t)
      } else if (this.repPeak >= repMin && value < this.repPeak - dropTolerance) {
        this.repPhase = 'bajando'
        this.repValley = value
        this.repValleyAt = t
      }
      return
    }

    // bajando
    if (value < this.repValley) {
      this.repValley = value
      this.repValleyAt = t
    }
    if (value <= restMax) {
      this.finishExcursion(t)
    } else if (value > this.repValley + dropTolerance) {
      // Volvió a subir sin llegar a reposo (por ejemplo, el vaivén del péndulo).
      this.finishExcursion(this.repValleyAt)
      this.startExcursion(value, t)
    }
  }

  private startExcursion(value: number, t: number): void {
    this.repPhase = 'subiendo'
    this.repStart = t
    this.repPeak = value
    this.repPeakAt = t
    this.repFlags = new Map()
  }

  private finishExcursion(t: number): void {
    const repMin = this.target * this.spec.repMinFraction
    const wasRep = this.repPeak >= repMin
    const flagsSeen = this.repFlags
    this.repPhase = 'reposo'
    this.repFlags = new Map()
    if (!wasRep) return

    const flags: CompensationFlag[] = FLAG_ORDER.filter(
      (flag) => (flagsSeen.get(flag)?.seconds ?? 0) >= FLAG_MIN_SECONDS_IN_REP,
    )
    if (t - this.repStart < this.spec.minRepSeconds) flags.push('movimiento-rapido')

    const rep: RepResult = {
      index: this.reps.length + 1,
      set: this.setIndex,
      startSeconds: round2(this.repStart),
      peakSeconds: round2(this.repPeakAt),
      endSeconds: round2(t),
      peakValue: round1(this.repPeak),
      reachedTarget: this.repPeak >= this.target,
      flags,
    }
    this.reps.push(rep)
    this.repsInSet += 1
    this.lastRep = rep
    this.addEvents(rep, flagsSeen)
    this.repFeedback = { feedback: this.feedbackForRep(rep), until: this.lastNow === null ? 0 : this.lastNow + 2.2 }
  }

  private addEvents(rep: RepResult, seen: Map<CompensationFlag, FlagTime>): void {
    const push = (kind: AnalysisEvent['kind'], seconds: number, label: string, detail?: string) => {
      if (this.events.length >= MAX_EVENTS) return
      this.events.push({ id: `ev-${this.events.length + 1}`, kind, seconds: round2(seconds), label, detail })
    }
    for (const flag of rep.flags) {
      const { label } = flagLabels[flag]
      if (flag === 'movimiento-rapido') {
        push('velocidad', rep.startSeconds, `${label} (repetición ${rep.index})`, this.tipFor(flag))
      } else {
        push('compensacion', seen.get(flag)?.first ?? rep.peakSeconds, `${label} (repetición ${rep.index})`, this.tipFor(flag))
      }
    }
    if (!rep.reachedTarget) {
      const { unit } = this.spec
      push(
        'rango',
        rep.peakSeconds,
        `Repetición ${rep.index}: llegó a ${rep.peakValue}${unit} de ${this.target}${unit}`,
      )
    }
  }

  private tipFor(flag: CompensationFlag): string {
    return this.spec.tipOverrides?.[flag] ?? flagLabels[flag].tip
  }

  private feedbackForRep(rep: RepResult): LiveFeedback {
    const first = rep.flags[0]
    if (first) return { code: `rep-flag-${first}`, tone: 'warn', message: this.tipFor(first) }
    if (!rep.reachedTarget) {
      const { unit } = this.spec
      return {
        code: 'rep-short',
        tone: 'warn',
        message: `Llegaste a ${Math.round(rep.peakValue)}${unit}. Apunta a ${this.target}${unit} si no hay dolor.`,
      }
    }
    return { code: 'rep-good', tone: 'good', message: 'Buena repetición.' }
  }

  private classify(prescribed: number, reached: number, coverage: number): AnalysisOverall {
    const detected = this.reps.length
    if (coverage < 0.5 || this.framesWithPose < 10) return 'sin-datos'
    if (detected === 0) return 'insuficiente'
    const reachedRatio = reached / detected
    const flaggedRatio = this.reps.filter((r) => r.flags.length > 0).length / detected
    if (reachedRatio < 0.5) return 'insuficiente'
    if (reachedRatio >= 0.7 && flaggedRatio <= 0.25 && detected >= prescribed * 0.7) return 'adecuada'
    return 'revisar'
  }

  private stage(): LiveState['stage'] {
    if (this.problem) return 'sin-persona'
    if (!this.baseline) return 'calibrando'
    if (!this.capturing) return 'listo'
    return this.paused ? 'pausa' : 'ejercitando'
  }

  private feedback(stage: LiveState['stage'], now: number): LiveFeedback {
    if (stage === 'sin-persona' && this.problem) {
      return { code: `problem-${this.problem}`, tone: 'warn', message: PROBLEM_MESSAGES[this.problem] }
    }
    if (stage === 'calibrando') {
      return this.startMessage
        ? { code: 'start-pose', tone: 'warn', message: this.startMessage }
        : { code: 'calibrating', tone: 'info', message: 'Quédate quieto en la posición de partida.' }
    }
    if (stage === 'listo') return { code: 'ready', tone: 'good', message: 'Todo listo para comenzar.' }
    if (stage === 'pausa') return { code: 'pause', tone: 'info', message: 'En pausa.' }

    const flag = this.activeFlags[0]
    if (flag) return { code: `flag-${flag}`, tone: 'warn', message: this.tipFor(flag) }
    if (this.repFeedback && now < this.repFeedback.until) return this.repFeedback.feedback
    if (this.repPhase === 'subiendo') {
      return this.lastValue !== null && this.lastValue >= this.target
        ? { code: 'at-target', tone: 'good', message: 'Muy bien. Mantén un instante.' }
        : { code: 'rising', tone: 'info', message: 'Sigue hasta tu objetivo, sin dolor.' }
    }
    if (this.repPhase === 'bajando') return { code: 'lowering', tone: 'info', message: 'Vuelve despacio.' }
    return { code: 'idle', tone: 'info', message: 'Empieza el movimiento cuando quieras.' }
  }

  private snapshot(now: number): LiveState {
    const stage = this.stage()
    const setComplete = this.repsInSet >= this.prescription.repsPerSet
    return {
      stage,
      calibrationProgress: this.baseline ? 1 : Math.min(1, this.stableFrames / CALIBRATION_FRAMES),
      value: this.lastValue,
      targetValue: this.target,
      repPhase: this.repPhase,
      setIndex: this.setIndex,
      repsInSet: this.repsInSet,
      totalReps: this.reps.length,
      setComplete,
      allSetsComplete: setComplete && this.setIndex >= this.prescription.sets,
      activeFlags: this.activeFlags,
      feedback: this.feedback(stage, now),
      lastRep: this.lastRep,
    }
  }
}

function downsample(samples: AnalysisSample[]): AnalysisSample[] {
  if (samples.length <= MAX_SAMPLES) return samples
  const step = samples.length / MAX_SAMPLES
  return Array.from({ length: MAX_SAMPLES }, (_, i) => samples[Math.floor(i * step)] as AnalysisSample)
}
