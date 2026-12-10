import { Badge, type BadgeTone } from '@/components/ui/Badge'
import { Card, SectionHeading } from '@/components/ui/Card'
import { formatShortDate } from '@/lib/format'
import { planStatusLabels, type PlanStatus, type PlanSummary } from '@/types/clinical'
import { Facts } from './Facts'

const statusTone: Record<PlanStatus, BadgeTone> = {
  activo: 'success',
  pausado: 'warning',
  finalizado: 'info',
}

/** Resumen del plan terapéutico vigente (el editor se abre desde el botón "Plan terapéutico"). */
export function PlanCard({ plan }: { plan: PlanSummary | null }) {
  if (!plan) {
    return (
      <Card>
        <SectionHeading eyebrow="Tratamiento" title="Plan terapéutico" />
        <p className="text-sm text-ink-soft">Este paciente aún no tiene un plan terapéutico.</p>
      </Card>
    )
  }

  return (
    <Card>
      <SectionHeading eyebrow="Tratamiento vigente" title={plan.name} />
      <Facts
        items={[
          { label: 'Estado', value: <Badge tone={statusTone[plan.status]}>{planStatusLabels[plan.status]}</Badge> },
          { label: 'Versión', value: `Versión ${plan.version}` },
          { label: 'Responsable', value: plan.responsible },
          { label: 'Inicio', value: formatShortDate(plan.startDate) },
          { label: 'Duración', value: `${plan.durationWeeks} semanas` },
          { label: 'Frecuencia', value: `${plan.frequencyPerWeek} sesiones por semana` },
          { label: 'Ejercicios', value: `${plan.exerciseCount} ejercicios` },
        ]}
      />
    </Card>
  )
}
