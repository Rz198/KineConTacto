import { Link, useParams } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { ComingSoonPage } from '@/features/shared/pages/ComingSoonPage'
import { paths } from '@/routes/paths'

interface FichaSeccionPageProps {
  title: string
  description: string
  phase: number
}

/**
 * Apartado que se abre desde la ficha de un paciente (plan terapéutico; el catálogo de ejercicios irá dentro del plan).
 * Mientras se construye, conserva la ruta, los permisos y el regreso a la ficha.
 */
export function FichaSeccionPage({ title, description, phase }: FichaSeccionPageProps) {
  const { patientId = '' } = useParams()

  return (
    <>
      <Link
        to={paths.kine.ficha(patientId)}
        className="mb-4 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-brand-700 underline-offset-4 hover:underline"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Volver a la ficha del paciente
      </Link>
      <ComingSoonPage title={title} description={description} phase={phase} />
    </>
  )
}
