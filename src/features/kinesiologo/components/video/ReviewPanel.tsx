import { useRef, useState } from 'react'
import { CircleCheck, RotateCcw } from 'lucide-react'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { ButtonLink } from '@/components/ui/ButtonLink'
import { Card } from '@/components/ui/Card'
import { Dialog } from '@/components/ui/Dialog'
import { TextArea } from '@/components/ui/TextArea'
import { paths } from '@/routes/paths'
import type { VideoStatus } from '@/types/clinical'
import type { VideoReviewInput, VideoSummary } from '@/types/video'

const MIN_NOTE_LENGTH = 10
const MAX_NOTE_LENGTH = 500

interface ReviewPanelProps {
  status: VideoStatus
  patientName: string
  nextPending: VideoSummary | null
  /** Envía la decisión. Debe rechazar la promesa si falla (el mensaje se muestra al usuario). */
  onReview: (input: VideoReviewInput) => Promise<void>
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'No pudimos guardar la revisión. Inténtalo de nuevo.'
}

/** Decisión del profesional sobre el video: marcarlo como revisado o pedir otra grabación. */
export function ReviewPanel({ status, patientName, nextPending, onReview }: ReviewPanelProps) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [dialogOpen, setDialogOpen] = useState(false)
  const [note, setNote] = useState('')
  const [noteError, setNoteError] = useState<string | undefined>()
  const noteRef = useRef<HTMLTextAreaElement>(null)

  async function submit(input: VideoReviewInput): Promise<boolean> {
    setBusy(true)
    setError(null)
    try {
      await onReview(input)
      return true
    } catch (caught) {
      setError(errorMessage(caught))
      return false
    } finally {
      setBusy(false)
    }
  }

  async function markReviewed() {
    await submit({ decision: 'revisado' })
  }

  async function requestRerecord() {
    const text = note.trim()
    if (text.length < MIN_NOTE_LENGTH) {
      setNoteError(`Explica con al menos ${MIN_NOTE_LENGTH} caracteres qué debe corregir.`)
      noteRef.current?.focus()
      return
    }
    setNoteError(undefined)
    const ok = await submit({ decision: 'nueva-grabacion', comment: text })
    if (ok) {
      setDialogOpen(false)
      setNote('')
    }
  }

  function closeDialog() {
    if (busy) return
    setDialogOpen(false)
    setNoteError(undefined)
  }

  const nextLink = nextPending ? (
    <ButtonLink to={paths.kine.video(nextPending.id)} variant="soft" className="mt-3">
      Revisar el siguiente: {nextPending.exerciseName} · {nextPending.patient.fullName}
    </ButtonLink>
  ) : null

  if (status === 'pendiente-revision') {
    return (
      <Card>
        <h2 className="text-base font-bold text-brand-900">Tu revisión</h2>
        <p className="mt-1 text-sm text-ink-soft">
          Mira la ejecución y define el resultado. {patientName} recibirá tu decisión y tus comentarios.
        </p>
        {error && !dialogOpen && (
          <Alert tone="danger" className="mt-3">
            {error}
          </Alert>
        )}
        <div className="mt-4 flex flex-col gap-3 sm:flex-row">
          <Button onClick={() => void markReviewed()} loading={busy && !dialogOpen} disabled={busy}>
            <CircleCheck className="size-4" aria-hidden="true" />
            Marcar como revisado
          </Button>
          <Button variant="outline" onClick={() => setDialogOpen(true)} disabled={busy}>
            <RotateCcw className="size-4" aria-hidden="true" />
            Pedir nueva grabación
          </Button>
        </div>

        <Dialog
          open={dialogOpen}
          onClose={closeDialog}
          title="Pedir nueva grabación"
          initialFocusRef={noteRef}
          actions={
            <>
              <Button variant="outline" onClick={closeDialog} disabled={busy}>
                Cancelar
              </Button>
              <Button onClick={() => void requestRerecord()} loading={busy}>
                Enviar solicitud
              </Button>
            </>
          }
        >
          <p>{patientName} verá tu mensaje y podrá enviar otro video del ejercicio.</p>
          <TextArea
            ref={noteRef}
            className="mt-4"
            label="¿Qué debe corregir?"
            rows={4}
            maxLength={MAX_NOTE_LENGTH}
            value={note}
            error={noteError}
            hint="Por ejemplo: graba de frente, con el cuerpo completo dentro del encuadre."
            onChange={(event) => {
              setNote(event.target.value)
              if (noteError) setNoteError(undefined)
            }}
          />
          {error && (
            <Alert tone="danger" className="mt-3">
              {error}
            </Alert>
          )}
        </Dialog>
      </Card>
    )
  }

  const message: { tone: 'success' | 'info'; title: string; text: string } | null =
    status === 'revisado'
      ? { tone: 'success', title: 'Video revisado', text: `${patientName} ya recibió tu revisión.` }
      : status === 'nueva-grabacion'
        ? {
            tone: 'info',
            title: 'Nueva grabación solicitada',
            text: `Estamos esperando que ${patientName} envíe otro video de este ejercicio.`,
          }
        : null

  if (!message && !nextLink) return null
  return (
    <div>
      {message && (
        <Alert tone={message.tone} title={message.title}>
          {message.text}
        </Alert>
      )}
      {nextLink}
    </div>
  )
}
