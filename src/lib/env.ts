function positiveNumber(value: string | undefined, fallback: number): number {
  const parsed = Number(value)
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback
}

/**
 * Variables de entorno tipadas. Nunca se guardan secretos aquí: todo lo que
 * empieza con VITE_ queda visible en el navegador.
 */
export const env = {
  /** URL base de la API REST (vacío = mismo origen). */
  apiBaseUrl: import.meta.env.VITE_API_BASE_URL ?? '',
  /** true mientras no exista backend: usa datos simulados. */
  useMocks: import.meta.env.VITE_USE_MOCKS !== 'false',
  /** Minutos sin actividad antes de cerrar la sesión automáticamente. */
  idleTimeoutMinutes: positiveNumber(import.meta.env.VITE_IDLE_TIMEOUT_MINUTES, 15),
  /** Carpeta con los archivos WASM de MediaPipe (se sirven desde la propia app, ver scripts/setup-vision-assets.mjs). */
  visionWasmPath: import.meta.env.VITE_VISION_WASM_PATH ?? '/mediapipe/wasm',
  /** Modelo de detección de pose. "lite" es el más liviano para teléfonos; "full" es más preciso. */
  poseModelPath: import.meta.env.VITE_POSE_MODEL_PATH ?? '/mediapipe/models/pose_landmarker_lite.task',
} as const
