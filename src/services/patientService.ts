import { env } from '@/lib/env'
import type { PatientRecord } from '@/types/clinical'
import type { PatientFilters, PatientListResult } from '@/types/patient'
import { http } from './http'

function toQueryString(filters: PatientFilters): string {
  const params = new URLSearchParams()
  if (filters.search) params.set('search', filters.search)
  if (filters.status !== 'todos') params.set('status', filters.status)
  if (filters.sex !== 'todos') params.set('sex', filters.sex)
  if (filters.ageMin !== undefined) params.set('age_min', String(filters.ageMin))
  if (filters.ageMax !== undefined) params.set('age_max', String(filters.ageMax))
  if (filters.dateFrom || filters.dateTo) params.set('date_field', filters.dateField)
  if (filters.dateFrom) params.set('date_from', filters.dateFrom)
  if (filters.dateTo) params.set('date_to', filters.dateTo)
  params.set('sort', filters.sort)
  return params.toString()
}

/** Lista de pacientes del kinesiólogo autenticado (el backend solo devuelve los autorizados). */
export async function listPatients(filters: PatientFilters): Promise<PatientListResult> {
  if (env.useMocks) {
    const { mockListPatients } = await import('./mock/patients')
    return mockListPatients(filters)
  }
  return http.get<PatientListResult>(`/patients?${toQueryString(filters)}`)
}

/**
 * Ficha clínica de un paciente. El backend responde 404 tanto si el paciente no existe como si
 * no pertenece al kinesiólogo autenticado (no revela cuál de los dos casos es).
 */
export async function getPatientRecord(id: string): Promise<PatientRecord> {
  if (env.useMocks) {
    const { mockGetPatientRecord } = await import('./mock/patientRecords')
    return mockGetPatientRecord(id)
  }
  return http.get<PatientRecord>(`/patients/${encodeURIComponent(id)}`)
}
