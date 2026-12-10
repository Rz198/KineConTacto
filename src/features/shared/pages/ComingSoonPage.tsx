import { Hammer } from 'lucide-react'
import { Badge } from '@/components/ui/Badge'
import { EmptyState } from '@/components/ui/StateViews'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'

interface ComingSoonPageProps {
  title: string
  description?: string
  /** Fase del plan de trabajo en la que se construye esta vista. */
  phase: number
}

/** Marcador de posición para módulos que se construyen en fases posteriores. */
export function ComingSoonPage({ title, description, phase }: ComingSoonPageProps) {
  useDocumentTitle(title)
  return (
    <>
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-bold tracking-tight text-brand-900">{title}</h1>
        <Badge tone="info" icon={Hammer}>
          En construcción · Fase {phase}
        </Badge>
      </div>
      <EmptyState
        title="Esta sección aún no está disponible"
        description={description ?? 'La estructura de navegación y permisos ya está lista; el contenido llega en la fase indicada.'}
      />
    </>
  )
}
