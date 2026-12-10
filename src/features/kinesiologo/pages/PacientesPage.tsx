import { useState, type ReactNode } from 'react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { SearchX, Users } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/StateViews'
import { useAuthStore } from '@/features/auth/authStore'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { formatLongDate } from '@/lib/format'
import { listPatients } from '@/services/patientService'
import { PatientFiltersPanel } from '../components/PatientFiltersPanel'
import { PatientList } from '../components/PatientList'
import { usePatientFilters } from '../hooks/usePatientFilters'

function ListSkeleton() {
  return (
    <div role="status" aria-label="Cargando pacientes" className="flex flex-col gap-3">
      {Array.from({ length: 5 }, (_, index) => (
        <Skeleton key={index} className="h-[72px]" />
      ))}
    </div>
  )
}

/** Inicio del portal del kinesiólogo: sus pacientes, con búsqueda, filtros y orden. */
export function PacientesPage() {
  useDocumentTitle('Pacientes')
  const user = useAuthStore((state) => state.user)
  const { draft, setField, reset, filters, errors, hasErrors, activeCount, isDirty } = usePatientFilters()
  const [filtersOpen, setFiltersOpen] = useState(false)

  const query = useQuery({
    queryKey: ['patients', filters],
    queryFn: () => listPatients(filters),
    placeholderData: keepPreviousData, // no se vacía la lista al cambiar un filtro
    enabled: !hasErrors, // con filtros inválidos se conserva el último resultado
  })

  const result = query.data
  const isUpdating = query.isFetching && query.isPlaceholderData

  let body: ReactNode
  if (query.isError && !result) {
    body = <ErrorState onRetry={() => void query.refetch()} />
  } else if (!result) {
    body = <ListSkeleton />
  } else if (result.total === 0) {
    body = (
      <EmptyState
        icon={Users}
        title="Aún no tienes pacientes"
        description="Cuando incorpores pacientes a tu práctica aparecerán aquí."
      />
    )
  } else if (result.items.length === 0) {
    body = (
      <EmptyState
        icon={SearchX}
        title="Ningún paciente coincide"
        description="Prueba con otro nombre o RUT, o quita algunos filtros."
        action={
          <Button variant="outline" onClick={reset}>
            Limpiar filtros
          </Button>
        }
      />
    )
  } else {
    body = <PatientList patients={result.items} updating={isUpdating} />
  }

  return (
    <>
      <div className="mb-6">
        <p className="text-sm text-ink-soft">{formatLongDate()}</p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight text-brand-900">Mis pacientes</h1>
        <p className="mt-2 text-sm text-ink-soft">
          {user ? `${user.name}, ` : ''}busca y filtra a las personas que estás acompañando.
        </p>
      </div>

      <PatientFiltersPanel
        draft={draft}
        errors={errors}
        setField={setField}
        onReset={reset}
        activeCount={activeCount}
        isDirty={isDirty}
        open={filtersOpen}
        onToggle={() => setFiltersOpen((value) => !value)}
      />

      <p role="status" className="mb-3 mt-5 min-h-5 text-sm font-medium text-ink-soft">
        {result && result.total > 0 && `Mostrando ${result.items.length} de ${result.total} pacientes`}
        {query.isError && result && ' · No pudimos actualizar la lista. Mostramos el último resultado.'}
      </p>

      {body}
    </>
  )
}
