/**
 * Cálculos de «Mi progreso». Funciones puras (sin React, sin red, sin la fecha del sistema): reciben todo lo que
 * necesitan y se pueden probar solas. Ninguna divide por cero: sin ejercicios o sin meta asignada devuelven 0.
 *
 * El lenguaje de los textos es siempre amable: nunca «fallaste», «atrasado» ni «vencido».
 */

function limitar(valor: number, min: number, max: number): number {
  if (!Number.isFinite(valor)) return min
  return Math.min(max, Math.max(min, valor))
}

// ── Adherencia semanal ─────────────────────────────────────────────────────────

/** `(rutinasCompletadasEstaSemana / metaSemanal) * 100`, redondeado y con tope de 100. Sin meta, 0. */
export function adherenciaSemanal(completadas: number, meta: number): number {
  if (!(meta > 0) || !(completadas > 0)) return 0
  return Math.min(100, Math.round((completadas / meta) * 100))
}

export type EstadoSemanal = 'completada' | 'al-dia' | 'en-progreso' | 'necesita-retomar'

export const etiquetaEstadoSemanal: Record<EstadoSemanal, string> = {
  completada: 'Semana completada',
  'al-dia': 'Al día',
  'en-progreso': 'En progreso',
  'necesita-retomar': 'Necesita retomar',
}

/** Días sin actividad a partir de los cuales se sugiere retomar. */
export const DIAS_SIN_ACTIVIDAD_PARA_RETOMAR = 3

export interface EntradaEstadoSemanal {
  completadas: number
  meta: number
  /** Días que lleva la semana, contando hoy (1 = lunes … 7 = domingo). */
  diasTranscurridos: number
  /** Días desde la última actividad; null si nunca registró una. */
  diasSinActividad: number | null
}

/**
 * - `completada`: ya cumplió su meta.
 * - `necesita-retomar`: lleva más de 3 días sin actividad y aún no cumple su meta.
 * - `al-dia`: lleva al menos las rutinas que corresponden al avance de la semana (meta × días transcurridos / 7).
 * - `en-progreso`: el resto de los casos, incluida una semana sin meta asignada.
 */
export function estadoSemanal(entrada: EntradaEstadoSemanal): EstadoSemanal {
  const { completadas, meta } = entrada
  if (meta > 0 && completadas >= meta) return 'completada'
  if (meta <= 0) return 'en-progreso'
  if (entrada.diasSinActividad !== null && entrada.diasSinActividad > DIAS_SIN_ACTIVIDAD_PARA_RETOMAR) {
    return 'necesita-retomar'
  }
  const dias = limitar(entrada.diasTranscurridos, 1, 7)
  const esperadas = Math.ceil((meta * dias) / 7 - 1e-9)
  return completadas >= esperadas ? 'al-dia' : 'en-progreso'
}

export function rutinasFaltantes(completadas: number, meta: number): number {
  return meta > 0 ? Math.max(0, meta - Math.max(0, completadas)) : 0
}

/** Pocos días para cerrar la semana: desde aquí se muestra el aviso amable. */
export const DIAS_PARA_AVISAR = 3

export interface EntradaAvisoSemanal {
  completadas: number
  meta: number
  /** Días que quedan de la semana contando hoy (7 = lunes … 1 = domingo). */
  diasRestantes: number
}

export type AvisoSemanal = { tipo: 'meta-lograda' | 'recordatorio'; texto: string } | null

/** Aviso amable cuando quedan pocos días y falta alguna rutina; mensaje de logro cuando ya cumplió. */
export function avisoSemanal(entrada: EntradaAvisoSemanal): AvisoSemanal {
  const { completadas, meta, diasRestantes } = entrada
  if (!(meta > 0)) return null
  if (completadas >= meta) {
    return { tipo: 'meta-lograda', texto: '¡Completaste tu meta de esta semana! Lo que sigas haciendo suma a tu recuperación.' }
  }
  if (diasRestantes > DIAS_PARA_AVISAR) return null
  const faltan = rutinasFaltantes(completadas, meta)
  const cuando = diasRestantes <= 1 ? 'hoy' : 'hoy o mañana'
  const texto =
    faltan === 1
      ? `Te falta 1 rutina para completar tu semana. ¿Tienes 15 minutos ${cuando}?`
      : `Te faltan ${faltan} rutinas para completar tu semana. Cada una suma: ¿tienes 15 minutos ${cuando}?`
  return { tipo: 'recordatorio', texto }
}

// ── Calendario de la semana ────────────────────────────────────────────────────

export interface DiaSemana {
  /** Fecha ISO (yyyy-mm-dd). */
  fecha: string
  letra: string
  numero: number
  completado: boolean
  esHoy: boolean
  esFuturo: boolean
  /** El paciente lo marcó como «día planeado» (solo días futuros). */
  planeado: boolean
}

const LETRAS = ['L', 'M', 'M', 'J', 'V', 'S', 'D'] as const

function sumarDias(iso: string, dias: number): string {
  const [anio, mes, dia] = iso.split('-').map(Number)
  const fecha = new Date(anio ?? 1970, (mes ?? 1) - 1, (dia ?? 1) + dias)
  const m = String(fecha.getMonth() + 1).padStart(2, '0')
  const d = String(fecha.getDate()).padStart(2, '0')
  return `${fecha.getFullYear()}-${m}-${d}`
}

/** Tira de 7 días (lunes a domingo). Los días no son obligatorios: cualquier día en que complete su rutina se marca. */
export function construirSemana(
  lunes: string,
  hoy: string,
  fechasCompletadas: readonly string[],
  fechasPlaneadas: readonly string[],
): DiaSemana[] {
  const completadas = new Set(fechasCompletadas)
  const planeadas = new Set(fechasPlaneadas)
  return LETRAS.map((letra, indice) => {
    const fecha = sumarDias(lunes, indice)
    const esFuturo = fecha > hoy
    return {
      fecha,
      letra,
      numero: Number(fecha.slice(8, 10)),
      completado: completadas.has(fecha),
      esHoy: fecha === hoy,
      esFuturo,
      planeado: esFuturo && planeadas.has(fecha),
    }
  })
}

/** Días transcurridos de la semana contando hoy (1 = lunes … 7 = domingo). */
export function diasTranscurridosSemana(lunes: string, hoy: string): number {
  const [a1, m1, d1] = lunes.split('-').map(Number)
  const [a2, m2, d2] = hoy.split('-').map(Number)
  const inicio = Date.UTC(a1 ?? 1970, (m1 ?? 1) - 1, d1 ?? 1)
  const actual = Date.UTC(a2 ?? 1970, (m2 ?? 1) - 1, d2 ?? 1)
  return limitar(Math.round((actual - inicio) / 86_400_000) + 1, 1, 7)
}

/** Una semana ya cerrada que quedó por debajo de su meta (se registra en el historial, sin juicio). */
export function semanaCerradaSinMeta(semana: { goal: number; completed: number }): boolean {
  return semana.goal > 0 && semana.completed < semana.goal
}
