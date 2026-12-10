#!/usr/bin/env node
/**
 * Prepara los archivos que necesita el seguimiento de movimiento (MediaPipe) para funcionar
 * desde el propio servidor, sin depender de CDN externos:
 *   - public/mediapipe/wasm/*                       (copiados de node_modules/@mediapipe/tasks-vision)
 *   - public/mediapipe/models/pose_landmarker_lite.task  (descargado una sola vez)
 *
 * Nunca hace fallar la instalación: si no hay red, avisa y deja el comando `npm run setup:vision`
 * para reintentar.
 */
import { copyFile, mkdir, readdir, stat, writeFile } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const wasmSource = join(root, 'node_modules', '@mediapipe', 'tasks-vision', 'wasm')
const wasmTarget = join(root, 'public', 'mediapipe', 'wasm')
const modelTarget = join(root, 'public', 'mediapipe', 'models', 'pose_landmarker_lite.task')
const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task'

const exists = async (path) => {
  try {
    await stat(path)
    return true
  } catch {
    return false
  }
}

async function copyWasm() {
  if (!(await exists(wasmSource))) {
    console.warn('[visión] No se encontró @mediapipe/tasks-vision. Ejecuta `npm install` y luego `npm run setup:vision`.')
    return false
  }
  await mkdir(wasmTarget, { recursive: true })
  const files = await readdir(wasmSource)
  for (const file of files) await copyFile(join(wasmSource, file), join(wasmTarget, file))
  console.log(`[visión] ${files.length} archivos WASM copiados a public/mediapipe/wasm`)
  return true
}

async function downloadModel() {
  if (await exists(modelTarget)) {
    console.log('[visión] El modelo de pose ya está en public/mediapipe/models')
    return true
  }
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 60_000)
  try {
    const response = await fetch(MODEL_URL, { signal: controller.signal })
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    const buffer = Buffer.from(await response.arrayBuffer())
    if (buffer.byteLength < 1_000_000) throw new Error('descarga incompleta')
    await mkdir(dirname(modelTarget), { recursive: true })
    await writeFile(modelTarget, buffer)
    console.log(`[visión] Modelo de pose descargado (${(buffer.byteLength / 1_048_576).toFixed(1)} MB)`)
    return true
  } catch (error) {
    console.warn(
      `[visión] No se pudo descargar el modelo de pose (${error instanceof Error ? error.message : error}).\n` +
        `         Descárgalo desde ${MODEL_URL}\n` +
        '         y guárdalo en public/mediapipe/models/, o reintenta con `npm run setup:vision`.',
    )
    return false
  } finally {
    clearTimeout(timer)
  }
}

try {
  await copyWasm()
  await downloadModel()
} catch (error) {
  console.warn('[visión] La preparación del seguimiento de movimiento no terminó:', error)
}
