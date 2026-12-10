import { useState } from 'react'
import { Clock, Play, X } from 'lucide-react'
import { Alert } from '@/components/ui/Alert'
import { Avatar } from '@/components/ui/Avatar'
import { Button } from '@/components/ui/Button'
import { TextArea } from '@/components/ui/TextArea'
import { formatClock, formatTimeAgo } from '@/lib/format'
import { videoAuthorLabels, type NewVideoComment, type VideoComment } from '@/types/video'

const MAX_LENGTH = 500

interface VideoCommentsProps {
  comments: VideoComment[]
  /** Nombre de quien comenta (el profesional con sesión iniciada). */
  authorName: string
  /** Falso mientras el video no se puede reproducir: no hay momento al que apuntar. */
  canTimestamp: boolean
  getCurrentTime: () => number
  onSeek: (seconds: number) => void
  /** Publica el comentario. Debe rechazar la promesa si falla. */
  onSubmit: (input: NewVideoComment) => Promise<void>
}

function TimeButton({ seconds, onSeek }: { seconds: number; onSeek: (seconds: number) => void }) {
  return (
    <button
      type="button"
      onClick={() => onSeek(seconds)}
      aria-label={`Ir al segundo ${formatClock(seconds)} del video`}
      className="inline-flex min-h-8 items-center gap-1 rounded-md bg-mint-50 px-2 text-xs font-bold text-brand-700 hover:bg-mint-100"
    >
      <Play className="size-3" aria-hidden="true" />
      {formatClock(seconds)}
    </button>
  )
}

/** Comentarios del video, con la opción de apuntar a un momento concreto (como en YouTube). */
export function VideoComments({ comments, authorName, canTimestamp, getCurrentTime, onSeek, onSubmit }: VideoCommentsProps) {
  const [text, setText] = useState('')
  const [timestamp, setTimestamp] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [announcement, setAnnouncement] = useState('')

  async function publish() {
    const trimmed = text.trim()
    if (trimmed === '') return
    setBusy(true)
    setError(null)
    try {
      await onSubmit({ text: trimmed, timestampSeconds: timestamp ?? undefined })
      setText('')
      setTimestamp(null)
      setAnnouncement('Comentario publicado.')
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'No pudimos publicar tu comentario. Inténtalo de nuevo.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section aria-labelledby="comments-title" className="mt-6">
      <h2 id="comments-title" className="text-lg font-bold text-brand-900">
        {comments.length === 1 ? '1 comentario' : `${comments.length} comentarios`}
      </h2>

      <form
        className="mt-4 flex gap-3"
        onSubmit={(event) => {
          event.preventDefault()
          void publish()
        }}
      >
        <Avatar name={authorName} />
        <div className="min-w-0 flex-1">
          <TextArea
            label="Escribe un comentario para el paciente"
            hideLabel
            rows={2}
            maxLength={MAX_LENGTH}
            placeholder="Escribe un comentario o una indicación…"
            value={text}
            onChange={(event) => {
              setText(event.target.value)
              setAnnouncement('')
            }}
          />
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {timestamp === null ? (
                <Button
                  variant="ghost"
                  disabled={!canTimestamp || busy}
                  onClick={() => setTimestamp(Math.floor(getCurrentTime()))}
                >
                  <Clock className="size-4" aria-hidden="true" />
                  Añadir el momento actual
                </Button>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-full bg-mint-50 py-1 pl-3 pr-1 text-sm font-semibold text-brand-700">
                  En el segundo {formatClock(timestamp)}
                  <button
                    type="button"
                    onClick={() => setTimestamp(null)}
                    aria-label="Quitar el momento del video"
                    className="flex size-8 items-center justify-center rounded-full hover:bg-mint-100"
                  >
                    <X className="size-4" aria-hidden="true" />
                  </button>
                </span>
              )}
            </div>
            <Button type="submit" loading={busy} disabled={text.trim() === ''}>
              Comentar
            </Button>
          </div>
          {error && (
            <Alert tone="danger" className="mt-3">
              {error}
            </Alert>
          )}
          <p role="status" className="sr-only">
            {announcement}
          </p>
        </div>
      </form>

      {comments.length === 0 ? (
        <p className="mt-6 text-sm text-ink-soft">Aún no hay comentarios en este video.</p>
      ) : (
        <ul className="mt-6 flex flex-col gap-5">
          {comments.map((comment) => (
            <li key={comment.id} className="flex gap-3">
              <Avatar name={comment.authorName} />
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                  <span className="font-bold text-brand-900">{comment.authorName}</span>
                  <span className="rounded-full border border-line px-2 py-0.5 text-xs font-semibold text-ink-soft">
                    {videoAuthorLabels[comment.authorRole]}
                  </span>
                  <span className="text-xs text-ink-soft">{formatTimeAgo(comment.createdAt)}</span>
                </p>
                {comment.timestampSeconds !== undefined && (
                  <div className="mt-1.5">
                    <TimeButton seconds={comment.timestampSeconds} onSeek={onSeek} />
                  </div>
                )}
                <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-ink">{comment.text}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
