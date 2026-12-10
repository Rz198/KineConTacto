import type { PoseLandmarker } from '@mediapipe/tasks-vision'
import { env } from '@/lib/env'
import { errorText, verror, vlog, vwarn } from './diagnostics'
import type { PoseFrame } from './landmarks'

/**
 * Motor de detección de pose (MediaPipe PoseLandmarker, versión web).
 * Todo corre en el dispositivo del paciente: los cuadros de la cámara no se envían a ningún servidor.
 * La biblioteca, sus archivos WASM y el modelo se cargan solo al entrar a un ejercicio.
 */

let pending: Promise<PoseLandmarker> | null = null

export interface WebGLReport {
  ok: boolean
  version: 'webgl2' | 'webgl' | null
  renderer: string
}

let lastWebGL: WebGLReport = { ok: false, version: null, renderer: 'sin comprobar' }

/** Texto de ayuda cuando el navegador no tiene WebGL (MediaPipe lo usa aunque el delegado sea CPU). */
export const WEBGL_HELP =
  'Tu navegador no tiene WebGL disponible, y el seguimiento de movimiento lo necesita. ' +
  'En Chrome: Configuración → Sistema → activa «Usar aceleración gráfica cuando esté disponible», reinicia el navegador y revisa chrome://gpu (WebGL no debe decir «Disabled»). ' +
  'Cierra otras pestañas con cámara o video 3D y prueba en una ventana normal de Chrome o Edge (no un navegador embebido).'

/** Resultado de la última comprobación de WebGL (para el panel de diagnóstico). */
export function webglReport(): WebGLReport {
  return lastWebGL
}

/** Indica si un error es de WebGL (p. ej. «Cannot read properties of undefined (reading 'activeTexture')»). */
export function isWebGLError(text: string): boolean {
  return /activeTexture|webgl|gl_context/i.test(text)
}

/** Prueba crear un contexto WebGL igual de exigente que el de MediaPipe, antes de cargar el modelo. */
export function checkWebGL(): WebGLReport {
  const attributes = { alpha: false, antialias: false, depth: false, stencil: false, preserveDrawingBuffer: false }
  for (const kind of ['webgl2', 'webgl'] as const) {
    try {
      const gl = document.createElement('canvas').getContext(kind, attributes) as WebGLRenderingContext | null
      if (gl && typeof gl.activeTexture === 'function' && !gl.isContextLost()) {
        const info = gl.getExtension('WEBGL_debug_renderer_info')
        const renderer = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : 'desconocido'
        gl.getExtension('WEBGL_lose_context')?.loseContext()
        return { ok: true, version: kind, renderer }
      }
    } catch {
      // Se prueba con el siguiente tipo de contexto.
    }
  }
  return { ok: false, version: null, renderer: '—' }
}
let forceCpu = false
let activeDelegate: 'GPU' | 'CPU' | null = null

/** Máximo de espera para cargar el modelo; pasado ese tiempo se informa el error en vez de quedar "cargando" para siempre. */
const LOAD_TIMEOUT_MS = 45_000

/** Delegado con el que quedó funcionando el motor (null mientras no cargó). */
export function engineDelegate(): 'GPU' | 'CPU' | null {
  return activeDelegate
}

/**
 * Descarta el motor actual y obliga a usar el procesador (CPU) en la próxima carga.
 * Se usa cuando la GPU cargó bien pero falla al analizar cuadros (ocurre en algunos equipos).
 */
export function switchToCpu(): void {
  forceCpu = true
  pending = null
  activeDelegate = null
}

async function fetchCheck(url: string, label: string): Promise<void> {
  // Un servidor que responde la página principal (HTML) en vez del archivo es la causa típica de un "modelo corrupto".
  const response = await fetch(url, { method: 'HEAD' })
  const type = response.headers.get('content-type') ?? ''
  vlog(`${label}: HTTP ${response.status} (${type || 'sin content-type'})`)
  if (response.status === 404) throw new Error(`${label} no existe en ${url} (HTTP 404). Ejecuta «npm run setup:vision».`)
  if (type.includes('text/html')) throw new Error(`${label} devolvió HTML en vez del archivo (ruta incorrecta): ${url}`)
}

async function createLandmarker(): Promise<PoseLandmarker> {
  lastWebGL = checkWebGL()
  vlog('WebGL', lastWebGL)
  if (!lastWebGL.ok) throw new Error(WEBGL_HELP)
  vlog('1/3 cargando biblioteca MediaPipe…')
  const { FilesetResolver, PoseLandmarker: Landmarker } = await import('@mediapipe/tasks-vision')
  await fetchCheck(`${env.visionWasmPath}/vision_wasm_internal.wasm`, 'WASM')
  await fetchCheck(env.poseModelPath, 'Modelo de pose')
  vlog('2/3 preparando WASM…', env.visionWasmPath)
  const fileset = await FilesetResolver.forVisionTasks(env.visionWasmPath)
  const create = (delegate: 'GPU' | 'CPU') =>
    Landmarker.createFromOptions(fileset, {
      baseOptions: { modelAssetPath: env.poseModelPath, delegate },
      runningMode: 'VIDEO',
      numPoses: 1,
      minPoseDetectionConfidence: 0.5,
      minPosePresenceConfidence: 0.5,
      minTrackingConfidence: 0.5,
    })
  if (!forceCpu) {
    try {
      vlog('3/3 creando el detector (GPU)…')
      const landmarker = await create('GPU')
      activeDelegate = 'GPU'
      return landmarker
    } catch (error) {
      // Algunos dispositivos no soportan la aceleración por GPU: se usa el procesador.
      vwarn('La GPU no está disponible, se usa CPU.', errorText(error))
    }
  }
  vlog('3/3 creando el detector (CPU)…')
  const landmarker = await create('CPU')
  activeDelegate = 'CPU'
  return landmarker
}

export function loadPoseLandmarker(): Promise<PoseLandmarker> {
  if (!pending) {
    const attempt = Promise.race([
      createLandmarker(),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error(`El modelo tardó más de ${LOAD_TIMEOUT_MS / 1000} s en cargar.`)), LOAD_TIMEOUT_MS),
      ),
    ])
    pending = attempt.then(
      (landmarker) => {
        vlog(`motor listo (${activeDelegate})`)
        return landmarker
      },
      (error: unknown) => {
        pending = null // permite reintentar
        verror('no se pudo cargar el motor de pose', error)
        throw error
      },
    )
  }
  return pending
}

/** Un cuadro vacío: "no se detectó a nadie". */
export const EMPTY_FRAME: PoseFrame = { image: [], world: [] }

/** Detecta la pose en el cuadro actual del video. `timestampMs` debe aumentar en cada llamada. */
export function detectPose(landmarker: PoseLandmarker, video: HTMLVideoElement, timestampMs: number): PoseFrame {
  const result = landmarker.detectForVideo(video, timestampMs)
  const image = result.landmarks[0]
  const world = result.worldLandmarks[0]
  return image && world ? { image, world } : EMPTY_FRAME
}

// En desarrollo, al recargar este módulo en caliente se libera el detector anterior: cada detector ocupa un contexto
// WebGL y el navegador solo permite unos 16, tras lo cual los nuevos fallan con «Couldn't create webgl context».
if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    void pending?.then((landmarker) => landmarker.close()).catch(() => undefined)
    pending = null
    activeDelegate = null
  })
}
