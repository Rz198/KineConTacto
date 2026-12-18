import { MessageCircleQuestion, UserRound } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { formatShortDate } from '@/lib/format'
import type { KinesiologistFeedback } from '@/types/progress'

interface TherapistCardProps {
  therapistName: string
  feedback: KinesiologistFeedback | null
  onConsult: () => void
}

/** Acompañamiento: el paciente ve que su kinesiólogo revisa su avance, aunque aún no haya comentarios. */
export function TherapistCard({ therapistName, feedback, onConsult }: TherapistCardProps) {
  return (
    <Card role="region" aria-labelledby="acompanamiento">
      <h2 id="acompanamiento" className="flex items-center gap-2 text-base font-bold text-brand-900">
        <UserRound className="size-5 text-brand-600" aria-hidden="true" />
        Tu kinesiólogo te acompaña
      </h2>

      <blockquote className="mt-3 rounded-xl bg-mint-50 p-3 text-sm leading-relaxed text-brand-900">
        {feedback ? (
          <>
            {feedback.text}
            <footer className="mt-1.5 text-xs text-ink-soft">
              {feedback.author} · {formatShortDate(feedback.date)}
            </footer>
          </>
        ) : (
          <>Tu kinesiólogo revisa tu progreso para ajustar tu plan cuando haga falta.</>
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
