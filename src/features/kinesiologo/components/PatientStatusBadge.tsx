import { CircleCheck, CirclePause, ClipboardCheck, type LucideIcon } from 'lucide-react'
import { Badge, type BadgeTone } from '@/components/ui/Badge'
import { patientStatusLabels, type PatientStatus } from '@/types/patient'

const config: Record<PatientStatus, { tone: BadgeTone; icon: LucideIcon }> = {
  activo: { tone: 'success', icon: CircleCheck },
  inactivo: { tone: 'warning', icon: CirclePause },
  alta: { tone: 'info', icon: ClipboardCheck },
}

/** Estado del paciente: texto + ícono + color (el significado nunca depende solo del color). */
export function PatientStatusBadge({ status }: { status: PatientStatus }) {
  const { tone, icon } = config[status]
  return (
    <Badge tone={tone} icon={icon}>
      {patientStatusLabels[status]}
    </Badge>
  )
}
