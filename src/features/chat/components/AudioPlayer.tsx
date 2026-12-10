import { useEffect, useRef, useState } from 'react'
import { Pause, Play } from 'lucide-react'
import { cn } from '@/lib/cn'
import { formatClock } from '@/lib/format'

interface AudioPlayerProps {
  src: string
  /** Duración conocida (los audios grabados en el navegador no la traen en sus metadatos). */
  durationSeconds: number
  /** "own" = sobre fondo de color (mensaje propio); "other" = sobre fondo claro. */
  tone?: 'own' | 'other'
  label?: string
}

/** Reproductor propio: botón, barra de avance y duración. Sin botón de descarga. */
export function AudioPlayer({ src, durationSeconds, tone = 'other', label = 'Mensaje de voz' }: AudioPlayerProps) {
  const audioRef = useRef<HTMLAudioElement>(null)
  const [playing, setPlaying] = useState(false)
  const [current, setCurrent] = useState(0)
  const total = Math.max(1, durationSeconds)

  useEffect(() => {
    const audio = audioRef.current
    return () => audio?.pause()
  }, [])

  function toggle() {
    const audio = audioRef.current
    if (!audio) return
    if (playing) {
      audio.pause()
    } else {
      void audio.play().catch(() => setPlaying(false))
    }
  }

  function seek(value: number) {
    const audio = audioRef.current
    if (!audio) return
    audio.currentTime = value
    setCurrent(value)
  }

  const own = tone === 'own'
  return (
    <div className="flex w-full min-w-52 items-center gap-3">
      <audio
        ref={audioRef}
        src={src}
        preload="metadata"
        controlsList="nodownload noplaybackrate"
        onContextMenu={(event) => event.preventDefault()}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => {
          setPlaying(false)
          setCurrent(0)
        }}
        onTimeUpdate={(event) => setCurrent(Math.min(event.currentTarget.currentTime, total))}
      />
      <button
        type="button"
        onClick={toggle}
        aria-label={playing ? `Pausar ${label.toLowerCase()}` : `Reproducir ${label.toLowerCase()}`}
        className={cn(
          'flex size-10 shrink-0 items-center justify-center rounded-full transition-colors',
          own ? 'bg-white text-brand-700 hover:bg-mint-50' : 'bg-brand-600 text-white hover:bg-brand-700',
        )}
      >
        {playing ? <Pause className="size-5" aria-hidden="true" /> : <Play className="size-5" aria-hidden="true" />}
      </button>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <input
          type="range"
          min={0}
          max={total}
          step={0.1}
          value={current}
          onChange={(event) => seek(Number(event.target.value))}
          aria-label={`Avance del ${label.toLowerCase()}`}
          aria-valuetext={`${formatClock(current)} de ${formatClock(total)}`}
          className={cn('h-2 w-full cursor-pointer', own ? 'accent-white' : 'accent-brand-600')}
        />
        <span className={cn('text-xs tabular-nums', own ? 'text-white/90' : 'text-ink-soft')}>
          {formatClock(playing || current > 0 ? current : total)} / {formatClock(total)}
        </span>
      </div>
    </div>
  )
}
