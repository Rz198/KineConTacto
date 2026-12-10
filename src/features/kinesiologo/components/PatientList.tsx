import { Avatar } from '@/components/ui/Avatar'
import { ButtonLink } from '@/components/ui/ButtonLink'
import { cn } from '@/lib/cn'
import { formatShortDate, relativeDayLabel } from '@/lib/format'
import { paths } from '@/routes/paths'
import { patientSexLabels, type Patient } from '@/types/patient'
import { PatientStatusBadge } from './PatientStatusBadge'

function AppointmentDate({ iso, emptyLabel }: { iso: string | null; emptyLabel: string }) {
  if (iso === null) {
    return (
      <span className="text-ink-soft">
        <span aria-hidden="true">—</span>
        <span className="sr-only">{emptyLabel}</span>
      </span>
    )
  }
  const relative = relativeDayLabel(iso)
  return (
    <span className="text-ink">
      {formatShortDate(iso)}
      {relative && <span className="ml-1.5 text-xs font-semibold text-brand-700">({relative})</span>}
    </span>
  )
}

interface PatientListProps {
  patients: Patient[]
  /** Mientras se actualiza el resultado se atenúa la lista (sin vaciarla). */
  updating?: boolean
}

/** Tabla en pantallas medianas y grandes; tarjetas apiladas en teléfono. */
export function PatientList({ patients, updating = false }: PatientListProps) {
  return (
    <div aria-busy={updating} className={cn('transition-opacity', updating && 'opacity-60')}>
      {/* Escritorio y tablet */}
      <div className="hidden overflow-x-auto rounded-2xl border border-line bg-white md:block">
        <table className="w-full min-w-[960px] border-collapse text-left text-sm">
          <caption className="sr-only">Lista de pacientes</caption>
          <thead className="bg-canvas text-xs font-bold uppercase tracking-wide text-ink-soft">
            <tr>
              <th scope="col" className="px-4 py-3">Paciente</th>
              <th scope="col" className="px-4 py-3">RUT</th>
              <th scope="col" className="px-4 py-3">Edad</th>
              <th scope="col" className="px-4 py-3">Sexo</th>
              <th scope="col" className="px-4 py-3">Estado</th>
              <th scope="col" className="px-4 py-3">Última cita</th>
              <th scope="col" className="px-4 py-3">Próxima cita</th>
              <th scope="col" className="px-4 py-3">
                <span className="sr-only">Acciones</span>
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {patients.map((patient) => (
              <tr key={patient.id} className="hover:bg-canvas/60">
                <th scope="row" className="px-4 py-3 font-normal">
                  <div className="flex items-center gap-3">
                    <Avatar name={patient.fullName} />
                    <div className="min-w-0">
                      <p className="font-bold text-brand-900">{patient.fullName}</p>
                      <p className="truncate text-xs text-ink-soft">{patient.diagnosis}</p>
                    </div>
                  </div>
                </th>
                <td className="whitespace-nowrap px-4 py-3 text-ink">{patient.rut}</td>
                <td className="px-4 py-3 text-ink">{patient.age} años</td>
                <td className="px-4 py-3 text-ink">{patientSexLabels[patient.sex]}</td>
                <td className="px-4 py-3">
                  <PatientStatusBadge status={patient.status} />
                </td>
                <td className="whitespace-nowrap px-4 py-3">
                  <AppointmentDate iso={patient.lastAppointment} emptyLabel="Sin citas previas" />
                </td>
                <td className="whitespace-nowrap px-4 py-3">
                  <AppointmentDate iso={patient.nextAppointment} emptyLabel="Sin cita agendada" />
                </td>
                <td className="whitespace-nowrap px-4 py-3 text-right">
                  <ButtonLink
                    to={paths.kine.ficha(patient.id)}
                    variant="soft"
                    aria-label={`Abrir ficha de ${patient.fullName}`}
                  >
                    Abrir ficha
                  </ButtonLink>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Teléfono */}
      <ul aria-label="Lista de pacientes" className="flex flex-col gap-3 md:hidden">
        {patients.map((patient) => (
          <li key={patient.id} className="rounded-2xl border border-line bg-white p-4">
            <div className="flex items-start gap-3">
              <Avatar name={patient.fullName} />
              <div className="min-w-0 flex-1">
                <p className="font-bold text-brand-900">{patient.fullName}</p>
                <p className="text-xs text-ink-soft">{patient.diagnosis}</p>
              </div>
              <PatientStatusBadge status={patient.status} />
            </div>
            <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
              <div>
                <dt className="text-xs text-ink-soft">RUT</dt>
                <dd className="text-ink">{patient.rut}</dd>
              </div>
              <div>
                <dt className="text-xs text-ink-soft">Edad y sexo</dt>
                <dd className="text-ink">
                  {patient.age} años · {patientSexLabels[patient.sex]}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-ink-soft">Última cita</dt>
                <dd>
                  <AppointmentDate iso={patient.lastAppointment} emptyLabel="Sin citas previas" />
                </dd>
              </div>
              <div>
                <dt className="text-xs text-ink-soft">Próxima cita</dt>
                <dd>
                  <AppointmentDate iso={patient.nextAppointment} emptyLabel="Sin cita agendada" />
                </dd>
              </div>
            </dl>
            <ButtonLink
              to={paths.kine.ficha(patient.id)}
              variant="soft"
              className="mt-4 w-full"
              aria-label={`Abrir ficha de ${patient.fullName}`}
            >
              Abrir ficha
            </ButtonLink>
          </li>
        ))}
      </ul>
    </div>
  )
}
