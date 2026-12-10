import { useRef, useState, type KeyboardEvent } from 'react'
import { LoaderCircle, Mic, Send, Square, Trash2 } from 'lucide-react'
import { Alert } from '@/components/ui/Alert'
import { cn } from '@/lib/cn'
import { formatClock } from '@/lib/format'
import { useVoiceRecorder } from '../useVoiceRecorder'
import { AudioPlayer } from './AudioPlayer'

export const MAX_MESSAGE_LENGTH = 2000

interface ComposerProps {
  /** Debe lanzar un error si falla: el texto se conserva para reintentar. */
  onSendText: (text: string) => Promise<unknown>
  onSendAudio: (audio: Blob, durationSeconds: number) => Promise<unknown>
  /** Bloquea el envío (por ejemplo, mientras carga la conversación). */
  disabled?: boolean
}

/**
 * Campo de entrada con dos modos: texto y mensaje de voz.
 * El audio nunca se envía al soltar: se graba, se escucha y recién ahí se confirma el envío.
 */
export function Composer({ onSendText, onSendAudio, disabled = false }: ComposerProps) {
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  const [sendError, setSendError] = useState<string | null>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const voice = useVoiceRecorder()

  async function run(action: () => Promise<unknown>, onDone: () => void) {
    setSending(true)
    setSendError(null)
    try {
      await action()
      onDone()
    } catch (error) {
      setSendError(error instanceof Error ? error.message : 'No pudimos enviar tu mensaje. Inténtalo de nuevo.')
    } finally {
      setSending(false)
    }
  }

  function sendText() {
    const value = text.trim()
    if (!value || sending || disabled) return
    void run(
      () => onSendText(value),
      () => {
        setText('')
        inputRef.current?.focus()
      },
    )
  }

  function sendAudio() {
    const recording = voice.recording
    if (!recording || sending || disabled) return
    void run(
      () => onSendAudio(recording.blob, recording.durationSeconds),
      () => voice.discard(),
    )
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    // Enter envía; Mayús + Enter agrega una línea.
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      sendText()
    }
  }

  const error = sendError ?? voice.error

  return (
    <div className="border-t border-line bg-white p-3">
      {error && (
        <Alert tone="danger" className="mb-3">
          {error}
        </Alert>
      )}

      {voice.state === 'recording' && (
        <div className="flex items-center gap-3" role="group" aria-label="Grabando mensaje de voz">
          <span className="flex items-center gap-2 text-sm font-semibold text-danger-700" role="status">
            <span aria-hidden="true" className="size-2.5 animate-pulse rounded-full bg-danger-700" />
            Grabando… {formatClock(voice.seconds)}
          </span>
          <span className="flex-1" />
          <button
            type="button"
            onClick={voice.discard}
            className="flex h-11 items-center gap-2 rounded-xl px-3 text-sm font-semibold text-ink-soft hover:bg-mint-50"
          >
            <Trash2 className="size-4" aria-hidden="true" />
            Cancelar
          </button>
          <button
            type="button"
            onClick={voice.stop}
            className="flex h-11 items-center gap-2 rounded-xl bg-danger-700 px-4 text-sm font-semibold text-white hover:bg-danger-800"
          >
            <Square className="size-4" aria-hidden="true" />
            Detener
          </button>
        </div>
      )}

      {voice.state === 'preview' && voice.recording && (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center" role="group" aria-label="Vista previa del mensaje de voz">
          <div className="flex-1 rounded-xl bg-mint-50 p-3">
            <AudioPlayer src={voice.recording.url} durationSeconds={voice.recording.durationSeconds} label="Vista previa" />
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={voice.discard}
              disabled={sending}
              className="flex h-11 flex-1 items-center justify-center gap-2 rounded-xl border border-line px-4 text-sm font-semibold text-ink-soft hover:bg-mint-50 disabled:opacity-60 sm:flex-none"
            >
              <Trash2 className="size-4" aria-hidden="true" />
              Cancelar
            </button>
            <button
              type="button"
              onClick={sendAudio}
              disabled={sending || disabled}
              className="flex h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 text-sm font-semibold text-white hover:bg-brand-700 disabled:opacity-60 sm:flex-none"
            >
              {sending ? <LoaderCircle className="size-4 animate-spin" aria-hidden="true" /> : <Send className="size-4" aria-hidden="true" />}
              Enviar audio
            </button>
          </div>
        </div>
      )}

      {voice.state === 'idle' && (
        <div className="flex items-end gap-2">
          <div className="flex-1">
            <label htmlFor="chat-message" className="sr-only">
              Escribe un mensaje
            </label>
            <textarea
              ref={inputRef}
              id="chat-message"
              value={text}
              rows={1}
              maxLength={MAX_MESSAGE_LENGTH}
              placeholder="Escribe un mensaje…"
              enterKeyHint="send"
              disabled={disabled}
              onChange={(event) => setText(event.target.value)}
              onKeyDown={onKeyDown}
              className="max-h-32 min-h-11 w-full resize-none rounded-xl border border-line bg-white px-4 py-2.5 text-base leading-snug text-ink focus-visible:border-brand-600 disabled:bg-canvas"
            />
          </div>
          {text.trim().length === 0 && voice.supported ? (
            <button
              type="button"
              onClick={() => void voice.start()}
              disabled={disabled}
              aria-label="Grabar mensaje de voz"
              className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-mint-50 text-brand-700 hover:bg-mint-100 disabled:opacity-60"
            >
              <Mic className="size-5" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              onClick={sendText}
              disabled={disabled || sending || text.trim().length === 0}
              aria-label="Enviar mensaje"
              className={cn(
                'flex size-11 shrink-0 items-center justify-center rounded-xl bg-brand-600 text-white hover:bg-brand-700',
                'disabled:cursor-not-allowed disabled:opacity-60',
              )}
            >
              {sending ? <LoaderCircle className="size-5 animate-spin" aria-hidden="true" /> : <Send className="size-5" aria-hidden="true" />}
            </button>
          )}
        </div>
      )}
    </div>
  )
}
