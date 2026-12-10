import { CalendarClock, MessageCircleQuestion, UserRound } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { formatShortDate } from '@/lib/format'
import type { KinesiologistFeedback, NextInPersonSession } from '@/types/progress'

interface TherapistCardProps {
  therapistName: string
  nextSession: NextInPersonSession | null
  feedback: KinesiologistFeedback | null
  onConsult: () => void
}

/** Acompañamiento: el paciente ve que su kinesiólogo revisa su avance, aunque aún no haya comentarios. */
export function TherapistCard({ therapistName, nextSession, feedback, onConsult }: TherapistCardProps) {
  return (
    <Card role="region" aria-labelledby="acompanamiento">
      <h2 id="acompanamiento" className="flex items-center gap-2 text-base font-bold text-brand-900">
        <UserRound className="size-5 text-brand-600" aria-hidden="true" />
        Tu kinesiólogo te acompaña
      </h2>

      {nextSession && (
        <p className="mt-3 flex items-start gap-2 text-sm text-ink">
          <CalendarClock className="mt-0.5 size-4 shrink-0 text-brand-600" aria-hidden="true" />
          <span>
            <strong>Próxima sesión:</strong> Sesión {nextSession.number} · {nextSession.title}
          </span>
        </p>
      )}

      <blockquote className="mt-3 rounded-xl bg-mint-50 p-3 text-sm leading-relaxed text-brand-900">
        {feedback ? (
          <>
            {feedback.text}
            <footer className="mt-1.5 text-xs text-ink-soft">
              {feedback.author} · {formatShortDate(feedback.date)}
            </footer>
          </>
        ) : (
          <>Tu kinesiólogo revisa tu progreso para ajustar tu plan en cada sesión.</>
        )}
      </blockquote>

      <Button variant="outline" className="mt-4 w-full" onClick={onConsult}>
        <MessageCircleQuestion className="size-4" aria-hidden="true" />
        Consultar duda o reportar dolor
      </Button>
      <p className="mt-2 text-xs text-ink-soft">Con {therapistName}. No es para urgencias.</p>
    </Card>
  )
}
