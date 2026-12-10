import type { CompensationFlag, ExerciseId } from '@/types/vision'
import {
  angleBetween,
  cross,
  distance,
  dot,
  jointAngle,
  midpoint,
  normalize,
  projectOnPlane,
  scale,
  sub,
  toVec,
  type Vec3,
} from './geometry'
import { MIN_VISIBILITY, sideIndices, type PoseFrame, type Side, type SideIndices } from './landmarks'

/**
 * Definición de cada ejercicio seguido por visión computacional.
 *
 * IMPORTANTE: los umbrales (rangos, tolerancias, tiempos) son valores de partida razonables,
 * no valores clínicos validados. Deben revisarse con el equipo de kinesiología y probarse con
 * pacientes reales antes de usarse como apoyo en la práctica. MediaPipe estima la profundidad
 * con menos precisión que el movimiento en el plano de la imagen: ver `precision`.
 */

/** Medidas del cuerpo de un cuadro, en coordenadas del mundo (metros). */
export interface Body {
  shoulder: Vec3
  elbow: Vec3
  wrist: Vec3
  otherShoulder: Vec3
  otherWrist: Vec3
  ear: Vec3 | null
  midShoulder: Vec3
  midHip: Vec3
  /** Eje del tronco, de la cadera hacia los hombros. */
  trunkUp: Vec3
  /** Hacia el lado del brazo que se ejercita, perpendicular al tronco. */
  outward: Vec3
  /** Hacia adelante (el signo es ambiguo; solo se usa su valor absoluto o relativo a la referencia). */
  forward: Vec3
  shoulderWidth: number
  earShoulder: number | null
}

/** Postura de partida del paciente, medida mientras se queda quieto antes de empezar. */
export interface Baseline {
  trunkUp: Vec3
  earShoulder: number | null
  forearm: Vec3
  armHang: Vec3
  shoulderRel: Vec3
  forward: Vec3
}

export interface Measure {
  value: number
  flags: CompensationFlag[]
}

export type ReadProblem = 'no-visible' | 'lejos' | 'cerca'
export type ReadResult = { ok: true; body: Body } | { ok: false; problem: ReadProblem }

export interface ExerciseSpec {
  id: ExerciseId
  name: string
  metricLabel: string
  unit: '°' | 'cm'
  defaultTarget: number
  /** Por debajo de este valor se considera en reposo. */
  restMax: number
  /** Fracción del objetivo que debe alcanzar un movimiento para contar como repetición. */
  repMinFraction: number
  /** Cuánto debe bajar desde el máximo para considerar que ya está volviendo. */
  dropTolerance: number
  /** Duración mínima razonable de una repetición completa (subir y bajar), en segundos. */
  minRepSeconds: number
  /** Qué tan fiable es la medida con una sola cámara frontal. */
  precision: 'alta' | 'media' | 'baja'
  startPose: string
  instructions: string[]
  required: (keyof SideIndices)[]
  tipOverrides?: Partial<Record<CompensationFlag, string>>
  startCheck?: (body: Body) => string | null
  measure: (body: Body, baseline: Baseline | null) => Measure
}

// ── Lectura del cuerpo ─────────────────────────────────────────────────────────

export function readBody(frame: PoseFrame, side: Side, required: (keyof SideIndices)[]): ReadResult {
  const idx = sideIndices(side)
  if (frame.world.length < 33 || frame.image.length < 33) return { ok: false, problem: 'no-visible' }

  for (const key of required) {
    const visibility = frame.image[idx[key]]?.visibility ?? 1
    if (visibility < MIN_VISIBILITY) return { ok: false, problem: 'no-visible' }
  }

  const at = (i: number): Vec3 => {
    const landmark = frame.world[i]
    return landmark ? toVec(landmark) : [0, 0, 0]
  }

  // Tamaño aparente del cuerpo: ancho de hombros en la imagen (0–1).
  const left = frame.image[idx.shoulder]
  const right = frame.image[idx.otherShoulder]
  const apparent = left && right ? Math.abs(left.x - right.x) : 0
  if (apparent < 0.07) return { ok: false, problem: 'lejos' }
  if (apparent > 0.6) return { ok: false, problem: 'cerca' }

  const shoulder = at(idx.shoulder)
  const otherShoulder = at(idx.otherShoulder)
  const midShoulder = midpoint(shoulder, otherShoulder)
  const midHip = midpoint(at(idx.hip), at(idx.otherHip))
  const trunkUp = normalize(sub(midShoulder, midHip))
  const outward = normalize(projectOnPlane(normalize(sub(shoulder, otherShoulder)), trunkUp))
  const forward = normalize(cross(outward, trunkUp))
  const earVisible = (frame.image[idx.ear]?.visibility ?? 0) >= MIN_VISIBILITY
  const ear = earVisible ? at(idx.ear) : null

  return {
    ok: true,
    body: {
      shoulder,
      elbow: at(idx.elbow),
      wrist: at(idx.wrist),
      otherShoulder,
      otherWrist: at(idx.otherWrist),
      ear,
      midShoulder,
      midHip,
      trunkUp,
      outward,
      forward,
      shoulderWidth: distance(shoulder, otherShoulder),
      earShoulder: ear ? distance(ear, shoulder) : null,
    },
  }
}

