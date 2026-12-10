import { cn } from '@/lib/cn'
import { formatClock } from '@/lib/format'

interface VideoThumbProps {
  poster: string
  durationSeconds: number
  className?: string
}

/** Portada 16:9 con la duración en la esquina, como en una lista de videos. */
export function VideoThumb({ poster, durationSeconds, className }: VideoThumbProps) {
  return (
    <div className={cn('relative aspect-video overflow-hidden rounded-xl bg-mint-100', className)}>
      <img src={poster} alt="" loading="lazy" className="size-full object-cover" />
      <span className="absolute bottom-1.5 right-1.5 rounded-md bg-black/80 px-1.5 py-0.5 text-xs font-semibold text-white">
        <span className="sr-only">Duración: </span>
        {formatClock(durationSeconds)}
      </span>
    </div>
  )
}
