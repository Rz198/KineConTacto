import { Link } from 'react-router-dom'
import { ArrowLeft, ClipboardList } from 'lucide-react'
import { Avatar } from '@/components/ui/Avatar'
import { ButtonLink } from '@/components/ui/ButtonLink'
import { paths } from '@/routes/paths'
import { patientSexLabels, type Patient } from '@/types/patient'
import { PatientStatusBadge } from '../PatientStatusBadge'

/** Encabezado de la ficha: identidad del paciente y acceso a su plan terapéutico (el catálogo se abre desde el plan). */
export function PatientHeader({ patient }: { patient: Patient }) {
  return (
    <header>
      <Link
        to={paths.kine.pacientes}
        className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-brand-700 underline-offset-4 hover:underline"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Volver a pacientes
      </Link>

      <div className="mt-2 flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex items-center gap-4">
          <Avatar name={patient.fullName} size="lg" />
          <div className="min-w-0">
            <h1 className="text-2xl font-bold tracking-tight text-brand-900 sm:text-3xl">{patient.fullName}</h1>
            <p className="mt-1 text-sm text-ink-soft">
              {patient.rut} · {patient.age} años · {patientSexLabels[patient.sex]}
            </p>
            <p className="mt-0.5 text-sm font-medium text-ink">{patient.diagnosis}</p>
          </div>
        </div>

        <ButtonLink to={paths.kine.fichaPlan(patient.id)} className="self-start">
          <ClipboardList className="size-4" aria-hidden="true" />
          Plan terapéutico
        </ButtonLink>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <PatientStatusBadge status={patient.status} />
      </div>
    </header>
  )
}
