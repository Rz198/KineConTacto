import { CircleCheck, EyeOff, TrendingDown, TriangleAlert, type LucideIcon } from 'lucide-react'
import { Badge, type BadgeTone } from '@/components/ui/Badge'
import { analysisOverallLabels, type AnalysisOverall } from '@/types/vision'

const config: Record<AnalysisOverall, { tone: BadgeTone; icon: LucideIcon }> = {
  adecuada: { tone: 'success', icon: CircleCheck },
  revisar: { tone: 'warning', icon: TriangleAlert },
  insuficiente: { tone: 'warning', icon: TrendingDown },
  'sin-datos': { tone: 'neutral', icon: EyeOff },
}

/** Resultado del análisis automático: ícono + texto + color (nunca solo color). */
export function AnalysisBadge({ overall, className }: { overall: AnalysisOverall; className?: string }) {
  const { tone, icon } = config[overall]
  return (
    <Badge tone={tone} icon={icon} className={className}>
      {analysisOverallLabels[overall]}
    </Badge>
  )
}
