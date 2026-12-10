/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_BASE_URL?: string
  readonly VITE_USE_MOCKS?: string
  readonly VITE_IDLE_TIMEOUT_MINUTES?: string
  readonly VITE_VISION_WASM_PATH?: string
  readonly VITE_POSE_MODEL_PATH?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
