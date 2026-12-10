import { TriangleAlert } from 'lucide-react'
import { Card, SectionHeading } from '@/components/ui/Card'
import { formatShortDate } from '@/lib/format'
import type { PatientRecord } from '@/types/clinical'
import { Facts } from './Facts'

/** Diagnóstico o motivo de derivación, antecedentes y datos de contacto. */
export function ReferralCard({ record }: { record: PatientRecord }) {
  const { referral, background, contact, patient } = record

  return (
    <Card>
      <SectionHeading eyebrow="Ficha clínica" title="Antecedentes y diagnóstico" />
      <Facts
        items={[
          { label: 'Diagnóstico', value: patient.diagnosis, wide: true },
          { label: 'Motivo de derivación', value: referral.reason, wide: true },
          { label: 'Derivado por', value: referral.referredBy },
          { label: 'Hombro afectado', value: referral.affectedSide === 'derecho' ? 'Derecho' : 'Izquierdo' },
          { label: 'Inicio de los síntomas', value: `Aprox. ${formatShortDate(referral.onsetDate)}` },
          {
            label: 'Antecedentes',
            wide: true,
            value: (
              <ul className="list-disc space-y-1 pl-5">
                {background.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            ),
          },
          { label: 'Correo', value: contact.email },
          { label: 'Teléfono', value: contact.phone },
        ]}
      />
    </Card>
  )
}

/** Precauciones y criterios de suspensión para tener presentes al ajustar el plan. */
export function PrecautionsCard({ precautions }: { precautions: string[] }) {
  return (
    <Card>
      <SectionHeading eyebrow="Seguridad" title="Precauciones y restricciones" />
      <ul className="flex flex-col gap-3">
        {precautions.map((item) => (
          <li key={item} className="flex items-start gap-3 text-sm text-ink">
            <TriangleAlert className="mt-0.5 size-5 shrink-0 text-warn-800" aria-hidden="true" />
            {item}
          </li>
        ))}
      </ul>
    </Card>
  )
}
