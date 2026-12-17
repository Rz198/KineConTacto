import { Link, useParams, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ChartLine, ClipboardList, UserX, Video } from 'lucide-react'
import { ButtonLink } from '@/components/ui/ButtonLink'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/StateViews'
import { Tabs, type TabItem } from '@/components/ui/Tabs'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { useAuthStore } from '@/features/auth/authStore'
import { paths } from '@/routes/paths'
import { ApiError } from '@/services/http'
import { getPatientRecord } from '@/services/patientService'
import type { PatientRecord } from '@/types/clinical'
import { ReferralCard, PrecautionsCard } from '../components/ficha/ClinicalBackground'
import { GoalsCard } from '../components/ficha/GoalsCard'
import { IndicatorsGrid } from '../components/ficha/IndicatorsGrid'
import { PainChart } from '../components/ficha/PainChart'
import { PatientHeader } from '../components/ficha/PatientHeader'
import { PlanCard } from '../components/ficha/PlanCard'
import { SessionHistory } from '../components/ficha/SessionHistory'
import { VideosCard, CommentsCard } from '../components/ficha/VideosAndComments'
import { WeeklyAdherenceCard } from '../components/ficha/WeeklyAdherenceCard'

const TAB_IDS = ['resumen', 'evolucion', 'videos'] as const
type TabId = (typeof TAB_IDS)[number]

function isTabId(value: string | null): value is TabId {
  return TAB_IDS.some((id) => id === value)
}

function FichaSkeleton() {
  return (
    <div role="status" aria-label="Cargando la ficha del paciente" className="flex flex-col gap-5">
      <Skeleton className="h-28" />
      <Skeleton className="h-12" />
      <Skeleton className="h-40" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, index) => (
          <Skeleton key={index} className="h-36" />
        ))}
      </div>
    </div>
  )
}

function Ficha({ record, tab, onTabChange }: { record: PatientRecord; tab: TabId; onTabChange: (tab: TabId) => void }) {
  const pending = record.indicators.pendingVideos
  // Solo el kinesiólogo edita la ficha. El servidor lo vuelve a comprobar: esto solo decide qué botones se muestran.
  const canEdit = useAuthStore((state) => state.user?.role === 'kinesiologo')

  const items: TabItem[] = [
    { id: 'resumen', label: 'Resumen', icon: ClipboardList },
    { id: 'evolucion', label: 'Evolución', icon: ChartLine },
    {
      id: 'videos',
      label: 'Videos y comentarios',
      icon: Video,
      badge:
        pending > 0 ? (
          <span className="rounded-full bg-warn-50 px-2 py-0.5 text-xs font-bold text-warn-800">
            {pending}
            <span className="sr-only"> pendientes de revisión</span>
          </span>
        ) : undefined,
    },
  ]

  return (
    <>
      <PatientHeader patient={record.patient} />

      <div className="mt-6">
        <Tabs
          label="Secciones de la ficha"
          items={items}
          value={tab}
          onChange={(id) => isTabId(id) && onTabChange(id)}
        >
          {tab === 'resumen' && (
            <div className="flex flex-col gap-6">
              <IndicatorsGrid record={record} onSeeVideos={() => onTabChange('videos')} />
              <div className="grid gap-6 lg:grid-cols-2">
                <ReferralCard record={record} canEdit={canEdit} />
                <div className="flex flex-col gap-6">
                  <PlanCard record={record} canEdit={canEdit} />
                  <PrecautionsCard record={record} canEdit={canEdit} />
                </div>
              </div>
              <GoalsCard record={record} canEdit={canEdit} />
            </div>
          )}

          {tab === 'evolucion' && (
            <div className="flex flex-col gap-6">
              <div className="grid gap-6 lg:grid-cols-[3fr_2fr]">
                <PainChart sessions={record.sessions} checkIns={record.painCheckIns} />
                <WeeklyAdherenceCard weeks={record.weeklyAdherence} />
              </div>
              <SessionHistory sessions={record.sessions} checkIns={record.painCheckIns} />
            </div>
          )}

          {tab === 'videos' && (
            <div className="grid gap-6 lg:grid-cols-2">
              <VideosCard videos={record.videos} />
              <CommentsCard comments={record.comments} />
            </div>
          )}
        </Tabs>
      </div>
    </>
  )
}

/** Ficha clínica de un paciente (RF-K03): indicadores, antecedentes, plan, evolución, videos y comentarios. */
export function FichaPacientePage() {
  const { patientId = '' } = useParams()
  const [searchParams, setSearchParams] = useSearchParams()
  const tabParam = searchParams.get('tab')
  const tab: TabId = isTabId(tabParam) ? tabParam : 'resumen'

  const query = useQuery({
    queryKey: ['patient-record', patientId],
    queryFn: () => getPatientRecord(patientId),
    enabled: patientId !== '',
  })

  useDocumentTitle(query.data ? `Ficha de ${query.data.patient.fullName}` : 'Ficha del paciente')

  function changeTab(next: TabId) {
    // La pestaña vive en la dirección (?tab=): se puede volver atrás o compartir el enlace.
    setSearchParams(next === 'resumen' ? {} : { tab: next }, { replace: true })
  }

  const record = query.data

  if (query.isError && !record) {
    const notFound = query.error instanceof ApiError && query.error.status === 404
    if (notFound) {
      return (
        <EmptyState
          icon={UserX}
          title="No encontramos a este paciente"
          description="Puede que el enlace esté incompleto o que el paciente no esté entre tus pacientes."
          action={<ButtonLink to={paths.kine.pacientes}>Volver a pacientes</ButtonLink>}
        />
      )
    }
    return (
      <>
        <Link
          to={paths.kine.pacientes}
          className="mb-4 inline-flex min-h-11 items-center text-sm font-semibold text-brand-700 underline-offset-4 hover:underline"
        >
          Volver a pacientes
        </Link>
        <ErrorState onRetry={() => void query.refetch()} />
      </>
    )
  }

  if (!record) return <FichaSkeleton />

  return <Ficha record={record} tab={tab} onTabChange={changeTab} />
}
