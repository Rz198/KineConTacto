import {
  EXERCISE_REGIONS,
  isAllowedVideo,
  UPLOAD_LIMITS,
  type ExerciseApproval,
  type ExerciseRegion,
  type ExerciseVisibility,
  type PatientConsent,
  type UploadExerciseInput,
} from '@/types/exerciseLibrary'

/** Estado del formulario "Subir nuevo ejercicio". Lógica pura: no depende de React. */

export interface UploadDraft {
  file: File | null
  name: string
  region: ExerciseRegion
  /** Un paso por línea. */
  steps: string
  precautions: string
  /** null = todavía no eligió (es obligatorio). */
  visibility: ExerciseVisibility | null
  rightsConfirmed: boolean
  warningAccepted: boolean
}

export type UploadField = 'file' | 'name' | 'region' | 'steps' | 'precautions' | 'visibility' | 'rightsConfirmed' | 'warningAccepted'
export type UploadErrors = Partial<Record<UploadField, string>>

export const EMPTY_UPLOAD: UploadDraft = {
  file: null,
  name: '',
  region: 'Hombro',
  steps: '',
  precautions: '',
  visibility: null,
  rightsConfirmed: false,
  warningAccepted: false,
}

export function splitSteps(text: string): string[] {
  return text
    .split('\n')
    .map((line) => line.replace(/^\s*(\d+[.)]|[-•*])\s*/, '').trim())
    .filter(Boolean)
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`
}

/** Errores de un archivo de video, o null si es válido. */
export function validateVideoFile(file: File): string | null {
  if (!isAllowedVideo(file)) return 'El video debe ser MP4 o WebM.'
  if (file.size === 0) return 'El archivo está vacío.'
  if (file.size > UPLOAD_LIMITS.maxBytes) return `El video pesa ${formatFileSize(file.size)} y el máximo es 80 MB.`
  return null
}

/** Devuelve los errores a mostrar, o null si el formulario está listo para enviarse. */
export function validateUpload(draft: UploadDraft, consent: PatientConsent): UploadErrors | null {
  const errors: UploadErrors = {}

  if (!draft.file) errors.file = 'Elige el archivo de video.'
  else {
    const fileError = validateVideoFile(draft.file)
    if (fileError) errors.file = fileError
  }

  const name = draft.name.trim()
  if (name.length < UPLOAD_LIMITS.nameMin) errors.name = 'Escribe el nombre del ejercicio.'
  else if (name.length > UPLOAD_LIMITS.nameMax) errors.name = `Usa como máximo ${UPLOAD_LIMITS.nameMax} caracteres.`

  if (!(EXERCISE_REGIONS as readonly string[]).includes(draft.region)) errors.region = 'Elige la región anatómica.'

  const steps = splitSteps(draft.steps)
  if (steps.length === 0) errors.steps = 'Describe al menos un paso, uno por línea.'
  else if (steps.length > UPLOAD_LIMITS.maxSteps) errors.steps = `Usa como máximo ${UPLOAD_LIMITS.maxSteps} pasos.`
  else if (steps.some((step) => step.length > UPLOAD_LIMITS.stepMax)) errors.steps = `Cada paso admite hasta ${UPLOAD_LIMITS.stepMax} caracteres.`

  const precautions = draft.precautions.trim()
  if (precautions.length === 0) errors.precautions = 'Indica las precauciones y cuándo suspender el ejercicio.'
  else if (precautions.length > UPLOAD_LIMITS.precautionsMax) errors.precautions = `Usa como máximo ${UPLOAD_LIMITS.precautionsMax} caracteres.`

  if (draft.visibility === null) errors.visibility = 'Elige quién podrá usar este ejercicio.'
  else if (draft.visibility === 'privado' && !consent.accepted) {
    errors.visibility = 'Este paciente aún no tiene un consentimiento informado digital vigente: no se puede subir material suyo.'
  } else if (draft.visibility === 'biblioteca' && !draft.rightsConfirmed) {
    errors.rightsConfirmed = 'Confirma que el video es tuyo o que tienes autorización para usarlo.'
  }

  if (!draft.warningAccepted) errors.warningAccepted = 'Confirma que leíste el aviso antes de subir el video.'

  return Object.keys(errors).length > 0 ? errors : null
}

/** Convierte un formulario YA validado en lo que se envía al servidor. */
export function uploadToInput(draft: UploadDraft, patientId: string, status: ExerciseApproval): UploadExerciseInput | null {
  if (!draft.file || draft.visibility === null) return null
  return {
    file: draft.file,
    name: draft.name.trim(),
    region: draft.region,
    instructions: splitSteps(draft.steps),
    precautions: draft.precautions.trim(),
    visibility: draft.visibility,
    patientId: draft.visibility === 'privado' ? patientId : undefined,
    rightsConfirmed: draft.visibility === 'biblioteca' ? draft.rightsConfirmed : false,
    warningAccepted: draft.warningAccepted,
    status,
  }
}
