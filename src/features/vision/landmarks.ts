/** Punto del cuerpo. En imagen: x, y normalizados (0–1). En mundo: metros, con origen en el centro de la cadera. */
export interface PoseLandmark {
  x: number
  y: number
  z: number
  visibility?: number
}

/** Resultado de MediaPipe para un cuadro: 33 puntos en la imagen y 33 en coordenadas del mundo. */
export interface PoseFrame {
  image: readonly PoseLandmark[]
  world: readonly PoseLandmark[]
}

/** Lado del cuerpo, igual que "hombro afectado" en la ficha clínica. */
export type Side = 'derecho' | 'izquierdo'

/** Índices de los 33 puntos de MediaPipe Pose que usamos (lado anatómico de la persona). */
export const LM = {
  nose: 0,
  leftEar: 7,
  rightEar: 8,
  leftShoulder: 11,
  rightShoulder: 12,
  leftElbow: 13,
  rightElbow: 14,
  leftWrist: 15,
  rightWrist: 16,
  leftHip: 23,
  rightHip: 24,
} as const

export interface SideIndices {
  shoulder: number
  elbow: number
  wrist: number
  hip: number
  ear: number
  otherShoulder: number
  otherElbow: number
  otherWrist: number
  otherHip: number
}

export function sideIndices(side: Side): SideIndices {
  return side === 'derecho'
    ? {
        shoulder: LM.rightShoulder,
        elbow: LM.rightElbow,
        wrist: LM.rightWrist,
        hip: LM.rightHip,
        ear: LM.rightEar,
        otherShoulder: LM.leftShoulder,
        otherElbow: LM.leftElbow,
        otherWrist: LM.leftWrist,
        otherHip: LM.leftHip,
      }
    : {
        shoulder: LM.leftShoulder,
        elbow: LM.leftElbow,
        wrist: LM.leftWrist,
        hip: LM.leftHip,
        ear: LM.leftEar,
        otherShoulder: LM.rightShoulder,
        otherElbow: LM.rightElbow,
        otherWrist: LM.rightWrist,
        otherHip: LM.rightHip,
      }
}

/** Conexiones del esqueleto de MediaPipe (las mismas que POSE_CONNECTIONS de la referencia en Python). */
export const POSE_CONNECTIONS: readonly (readonly [number, number])[] = [
  [0, 1], [1, 2], [2, 3], [3, 7], [0, 4], [4, 5], [5, 6], [6, 8], [9, 10],
  [11, 12], [11, 13], [13, 15], [15, 17], [15, 19], [15, 21], [17, 19],
  [12, 14], [14, 16], [16, 18], [16, 20], [16, 22], [18, 20],
  [11, 23], [12, 24], [23, 24],
  [23, 25], [25, 27], [27, 29], [29, 31], [27, 31],
  [24, 26], [26, 28], [28, 30], [30, 32], [28, 32],
]

/** Visibilidad mínima para fiarse de un punto. */
export const MIN_VISIBILITY = 0.5
