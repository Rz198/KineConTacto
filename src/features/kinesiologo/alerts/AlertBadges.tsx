import { CircleAlert, CircleCheck, CircleDot, CirclePause, Eye, Forward } from 'lucide-react'
import { Badge, type BadgeTone } from '@/components/ui/Badge'
import { alertSeverityLabels, alertStatusLabels, alertTypeLabels, type AlertSeverity } from '@/types/alert'
import type { AlertStatus, AlertType } from '@/types/chat'

const statusTone: Record<AlertStatus, { tone: BadgeTone; icon: typeof CircleDot }> = {
  pending: { tone: 'danger', icon: CircleDot },
  reviewed: { tone: 'info', icon: Eye },
  postponed: { tone: 'warning', icon: CirclePause },
  escalated: { tone: 'warning', icon: Forward },
  resolved: { tone: 'success', icon: CircleCheck },
}

export function AlertStatusBadge({ status }: { status: AlertStatus }) {
  const { tone, icon } = statusTone[status]
  return (
    <Badge tone={tone} icon={icon}>
      {alertStatusLabels[status]}
    </Badge>
  )
}

export function AlertSeverityBadge({ severity }: { severity: AlertSeverity }) {
  return (
    <Badge tone={severity === 'alta' ? 'danger' : severity === 'media' ? 'warning' : 'neutral'} icon={severity === 'alta' ? CircleAlert : undefined}>
      {alertSeverityLabels[severity]}
    </Badge>
  )
}

export function AlertTypeBadge({ type }: { type: AlertType }) {
  return <Badge tone="neutral">{alertTypeLabels[type]}</Badge>
}
