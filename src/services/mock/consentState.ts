import { addDays, isoToday } from '@/lib/format'
import type { PatientConsent } from '@/types/exerciseLibrary'

/**
 * SOLO DATOS SIMULADOS. Consentimiento informado digital de cada paciente (campo `consentimiento_aceptado`).
 * Con la API real lo entrega el servidor junto con la ficha; sin consentimiento no se puede subir material
 * audiovisual asociado a ese paciente.
 */

/** Pacientes simulados que todavía no aceptan el consentimiento (sirven para probar el bloqueo). */
const WITHOUT_CONSENT: ReadonlySet<string> = new Set(['PAC-003', 'PAC-007'])

export function getPatientConsent(patientId: string): PatientConsent {
  if (WITHOUT_CONSENT.has(patientId)) return { accepted: false, acceptedAt: null }
  return { accepted: true, acceptedAt: addDays(isoToday(), -60) }
}