export function baselineFrom(body: Body): Baseline {
  return {
    trunkUp: body.trunkUp,
    earShoulder: body.earShoulder,
    forearm: normalize(sub(body.wrist, body.elbow)),
    armHang: normalize(sub(body.wrist, body.shoulder)),
    shoulderRel: sub(body.midShoulder, body.midHip),
    forward: body.forward,
  }
}

// ── Medidas comunes ────────────────────────────────────────────────────────────

/** Elevación del brazo respecto al tronco: 0° colgando, 90° horizontal, 180° sobre la cabeza. */
export function armElevation(body: Body): number {
  return angleBetween(scale(body.trunkUp, -1), sub(body.elbow, body.shoulder))
}

/** Dirección del brazo elevado: 0° = hacia el costado, 90° = hacia adelante. */
export function armPlane(body: Body): number {
  const perp = projectOnPlane(sub(body.elbow, body.shoulder), body.trunkUp)
  const lateral = Math.abs(dot(perp, body.outward))
  const frontal = Math.abs(dot(perp, body.forward))
  return (Math.atan2(frontal, lateral) * 180) / Math.PI
}

const elbowAngle = (body: Body): number => jointAngle(body.shoulder, body.elbow, body.wrist)
const trunkDeviation = (body: Body, baseline: Baseline | null): number =>
  baseline ? angleBetween(body.trunkUp, baseline.trunkUp) : 0

// ── Ejercicios ─────────────────────────────────────────────────────────────────

interface ElevationOptions {
  plane: 'lateral' | 'frontal'
  checkElbow: boolean
}

function elevationMeasure(options: ElevationOptions): ExerciseSpec['measure'] {
  return (body, baseline) => {
    const value = armElevation(body)
    const flags: CompensationFlag[] = []
    const elevated = value > 45

    if (trunkDeviation(body, baseline) > 12) flags.push('tronco')
    if (elevated && baseline?.earShoulder && body.earShoulder !== null && body.earShoulder < baseline.earShoulder * 0.82) {
      flags.push('hombro-elevado')
    }
    if (elevated && options.checkElbow && elbowAngle(body) < 145) flags.push('codo-flexionado')
    if (elevated) {
      const plane = armPlane(body)
      if (options.plane === 'lateral' && plane > 40) flags.push('plano-incorrecto')
      if (options.plane === 'frontal' && plane < 25) flags.push('plano-incorrecto')
    }
    return { value, flags }
  }
}

const startArmDown = (body: Body): string | null =>
  armElevation(body) < 25 ? null : 'Baja el brazo a tu costado para empezar.'

const rotacionExterna: ExerciseSpec = {
  id: 'rotacion-externa',
  name: 'Rotación externa con banda',
  metricLabel: 'Rotación del antebrazo hacia afuera',
  unit: '°',
  defaultTarget: 40,
  restMax: 12,
  repMinFraction: 0.6,
  dropTolerance: 6,
  minRepSeconds: 1.5,
  precision: 'media',
  startPose: 'De pie y de frente a la cámara, con el codo doblado en ángulo recto y pegado al cuerpo, y el antebrazo apuntando hacia adelante.',
  instructions: [
    'Mantén el codo pegado al cuerpo, doblado en ángulo recto.',
    'Gira el antebrazo hacia afuera, estirando la banda, sin mover el codo.',
    'Vuelve despacio a la posición de partida.',
  ],
  required: ['shoulder', 'elbow', 'wrist', 'hip', 'otherShoulder', 'otherHip'],
  startCheck: (body) =>
    Math.abs(elbowAngle(body) - 90) <= 35 && armElevation(body) < 30
      ? null
      : 'Dobla el codo en ángulo recto y pégalo a tu cuerpo para empezar.',
  measure: (body, baseline) => {
    if (!baseline) return { value: 0, flags: [] }
    const current = projectOnPlane(normalize(sub(body.wrist, body.elbow)), body.trunkUp)
    const start = projectOnPlane(baseline.forearm, baseline.trunkUp)
    const angle = angleBetween(start, current)
    const outwards = dot(sub(current, start), body.outward) >= 0
    const flags: CompensationFlag[] = []
    if (trunkDeviation(body, baseline) > 12) flags.push('tronco')
    if (armElevation(body) > 25) flags.push('codo-despegado')
    if (Math.abs(elbowAngle(body) - 90) > 30) flags.push('codo-angulo')
    return { value: outwards ? angle : 0, flags }
  },
}

