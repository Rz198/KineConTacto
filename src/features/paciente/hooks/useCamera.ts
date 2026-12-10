import { useCallback, useEffect, useRef, useState } from 'react'

export type CameraStatus =
  | 'inactiva'
  | 'solicitando'
  | 'activa'
  /** La persona (o su navegador) bloqueó el acceso a la cámara. */
  | 'denegada'
  | 'sin-camara'
  /** Otra aplicación está usando la cámara. */
  | 'en-uso'
  /** La página no se abrió por HTTPS: el navegador no permite usar la cámara. */
  | 'insegura'
  | 'error'

interface UseCameraResult {
  status: CameraStatus
  stream: MediaStream | null
  /** Pide permiso y enciende la cámara. Devuelve true si quedó activa. */
  request: () => Promise<boolean>
  stop: () => void
}

function statusFromError(error: unknown): CameraStatus {
  const name = error instanceof DOMException ? error.name : ''
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError') return 'denegada'
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') return 'sin-camara'
  if (name === 'NotReadableError' || name === 'TrackStartError' || name === 'AbortError') return 'en-uso'
  if (name === 'SecurityError') return 'insegura'
  return 'error'
}

/**
 * Acceso a la cámara frontal, solo video (nunca audio). El permiso se pide únicamente cuando la
 * persona pulsa el botón, después de explicarle para qué se usa. La cámara se apaga al salir.
 */
export function useCamera(): UseCameraResult {
  const [status, setStatus] = useState<CameraStatus>('inactiva')
  const [stream, setStream] = useState<MediaStream | null>(null)
  const streamRef = useRef<MediaStream | null>(null)

  const stop = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop())
    streamRef.current = null
    setStream(null)
    setStatus((current) => (current === 'activa' || current === 'solicitando' ? 'inactiva' : current))
  }, [])

  const request = useCallback(async (): Promise<boolean> => {
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      setStatus('insegura')
      return false
    }
    setStatus('solicitando')
    try {
      let media: MediaStream
      try {
        media = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 } },
          audio: false,
        })
      } catch (error) {
        // Una cámara que no cumple lo pedido: se reintenta sin exigencias.
        if (error instanceof DOMException && error.name === 'OverconstrainedError') {
          media = await navigator.mediaDevices.getUserMedia({ video: true, audio: false })
        } else {
          throw error
        }
      }
      streamRef.current = media
      setStream(media)
      setStatus('activa')
      // Si la cámara se desconecta o la toma otra aplicación, se avisa en vez de quedar congelada.
      media.getVideoTracks().forEach((track) =>
        track.addEventListener('ended', () => {
          if (streamRef.current === media) {
            streamRef.current = null
            setStream(null)
            setStatus('error')
          }
        }),
      )
      return true
    } catch (error) {
      setStatus(statusFromError(error))
      return false
    }
  }, [])

  // Si el permiso ya estaba bloqueado, se muestra de inmediato cómo activarlo.
  useEffect(() => {
    let cancelled = false
    let permission: PermissionStatus | null = null
    const sync = () => {
      if (!permission || cancelled) return
      setStatus((current) => {
        if (permission?.state === 'denied') return current === 'activa' ? current : 'denegada'
        return current === 'denegada' ? 'inactiva' : current
      })
    }
    navigator.permissions
      ?.query({ name: 'camera' as PermissionName })
      .then((result) => {
        if (cancelled) return
        permission = result
        sync()
        result.addEventListener('change', sync)
      })
      .catch(() => undefined) // no todos los navegadores permiten consultarlo
    return () => {
      cancelled = true
      permission?.removeEventListener('change', sync)
    }
  }, [])

  useEffect(() => () => stop(), [stop])

  return { status, stream, request, stop }
}
