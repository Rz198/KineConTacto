import { Activity, Bell, Users, Video } from 'lucide-react'
import { Badge } from '@/components/ui/Badge'
import { Card, SectionHeading } from '@/components/ui/Card'
import { useAuthStore } from '@/features/auth/authStore'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { formatLongDate } from '@/lib/format'

const upcoming = [
  { icon: Users, label: 'Pacientes y filtros de seguimiento' },
  { icon: Activity, label: 'Indicadores de adherencia, dolor y riesgo' },
  { icon: Bell, label: 'Alertas de inactividad y dolor elevado' },
  { icon: Video, label: 'Videos pendientes de revisión' },
]

export function ResumenPage() {
  useDocumentTitle('Resumen')
  const user = useAuthStore((state) => state.user)

  return (
    <>
      <div className="mb-8">
        <p className="text-sm text-ink-soft">{formatLongDate()}</p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight text-brand-900">Hola, {user?.name}</h1>
        <p className="mt-2 text-sm text-ink-soft">
          Acceso rápido a tus pacientes, alertas y videos pendientes.
        </p>
      </div>

      <Card>
        <SectionHeading
          eyebrow="Dashboard clínico"
          title="Aquí verás tu práctica de un vistazo"
          action={<Badge tone="info">Fase 3</Badge>}
        />
        <ul className="grid gap-3 sm:grid-cols-2">
          {upcoming.map(({ icon: Icon, label }) => (
            <li key={label} className="flex items-center gap-3 rounded-xl bg-canvas p-4 text-sm font-semibold text-brand-900">
              <Icon className="size-5 text-brand-600" aria-hidden="true" />
              {label}
            </li>
          ))}
        </ul>
      </Card>
    </>
  )
}