const elevacionLateral: ExerciseSpec = {
  id: 'elevacion-lateral',
  name: 'Elevación lateral',
  metricLabel: 'Elevación del brazo',
  unit: '°',
  defaultTarget: 90,
  restMax: 15,
  repMinFraction: 0.6,
  dropTolerance: 10,
  minRepSeconds: 1.8,
  precision: 'alta',
  startPose: 'De pie y de frente a la cámara, con los brazos relajados a los costados.',
  instructions: [
    'Sube el brazo hacia el costado, con el codo estirado, hasta la altura que indicó tu kinesiólogo/a.',
    'Baja despacio y con control.',
    'No te inclines ni subas el hombro.',
  ],
  required: ['shoulder', 'elbow', 'wrist', 'hip', 'otherShoulder', 'otherHip'],
  tipOverrides: { 'plano-incorrecto': 'Sube el brazo hacia el costado, no hacia adelante.' },
  startCheck: startArmDown,
  measure: elevationMeasure({ plane: 'lateral', checkElbow: true }),
}

const elevacionFrontal: ExerciseSpec = {
  id: 'elevacion-frontal',
  name: 'Elevación frontal asistida',
  metricLabel: 'Elevación del brazo',
  unit: '°',
  defaultTarget: 100,
  restMax: 15,
  repMinFraction: 0.6,
  dropTolerance: 10,
  minRepSeconds: 2,
  precision: 'media',
  startPose: 'De pie y de frente a la cámara, con los brazos relajados a los costados.',
  instructions: [
    'Ayúdate con la otra mano para subir el brazo hacia adelante, hasta donde no haya dolor.',
    'Mantén un instante arriba.',
    'Baja despacio, sin soltar de golpe.',
  ],
  required: ['shoulder', 'elbow', 'wrist', 'hip', 'otherShoulder', 'otherHip'],
  tipOverrides: { 'plano-incorrecto': 'Sube el brazo hacia adelante, no hacia el costado.' },
  startCheck: startArmDown,
  measure: elevationMeasure({ plane: 'frontal', checkElbow: false }),
}

const penduloCodman: ExerciseSpec = {
  id: 'pendulo-codman',
  name: 'Péndulo de Codman',
  metricLabel: 'Amplitud del balanceo',
  unit: '°',
  defaultTarget: 15,
  restMax: 5,
  repMinFraction: 0.6,
  dropTolerance: 3,
  minRepSeconds: 0.6,
  precision: 'media',
  startPose: 'Inclinado hacia adelante, apoyando la otra mano en una mesa, con el brazo colgando suelto.',
  instructions: [
    'Inclínate hacia adelante apoyando la otra mano y deja el brazo colgando.',
    'Balancea el brazo suavemente de lado a lado o en círculos pequeños, moviendo el cuerpo, no el hombro.',
    'Mantén el brazo relajado, sin hacer fuerza.',
  ],
  required: ['shoulder', 'elbow', 'wrist', 'hip', 'otherShoulder', 'otherHip'],
  tipOverrides: { 'codo-flexionado': 'Deja el brazo estirado y suelto, que se balancee solo.' },
  measure: (body, baseline) => {
    if (!baseline) return { value: 0, flags: [] }
    const value = angleBetween(baseline.armHang, normalize(sub(body.wrist, body.shoulder)))
    const flags: CompensationFlag[] = []
    if (value > 4 && elbowAngle(body) < 150) flags.push('codo-flexionado')
    return { value, flags }
  },
}

const retraccionEscapular: ExerciseSpec = {
  id: 'retraccion-escapular',
  name: 'Retracción escapular',
  metricLabel: 'Desplazamiento de los hombros hacia atrás',
  unit: 'cm',
  defaultTarget: 3,
  restMax: 0.8,
  repMinFraction: 0.6,
  dropTolerance: 0.5,
  minRepSeconds: 1,
  // Mover los hombros 2–3 cm hacia atrás es difícil de ver de frente con una sola cámara.
  precision: 'baja',
  startPose: 'De pie y de frente a la cámara, con los hombros relajados y los brazos a los costados.',
  instructions: [
    'Lleva los hombros hacia atrás y abajo, como si juntaras los omóplatos.',
    'Mantén dos segundos.',
    'Suelta despacio.',
  ],
  required: ['shoulder', 'otherShoulder', 'hip', 'otherHip'],
  measure: (body, baseline) => {
    if (!baseline) return { value: 0, flags: [] }
    const shift = sub(sub(body.midShoulder, body.midHip), baseline.shoulderRel)
    const flags: CompensationFlag[] = []
    if (trunkDeviation(body, baseline) > 15) flags.push('tronco')
    return { value: Math.abs(dot(shift, baseline.forward)) * 100, flags }
  },
}

export const EXERCISES: Record<ExerciseId, ExerciseSpec> = {
  'rotacion-externa': rotacionExterna,
  'elevacion-lateral': elevacionLateral,
  'elevacion-frontal': elevacionFrontal,
  'pendulo-codman': penduloCodman,
  'retraccion-escapular': retraccionEscapular,
}

export function isExerciseId(value: string): value is ExerciseId {
  return Object.hasOwn(EXERCISES, value)
}
