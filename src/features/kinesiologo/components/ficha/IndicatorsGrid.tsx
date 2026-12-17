import { Activity, Clock, HeartPulse, Minus, Repeat, Target, TrendingDown, TrendingUp, Video, type LucideIcon } from 'lucide-react'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { MetricCard } from '@/components/ui/MetricCard'
import { ProgressBar } from '@/components/ui/Progress'
import { formatDaysFromToday, formatShortDate } from '@/lib/format'
import { getPainLevel } from '@/lib/pain'
import { planStatusLabels, type PainTrend, type PatientRecord } from '@/types/clinical'
import { patientStatusLabels } from '@/types/patient'
import { RiskCard } from './RiskCard'

const trendConfig: Record<PainTrend, { label: string; icon: LucideIcon; className: string }> = {
  baja: { label: 'Dolor bajando', icon: TrendingDown, className: 'text-leaf-700' },
  estable: { label: 'Dolor estable', icon: Minus, className: 'text-ink-soft' },
  sube: { label: 'Dolor subiendo', icon: TrendingUp, className: 'text-warn-800' },
}

function percent(done: number, total: number): number {
  return total > 0 ? (done / total) * 100 : 0
}

interface IndicatorsGridProps {
  record: PatientRecord
  /** Lleva a la pestaña de videos. */
  onSeeVideos: () => void
}

/** Indicadores clave del paciente: riesgo, estado, adherencia, avance, dolor, inactividad y videos. */
export function IndicatorsGrid({ record, onSeeVideos }: IndicatorsGridProps) {
  const { indicators: ind, patient, plan } = record
  const pain = ind.lastPain ? getPainLevel(ind.lastPain.value) : null
  const trend = ind.painTrend ? trendConfig[ind.painTrend] : null
  const TrendIcon = trend?.icon
  const hasWeeklyGoal = ind.weeklyPrescribed > 0

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <RiskCard risk={ind.risk} className="sm:col-span-2 lg:col-span-3" />

      <MetricCard
        icon={HeartPulse}
        label="Estado terapéutico"
        value={patientStatusLabels[patient.status]}
        caption={plan ? `Plan ${planStatusLabels[plan.status].toLowerCase()} · versión ${plan.version}` : 'Sin plan terapéutico'}
      />

      <MetricCard
        icon={Repeat}
        label="Adherencia semanal"
        value={hasWeeklyGoal ? `${ind.weeklyDone} de ${ind.weeklyPrescribed}` : '—'}
        caption={hasWeeklyGoal ? 'sesiones esta semana' : 'No aplica'}
      >
        {hasWeeklyGoal && (
          <ProgressBar label="Cumplimiento" value={percent(ind.weeklyDone, ind.weeklyPrescribed)} className="mt-1" />
        )}
      </MetricCard>

      <MetricCard
        icon={Target}
        label="Avance del plan"
        value={`${ind.completedSessions} de ${ind.totalSessions}`}
        caption="sesiones completadas"
      >
        <ProgressBar label="Avance" value={percent(ind.completedSessions, ind.totalSessions)} className="mt-1" />
      </MetricCard>

      <MetricCard
        icon={Activity}
        label="Último dolor (EVA)"
        value={
          ind.lastPain ? (
            <>
              {ind.lastPain.value}
              <span className="text-base font-semibold text-ink-soft">/10</span>
            </>
          ) : (
            '—'
          )
        }
        caption={ind.lastPain ? `Registrado: ${formatDaysFromToday(ind.lastPain.date).toLowerCase()}` : 'Sin registros de dolor'}
      >
        <div className="flex flex-wrap items-center gap-2">
          {pain && (
            <Badge tone={pain.tone} icon={pain.icon}>
              {pain.label}
            </Badge>
          )}
          {trend && TrendIcon && (
            <span className={`inline-flex items-center gap-1 text-xs font-semibold ${trend.className}`}>
              <TrendIcon className="size-4" aria-hidden="true" />
              {trend.label}
            </span>
          )}
        </div>
      </MetricCard>

      <MetricCard
        icon={Clock}
        label="Inactividad"
        value={ind.daysInactive === null ? 'Sin registros' : ind.daysInactive === 0 ? 'Hoy' : `${ind.daysInactive} días`}
        caption={ind.lastActivity ? `Última actividad: ${formatShortDate(ind.lastActivity)}` : 'Aún no registra sesiones'}
      >
        {ind.daysInactive !== null && ind.daysInactive > 3 && (
          <div>
            <Badge tone="warning">Supera 3 días sin actividad</Badge>
          </div>
        )}
      </MetricCard>

      <MetricCard icon={Video} label="Videos pendientes" value={ind.pendingVideos} caption="por revisar">
        {ind.pendingVideos > 0 && (
          <div>
            <Button variant="soft" onClick={onSeeVideos}>
              Ver videos
            </Button>
          </div>
        )}
      </MetricCard>
    </div>
  )
}
