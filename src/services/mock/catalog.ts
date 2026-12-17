import { EXERCISES } from '@/features/vision/exercises'
import type { CatalogExercise, DemoVideo, ExerciseCategory, ExerciseIntensity, TreatmentStage } from '@/types/plan'
import type { ExerciseId } from '@/types/vision'

/**
 * SOLO DATOS SIMULADOS. Catálogo de ejercicios de hombro.
 * Nombre, unidad y meta de partida salen de las reglas de seguimiento por cámara (EXERCISES),
 * así lo que el kinesiólogo indica y lo que el paciente hace con la cámara siempre coinciden.
 */

interface CatalogMeta {
  summary: string
  category: ExerciseCategory
  intensity: ExerciseIntensity
  stages: TreatmentStage[]
  sets: number
  reps: number
  daysPerWeek: number
}

const META: Record<ExerciseId, CatalogMeta> = {
  'rotacion-externa': {
    summary: 'Fortalecimiento de los rotadores externos con resistencia suave.',
    category: 'fortalecimiento',
    intensity: 'media',
    stages: ['fortalecimiento'],
    sets: 2,
    reps: 10,
    daysPerWeek: 4,
  },
  'elevacion-lateral': {
    summary: 'Elevar el brazo hacia el costado para recuperar el rango de movimiento.',
    category: 'movilidad',
    intensity: 'media',
    stages: ['inicial', 'fortalecimiento'],
    sets: 2,
    reps: 10,
    daysPerWeek: 4,
  },
  'elevacion-frontal': {
    summary: 'Elevar el brazo hacia adelante con ayuda de la otra mano.',
    category: 'movilidad',
    intensity: 'baja',
    stages: ['inicial'],
    sets: 2,
    reps: 10,
    daysPerWeek: 4,
  },
  'pendulo-codman': {
    summary: 'Movilidad suave con el brazo colgando y relajado.',
    category: 'movilidad',
    intensity: 'baja',
    stages: ['inicial'],
    sets: 2,
    reps: 8,
    daysPerWeek: 4,
  },
  'retraccion-escapular': {
    summary: 'Activación de la cintura escapular juntando los omóplatos.',
    category: 'control-escapular',
    intensity: 'baja',
    stages: ['inicial', 'fortalecimiento'],
    sets: 2,
    reps: 10,
    daysPerWeek: 4,
  },
}

/** Orden en que se muestran los ejercicios. */
export const CATALOG_ORDER: ExerciseId[] = [
  'pendulo-codman',
  'elevacion-frontal',
  'elevacion-lateral',
  'rotacion-externa',
  'retraccion-escapular',
]

// ── Videos de demostración ─────────────────────────────────────────────────────
// Basta con dejar el archivo en src/assets/catalogo/ con el identificador del ejercicio como nombre
// (ej.: pendulo-codman.mp4 y, si se quiere, pendulo-codman.jpg como portada). Ver LEEME.md de esa carpeta.
// Con la API real, el servidor entrega la dirección (firmada y con vencimiento) en `demoVideo`.

const videoFiles = import.meta.glob<string>('../../assets/catalogo/*.{mp4,webm}', {
  eager: true,
  query: '?url',
  import: 'default',
})
const posterFiles = import.meta.glob<string>('../../assets/catalogo/*.{jpg,jpeg,png,webp}', {
  eager: true,
  query: '?url',
  import: 'default',
})

function baseName(path: string): string {
  const file = path.split('/').pop() ?? path
  return file.replace(/\.[^.]+$/, '')
}

function indexByName(files: Record<string, string>): Map<string, string> {
  return new Map(Object.entries(files).map(([path, url]) => [baseName(path), url]))
}

const videosByName = indexByName(videoFiles)
const postersByName = indexByName(posterFiles)

function demoVideoFor(id: ExerciseId): DemoVideo | undefined {
  const src = videosByName.get(id)
  if (!src) return undefined
  return { src, poster: postersByName.get(id) }
}

/** Catálogo completo, sin sugerencias (esas dependen de cada paciente). */
export function buildCatalog(): CatalogExercise[] {
  return CATALOG_ORDER.map((id) => {
    const spec = EXERCISES[id]
    const meta = META[id]
    return {
      id,
      origin: 'base' as const,
      supportsAiTracking: true,
      name: spec.name,
      summary: meta.summary,
      category: meta.category,
      intensity: meta.intensity,
      stages: meta.stages,
      instructions: spec.instructions,
      unit: spec.unit,
      defaults: { sets: meta.sets, reps: meta.reps, daysPerWeek: meta.daysPerWeek, target: spec.defaultTarget },
      demoVideo: demoVideoFor(id),
    }
  })
}

// ── Videos de muestra de pacientes ─────────────────────────────────────────────
// Mientras no existan videos reales de pacientes, los simulados reutilizan los videos de demostración
// del catálogo (el del ejercicio que corresponde). Son solo de prueba: con la API real llegan los de cada paciente.

const DEMO_SECONDS: Partial<Record<ExerciseId, number>> = {
  'pendulo-codman': 15,
  'elevacion-frontal': 10,
  'elevacion-lateral': 10,
  'retraccion-escapular': 11,
  'rotacion-externa': 10,
}

export interface SampleVideo {
  src: string
  poster?: string
  durationSeconds: number
}

/** Video de muestra para un ejercicio (por su nombre), o undefined si ese ejercicio no tiene video cargado. */
export function sampleVideoFor(exerciseName: string): SampleVideo | undefined {
  const spec = Object.values(EXERCISES).find((candidate) => candidate.name === exerciseName)
  if (!spec) return undefined
  const video = demoVideoFor(spec.id)
  if (!video) return undefined
  return { ...video, durationSeconds: DEMO_SECONDS[spec.id] ?? 10 }
}
