/**
 * Filtros y orden de «Videos por revisar». Funciones puras: reciben la fecha de hoy en vez de leer el reloj,
 * así se pueden probar solas.
 */
import { startOfWeek } from '@/lib/format'
import { HIGH_PAIN_FROM } from '@/lib/pain'
import type { AnalysisOverall } from '@/types/vision'
import type { VideoSummary } from '@/types/video'

export type ResultFilter = 'todos' | 'atencion' | 'sin-analisis' | 'esperado'
export type DateFilter = 'todos' | 'semana' | 'mes'
export type SortKey = 'antiguos' | 'prioridad' | 'recientes'

export interface QueueFilters {
  search: string
  result: ResultFilter
  published: DateFilter
  /** Solo los videos en que el paciente indicó dolor alto. */
  highPain: boolean
  sort: SortKey
}

// El umbral de dolor alto es uno solo para toda la aplicación (también lo usan el chat y las alertas).
export { HIGH_PAIN_FROM }

export const DEFAULT_FILTERS: QueueFilters = {
  search: '',
  result: 'todos',
  published: 'todos',
  highPain: false,
  sort: 'antiguos',
}

export const resultLabels: Record<ResultFilter, string> = {
  todos: 'Todos',
  atencion: 'Requieren atención',
  'sin-analisis': 'No se pudo analizar',
  esperado: 'Dentro de lo esperado',
}

export const dateLabels: Record<DateFilter, string> = {
  todos: 'Cualquier fecha',
  semana: 'Esta semana',
  mes: 'Este mes',
}

export const sortLabels: Record<SortKey, string> = {
  antiguos: 'Más antiguos primero',
  prioridad: 'Prioridad clínica',
  recientes: 'Más recientes primero',
}

/** Minúsculas y sin tildes, para que «retraccion» encuentre «Retracción» y «JOSE» a «José». */
export function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim()
}

/** Un video sin análisis (aún no hay resultado) se agrupa con «No se pudo analizar». */
export function resultGroup(overall: AnalysisOverall | undefined): Exclude<ResultFilter, 'todos'> {
  if (overall === 'revisar' || overall === 'insuficiente') return 'atencion'
  if (overall === 'adecuada') return 'esperado'
  return 'sin-analisis'
}

export function hasHighPain(video: Pick<VideoSummary, 'pain'>): boolean {
  return typeof video.pain === 'number' && video.pain >= HIGH_PAIN_FROM
}

/** Todas las palabras escritas deben aparecer en el nombre del paciente o del ejercicio, en cualquier orden. */
export function matchesSearch(video: VideoSummary, search: string): boolean {
  const words = normalize(search).split(/\s+/).filter(Boolean)
  if (words.length === 0) return true
  const haystack = normalize(`${video.patient.fullName} ${video.exerciseName}`)
  return words.every((word) => haystack.includes(word))
}

export function matchesPublished(date: string, filter: DateFilter, today: string): boolean {
  if (filter === 'todos') return true
  if (filter === 'semana') return date >= startOfWeek(today) && date <= today
  return date.slice(0, 7) === today.slice(0, 7) && date <= today
}

// Menor número = más arriba en «Prioridad clínica»: primero lo que conviene revisar, al final lo esperado.
const priorityRank: Record<Exclude<ResultFilter, 'todos'>, number> = { atencion: 0, 'sin-analisis': 1, esperado: 2 }

function byOldest(a: VideoSummary, b: VideoSummary): number {
  return a.date.localeCompare(b.date) || a.patient.fullName.localeCompare(b.patient.fullName, 'es') || a.id.localeCompare(b.id)
}

export function sortVideos(videos: VideoSummary[], sort: SortKey): VideoSummary[] {
  const copy = [...videos]
  if (sort === 'recientes') return copy.sort((a, b) => byOldest(b, a))
  if (sort === 'prioridad') {
    return copy.sort((a, b) => {
      const pain = Number(hasHighPain(b)) - Number(hasHighPain(a)) // dolor alto, siempre arriba
      return pain || priorityRank[resultGroup(a.analysisOverall)] - priorityRank[resultGroup(b.analysisOverall)] || byOldest(a, b)
    })
  }
  return copy.sort(byOldest)
}

/** Solo los pendientes de revisión, con los filtros aplicados y ordenados. */
export function applyQueueFilters(items: VideoSummary[], filters: QueueFilters, today: string): VideoSummary[] {
  const filtered = items.filter(
    (video) =>
      video.status === 'pendiente-revision' &&
      matchesSearch(video, filters.search) &&
      (filters.result === 'todos' || resultGroup(video.analysisOverall) === filters.result) &&
      matchesPublished(video.date, filters.published, today) &&
      (!filters.highPain || hasHighPain(video)),
  )
  return sortVideos(filtered, filters.sort)
}

export function isFiltering(filters: QueueFilters): boolean {
  return (
    filters.search.trim() !== '' || filters.result !== 'todos' || filters.published !== 'todos' || filters.highPain
  )
}

/** Cuántos videos hay en cada grupo de resultado, con los demás filtros ya aplicados (para mostrar en los botones). */
export function countByResult(items: VideoSummary[], filters: QueueFilters, today: string): Record<ResultFilter, number> {
  const base = applyQueueFilters(items, { ...filters, result: 'todos' }, today)
  const counts: Record<ResultFilter, number> = { todos: base.length, atencion: 0, 'sin-analisis': 0, esperado: 0 }
  for (const video of base) counts[resultGroup(video.analysisOverall)] += 1
  return counts
}
