import { CircleCheck, CircleDot, Wrench } from 'lucide-react'
import { Badge, type BadgeTone } from '@/components/ui/Badge'
import { ticketPriorityLabels, ticketStatusLabels, type TicketPriority, type TicketStatus } from '@/types/ticket'

const statusStyle: Record<TicketStatus, { tone: BadgeTone; icon: typeof CircleDot }> = {
  abierto: { tone: 'warning', icon: CircleDot },
  'en-proceso': { tone: 'info', icon: Wrench },
  cerrado: { tone: 'success', icon: CircleCheck },
}

export function TicketStatusBadge({ status }: { status: TicketStatus }) {
  const { tone, icon } = statusStyle[status]
  return (
    <Badge tone={tone} icon={icon}>
      {ticketStatusLabels[status]}
    </Badge>
  )
}

export function TicketPriorityBadge({ priority }: { priority: TicketPriority }) {
  return <Badge tone={priority === 'alta' ? 'danger' : priority === 'media' ? 'warning' : 'neutral'}>Prioridad {ticketPriorityLabels[priority].toLowerCase()}</Badge>
}
