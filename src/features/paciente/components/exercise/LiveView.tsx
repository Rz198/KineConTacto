import type { ReactNode, RefObject } from 'react'
import { LoaderCircle } from 'lucide-react'

interface LiveViewProps {
  videoRef: RefObject<HTMLVideoElement | null>
  canvasRef: RefObject<HTMLCanvasElement | null>
  /** Ancho / alto del video de la cámara. */
  aspect: number
  onMetadata: (video: HTMLVideoElement) => void
  /** Etiquetas sobre la imagen (serie, repetición). */
  topLeft?: ReactNode
  topRight?: ReactNode
  bottomLeft?: ReactNode
  /** Contenido centrado sobre la imagen (cuenta regresiva, avisos de carga). */
  center?: ReactNode
  loadingLabel?: string
}

/**
 * Imagen de la cámara con el esqueleto encima. Se muestra como espejo (como un espejo de verdad,
 * más natural para ejercitarse); el video que se graba y envía NO está espejado.
 * El video y el canvas comparten tamaño y proporción para que los puntos coincidan con el cuerpo.
 */
export function LiveView({ videoRef, canvasRef, aspect, onMetadata, topLeft, topRight, bottomLeft, center, loadingLabel }: LiveViewProps) {
  return (
    <div
      className="relative mx-auto overflow-hidden rounded-2xl bg-black"
      style={{ aspectRatio: aspect, width: `min(100%, calc(62dvh * ${aspect}))` }}
    >
      <div className="absolute inset-0 -scale-x-100">
        <video
          ref={videoRef}
          muted
          playsInline
          autoPlay
          aria-label="Imagen de tu cámara"
          className="size-full"
          onLoadedMetadata={(event) => onMetadata(event.currentTarget)}
        />
        <canvas ref={canvasRef} aria-hidden="true" className="absolute inset-0 size-full" />
      </div>

      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-3">
        <div>{topLeft}</div>
        <div>{topRight}</div>
      </div>

      <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end p-3">
        <div>{bottomLeft}</div>
      </div>

      {loadingLabel && (
        <div
          role="status"
          className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/60 p-6 text-center text-white"
        >
          <LoaderCircle className="size-8 animate-spin" aria-hidden="true" />
          <p className="text-base font-semibold">{loadingLabel}</p>
        </div>
      )}

      {center && <div className="pointer-events-none absolute inset-0 flex items-center justify-center">{center}</div>}
    </div>
  )
}

/** Etiqueta legible sobre cualquier fondo de video. */
export function VideoChip({ children, large = false }: { children: ReactNode; large?: boolean }) {
  return (
    <span
      className={`inline-block rounded-full bg-black/70 font-bold text-white ${large ? 'px-4 py-1.5 text-lg' : 'px-3 py-1 text-sm'}`}
    >
      {children}
    </span>
  )
}
