import { errorText, verror, vlog } from './diagnostics'

const MIME_CANDIDATES = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm', 'video/mp4']

/** Formato de video que este navegador sabe grabar, o null si no puede grabar. */
export function supportedVideoMime(): string | null {
  if (typeof MediaRecorder === 'undefined') return null
  return MIME_CANDIDATES.find((mime) => MediaRecorder.isTypeSupported(mime)) ?? null
}

/** Graba el video de la cámara (sin audio). Las pausas no quedan en el archivo. */
export class SessionRecorder {
  private recorder: MediaRecorder | null = null
  private chunks: Blob[] = []
  private mime = ''

  /** Último motivo por el que no se pudo grabar (vacío si todo va bien). */
  error = ''

  /** Estado legible para el panel de diagnóstico. */
  get state(): string {
    return this.recorder?.state ?? 'sin iniciar'
  }

  get bytes(): number {
    return this.chunks.reduce((total, chunk) => total + chunk.size, 0)
  }

  /** Devuelve false si el navegador no puede grabar (el motivo queda en `error`). */
  start(stream: MediaStream): boolean {
    this.error = ''
    const mime = supportedVideoMime()
    if (!mime) {
      this.error = 'Este navegador no puede grabar video (MediaRecorder no disponible o sin formato compatible).'
      verror('grabación', this.error)
      return false
    }
    const track = stream.getVideoTracks()[0]
    if (!track || track.readyState !== 'live') {
      this.error = 'La cámara no está transmitiendo video (la pista no está activa).'
      verror('grabación', this.error)
      return false
    }
    try {
      this.mime = mime
      this.chunks = []
      this.recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 1_500_000 })
      this.recorder.addEventListener('dataavailable', (event) => {
        if (event.data.size > 0) this.chunks.push(event.data)
        vlog(`grabación: fragmento de ${event.data.size} bytes (total ${this.bytes})`)
      })
      this.recorder.addEventListener('error', (event) => {
        this.error = errorText((event as Event & { error?: unknown }).error ?? 'error desconocido de MediaRecorder')
        verror('grabación', this.error)
      })
      this.recorder.start(1000)
      vlog(`grabación iniciada (${mime})`)
      return true
    } catch (error) {
      this.error = errorText(error)
      this.recorder = null
      verror('no se pudo iniciar la grabación', error)
      return false
    }
  }

  pause(): void {
    if (this.recorder?.state === 'recording') this.recorder.pause()
  }

  resume(): void {
    if (this.recorder?.state === 'paused') this.recorder.resume()
  }

  /** Termina la grabación y entrega el video (null si no se grabó nada). */
  stop(): Promise<Blob | null> {
    const recorder = this.recorder
    if (!recorder || recorder.state === 'inactive') return Promise.resolve(this.build())
    return new Promise((resolve) => {
      recorder.addEventListener('stop', () => resolve(this.build()), { once: true })
      recorder.stop()
    })
  }

  private build(): Blob | null {
    this.recorder = null
    return this.chunks.length > 0 ? new Blob(this.chunks, { type: this.mime.split(';')[0] }) : null
  }
}
