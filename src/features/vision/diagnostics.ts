/**
 * Diagnóstico del seguimiento de movimiento.
 *
 * Los registros `[KC visión]` aparecen en la consola del navegador (F12 → Console) en desarrollo
 * (`npm run dev`) y, en cualquier build, cuando se abre la página con `?debug=1` (queda activo en
 * ese navegador hasta ejecutar `localStorage.removeItem('kc.debug')`).
 * Los errores se muestran SIEMPRE: antes se descartaban en silencio y no había forma de saber
 * si fallaba el modelo, el canvas o el video.
 */

const FLAG = 'kc.debug'
const PREFIX = '[KC visión]'

export function debugEnabled(): boolean {
  try {
    if (new URLSearchParams(window.location.search).get('debug') === '1') {
      localStorage.setItem(FLAG, '1')
    }
    return import.meta.env.DEV || localStorage.getItem(FLAG) === '1'
  } catch {
    return import.meta.env.DEV
  }
}

export function vlog(step: string, data?: unknown): void {
  if (!debugEnabled()) return
  if (data === undefined) console.info(`${PREFIX} ${step}`)
  else console.info(`${PREFIX} ${step}`, data)
}

export function vwarn(step: string, data?: unknown): void {
  if (data === undefined) console.warn(`${PREFIX} ${step}`)
  else console.warn(`${PREFIX} ${step}`, data)
}

export function verror(step: string, error: unknown): void {
  console.error(`${PREFIX} ${step}`, error)
}

export function errorText(error: unknown): string {
  if (error instanceof Error) return `${error.name}: ${error.message}`
  return String(error)
}

/** Estado del flujo, leído por el panel `?debug=1` (no provoca renders: se actualiza en un ref). */
export interface PipelineStats {
  /** Motor de pose. */
  engine: 'cargando' | 'listo' | 'error'
  engineDelegate: string
  engineError: string
  /** WebGL del navegador: MediaPipe lo necesita incluso en modo CPU. */
  webgl: string
  /** Video y canvas. */
  videoState: string
  videoSize: string
  canvasSize: string
  /** Bucle de cuadros. */
  loop: 'detenido' | 'rvfc' | 'raf'
  frames: number
  fps: number
  detectErrors: number
  lastDetectError: string
  landmarks: number
  /** Análisis y grabación. */
  stage: string
  recorder: string
  recorderBytes: number
}

export function emptyStats(): PipelineStats {
  return {
    engine: 'cargando',
    engineDelegate: '—',
    engineError: '',
    webgl: '—',
    videoState: '—',
    videoSize: '—',
    canvasSize: '—',
    loop: 'detenido',
    frames: 0,
    fps: 0,
    detectErrors: 0,
    lastDetectError: '',
    landmarks: 0,
    stage: '—',
    recorder: 'sin iniciar',
    recorderBytes: 0,
  }
}
