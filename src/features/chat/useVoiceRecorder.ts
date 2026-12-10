import { useCallback, useEffect, useRef, useState } from 'react'

export type RecorderState = 'idle' | 'recording' | 'preview'

export interface Recording {
  blob: Blob
  /** Dirección local para escucharla antes de enviar (se libera al descartar). */
  url: string
  durationSeconds: number
}

const MIME_CANDIDATES = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus']

function pickMimeType(): string | undefined {
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') return undefined
  return MIME_CANDIDATES.find((type) => MediaRecorder.isTypeSupported(type))
}

function friendlyError(error: unknown): string {
  const name = (error as { name?: string } | null)?.name
  if (name === 'NotAllowedError' || name === 'SecurityError') {
    return 'No pudimos usar el micrófono. Permite el acceso en tu navegador o escribe tu mensaje.'
  }
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'No encontramos un micrófono en este dispositivo.'
  return 'No pudimos grabar el audio. Inténtalo de nuevo o escribe tu mensaje.'
}

/**
 * Grabación de mensajes de voz con el micrófono del dispositivo.
 * Flujo: start → (grabando) → stop → vista previa → send o discard. Nada se envía solo al detener.
 */
export function useVoiceRecorder(maxSeconds = 120) {
  const [state, setState] = useState<RecorderState>('idle')
  const [seconds, setSeconds] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [recording, setRecording] = useState<Recording | null>(null)

  const recorderRef = useRef<MediaRecorder | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const chunksRef = useRef<Blob[]>([])
  const timerRef = useRef<number | null>(null)
  const startedAtRef = useRef(0)
  const keepRef = useRef(true)
  const urlRef = useRef<string | null>(null)

  const supported =
    typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined'

  const releaseStream = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop())
    streamRef.current = null
    if (timerRef.current !== null) window.clearInterval(timerRef.current)
    timerRef.current = null
  }, [])

  const revokeUrl = useCallback(() => {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current)
    urlRef.current = null
  }, [])

  const stop = useCallback(() => {
    if (recorderRef.current && recorderRef.current.state !== 'inactive') recorderRef.current.stop()
  }, [])

  const start = useCallback(async () => {
    if (!supported) {
      setError('Tu navegador no permite grabar audio. Puedes escribir tu mensaje.')
      return
    }
    setError(null)
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      streamRef.current = stream
      const mimeType = pickMimeType()
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined)
      recorderRef.current = recorder
      chunksRef.current = []
      keepRef.current = true

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data)
      }
      recorder.onstop = () => {
        const duration = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000))
        releaseStream()
        if (!keepRef.current) {
          setState('idle')
          setSeconds(0)
          return
        }
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || mimeType || 'audio/webm' })
        revokeUrl()
        urlRef.current = URL.createObjectURL(blob)
        setRecording({ blob, url: urlRef.current, durationSeconds: duration })
        setState('preview')
      }

      startedAtRef.current = Date.now()
      setSeconds(0)
      setState('recording')
      recorder.start()
      timerRef.current = window.setInterval(() => {
        const elapsed = Math.floor((Date.now() - startedAtRef.current) / 1000)
        setSeconds(elapsed)
        if (elapsed >= maxSeconds) stop()
      }, 250)
    } catch (caught) {
      releaseStream()
      setState('idle')
      setError(friendlyError(caught))
    }
  }, [supported, maxSeconds, releaseStream, revokeUrl, stop])

  /** Cancela una grabación en curso o descarta la vista previa. */
  const discard = useCallback(() => {
    keepRef.current = false
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop()
    } else {
      releaseStream()
      setState('idle')
      setSeconds(0)
    }
    revokeUrl()
    setRecording(null)
    setState('idle')
  }, [releaseStream, revokeUrl])

  // Al salir de la pantalla se suelta el micrófono y se libera la grabación.
  useEffect(
    () => () => {
      keepRef.current = false
      if (recorderRef.current && recorderRef.current.state !== 'inactive') recorderRef.current.stop()
      releaseStream()
      revokeUrl()
    },
    [releaseStream, revokeUrl],
  )

  return { supported, state, seconds, error, recording, start, stop, discard, clearError: () => setError(null) }
}
