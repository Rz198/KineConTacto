import { CircleAlert, CircleCheck, TriangleAlert, type LucideIcon } from 'lucide-react'
import { Badge, type BadgeTone } from '@/components/ui/Badge'
import { Card, SectionHeading } from '@/components/ui/Card'
import { riskLabels, type RiskAssessment, type RiskLevel } from '@/types/clinical'

const config: Record<RiskLevel, { tone: BadgeTone; icon: LucideIcon }> = {
  bajo: { tone: 'success', icon: CircleCheck },
  medio: { tone: 'warning', icon: TriangleAlert },
  alto: { tone: 'danger', icon: CircleAlert },
}

/** Nivel de riesgo con ícono y texto (no depende solo del color). */
export function RiskBadge({ level }: { level: RiskLevel }) {
  const { tone, icon } = config[level]
  return (
    <Badge tone={tone} icon={icon}>
      {riskLabels[level]}
    </Badge>
  )
}

interface RiskCardProps {
  /** null cuando no aplica (paciente dado de alta). */
  risk: RiskAssessment | null
  className?: string
}

/** Riesgo de abandono y los factores que lo originan. */
export function RiskCard({ risk, className }: RiskCardProps) {
  return (
    <Card className={className}>
      <SectionHeading
        eyebrow="Seguimiento"
        title="Riesgo de abandono"
        action={risk ? <RiskBadge level={risk.level} /> : undefined}
      />
      {risk === null && <p className="text-sm text-ink-soft">No aplica: el paciente está dado de alta.</p>}
      {risk !== null && risk.factors.length === 0 && (
        <p className="text-sm text-ink-soft">No se detectan factores de riesgo con los registros actuales.</p>
      )}
      {risk !== null && risk.factors.length > 0 && (
        <>
          <p className="text-sm text-ink-soft">Factores que originan este nivel:</p>
          <ul className="mt-3 flex flex-col gap-2">
            {risk.factors.map((factor) => (
              <li key={factor} className="flex items-start gap-2.5 text-sm text-ink">
                <span aria-hidden="true" className="mt-2 size-1.5 shrink-0 rounded-full bg-ink-soft" />
                {factor}
              </li>
            ))}
          </ul>
        </>
      )}
    </Card>
  )
}
