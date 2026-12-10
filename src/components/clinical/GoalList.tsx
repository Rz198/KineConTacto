import { CircleCheck, Clock, Circle, type LucideIcon } from 'lucide-react'
import { Badge, type BadgeTone } from '@/components/ui/Badge'
import { Card, SectionHeading } from '@/components/ui/Card'
import { ProgressBar } from '@/components/ui/Progress'
import { formatShortDate } from '@/lib/format'
import { goalStatusLabels, type GoalStatus, type TreatmentGoal } from '@/types/treatment'

const statusConfig: Record<GoalStatus, { tone: BadgeTone; icon: LucideIcon }> = {
  cumplida: { tone: 'success', icon: CircleCheck },
  'en-curso': { tone: 'info', icon: Clock },
  pendiente: { tone: 'neutral', icon: Circle },
}

interface GoalListProps {
  goals: TreatmentGoal[]
  eyebrow?: string
  title: string
}

/** Metas del plan terapéutico con su avance. */
export function GoalList({ goals, eyebrow, title }: GoalListProps) {
  const completed = goals.filter((goal) => goal.status === 'cumplida').length

  return (
    <Card>
      <SectionHeading eyebrow={eyebrow} title={title} />
      <p className="-mt-3 mb-5 text-sm text-ink-soft">
        {completed} de {goals.length} metas cumplidas
      </p>
      <ul className="flex flex-col gap-5">
        {goals.map((goal) => {
          const { tone, icon } = statusConfig[goal.status]
          return (
            <li key={goal.id}>
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <Badge tone={tone} icon={icon}>
                  {goalStatusLabels[goal.status]}
                </Badge>
                <span className="text-xs text-ink-soft">Meta para el {formatShortDate(goal.dueDate)}</span>
              </div>
              <ProgressBar label={goal.title} value={goal.progress} />
            </li>
          )
        })}
      </ul>
    </Card>
  )
}
