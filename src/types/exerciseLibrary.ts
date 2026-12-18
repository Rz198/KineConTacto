import type { DemoVideo } from './plan'

/**
 * Videos de ejercicios que sube cada kinesiólogo ("Videos de kinesiólogo").
 * Cada ejercicio pertenece a UN kinesiólogo (y a su institución): ningún otro profesional puede verlo,
 * ni siquiera de la misma institución. El video vive en un almacenamiento privado cifrado (AES-256) y
 * solo se entrega mediante direcciones temporales firmadas.
 */

export const EXERCISE_REGIONS = [
  'Hombro',
  'Codo',
  'Muñeca y mano',
  'Columna cervical',
  'Columna dorsal',
  'Columna lumbar',
  'Cadera',
  'Rodilla',
  'Tobillo y pie',
  'Suelo pélvico',
  'Abdomen y core',
  'Cuerpo completo',
] as const

export type ExerciseRegion = (typeof EXERCISE_REGIONS)[number]

/** "privado" = solo para un paciente; "biblioteca" = biblioteca privada del propio kinesiólogo, reutilizable. */
export type ExerciseVisibility = 'privado' | 'biblioteca'

export const exerciseVisibilityLabels: Record<ExerciseVisibility, string> = {
  privado: 'Solo para este paciente',
  biblioteca: 'Mi biblioteca',
}

/** Solo un ejercicio "aprobado" puede asignarse a un paciente. */
export type ExerciseApproval = 'borrador' | 'aprobado'

export const exerciseApprovalLabels: Record<ExerciseApproval, string> = {
  borrador: 'Borrador',
  aprobado: 'Aprobado',
}

export const UPLOAD_LIMITS = {
  /** 80 MB. */
  maxBytes: 80 * 1024 * 1024,
  mimeTypes: ['video/mp4', 'video/webm'],
  extensions: ['.mp4', '.webm'],
  nameMin: 3,
  nameMax: 80,
  maxSteps: 12,
  stepMax: 300,
  precautionsMax: 500,
} as const

/** ¿El archivo es un video MP4 o WebM? (tipo y extensión deben coincidir con lo permitido) */
export function isAllowedVideo(file: { type: string; name: string }): boolean {
  const lower = file.name.toLowerCase()
  return (UPLOAD_LIMITS.mimeTypes as readonly string[]).includes(file.type) && UPLOAD_LIMITS.extensions.some((ext) => lower.endsWith(ext))
}

/** Aviso clínico obligatorio antes de confirmar la subida. */
export const UPLOAD_WARNING =
  'Se requiere precaución y profesionalismo al grabar, clasificar y almacenar material audiovisual: son datos de salud y de imagen de personas, protegidos por la Ley N° 20.584 y la normativa de protección de datos personales.'

/** Ejercicio propio del kinesiólogo, tal como lo ve en "Videos de kinesiólogo". */
export interface OwnExercise {
  id: string
  /** Dueño del ejercicio. */
  kinesiologistId: string
  /** Institución del dueño (aislamiento entre instituciones). */
  tenantId: string
  name: string
  region: ExerciseRegion
  /** Pasos de "Cómo se hace". */
  instructions: string[]
  /** Precauciones y criterios de suspensión. */
  precautions: string
  visibility: ExerciseVisibility
  /** Solo si la visibilidad es "privado". */
  patientId: string | null
  patientName: string | null
  status: ExerciseApproval
  /** Siempre falso en estos ejercicios: no tienen reglas biomecánicas: el paciente se graba como respaldo, sin análisis de visión computacional. */
  supportsAiTracking: false
  video: {
    fileName: string
    mimeType: string
    sizeBytes: number
    storage: 'bucket-privado'
    encryption: 'AES-256'
  }
  /** Dirección temporal firmada del video. */
  signedVideo: DemoVideo & { expiresAt: string }
  /** El kinesiólogo confirmó que grabó el video o tiene autorización (obligatorio para la biblioteca). */
  rightsConfirmed: boolean
  createdAt: string
  updatedAt: string
  approvedAt: string | null
  /** Pacientes con este ejercicio en su plan vigente (impide borrarlo o volverlo borrador). */
  inUseCount: number
}

/** Lo que se envía al subir un ejercicio nuevo. */
export interface UploadExerciseInput {
  file: File
  name: string
  region: ExerciseRegion
  instructions: string[]
  precautions: string
  visibility: ExerciseVisibility
  /** Obligatorio si la visibilidad es "privado". */
  patientId?: string
  /** Obligatorio (verdadero) para guardar en la biblioteca. */
  rightsConfirmed: boolean
  /** Confirmó el aviso clínico. */
  warningAccepted: boolean
  status: ExerciseApproval
}

export interface OwnExerciseList {
  exercises: OwnExercise[]
}

/** Consentimiento informado digital del paciente (RF: consentimiento_aceptado). */
export interface PatientConsent {
  accepted: boolean
  /** Fecha ISO (AAAA-MM-DD) de aceptación; null si no lo ha aceptado. */
  acceptedAt: string | null
}
