import { CircleCheck, Clock, Hourglass, RotateCcw, type LucideIcon } from 'lucide-react'
import { Badge, type BadgeTone } from '@/components/ui/Badge'
import { videoStatusLabels, type VideoStatus } from '@/types/clinical'

const config: Record<VideoStatus, { tone: BadgeTone; icon: LucideIcon }> = {
  procesando: { tone: 'neutral', icon: Hourglass },
  'pendiente-revision': { tone: 'warning', icon: Clock },
  revisado: { tone: 'success', icon: CircleCheck },
  'nueva-grabacion': { tone: 'info', icon: RotateCcw },
}

/** Estado de revisión de un video: ícono + texto + color (nunca solo color). */
export function VideoStatusBadge({ status, className }: { status: VideoStatus; className?: string }) {
  const { tone, icon } = config[status]
  return (
    <Badge tone={tone} icon={icon} className={className}>
      {videoStatusLabels[status]}
    </Badge>
  )
}
