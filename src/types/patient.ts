export type PatientStatus = 'activo' | 'inactivo' | 'alta'
export type PatientSex = 'femenino' | 'masculino'

export const patientStatusLabels: Record<PatientStatus, string> = {
  activo: 'Activo',
  inactivo: 'Inactivo',
  alta: 'Dado de alta',
}

export const patientSexLabels: Record<PatientSex, string> = {
  femenino: 'Femenino',
  masculino: 'Masculino',
}

/** Paciente tal como lo ve el kinesiólogo en su lista. */
export interface Patient {
  id: string
  rut: string
  fullName: string
  age: number
  sex: PatientSex
  status: PatientStatus
  diagnosis: string
  /** Fecha ISO (yyyy-mm-dd) de la última cita realizada. */
  lastAppointment: string | null
  /** Fecha ISO (yyyy-mm-dd) de la próxima cita agendada. */
  nextAppointment: string | null
}

export type PatientSort = 'nombre-asc' | 'nombre-desc' | 'edad-asc' | 'edad-desc' | 'ultima-desc' | 'proxima-asc'

/** Cuál de las dos fechas de cita se usa al filtrar por rango. */
export type AppointmentDateField = 'ultima' | 'proxima'

export interface PatientFilters {
  /** Texto libre: coincide con nombre o RUT. */
  search: string
  status: PatientStatus | 'todos'
  sex: PatientSex | 'todos'
  ageMin?: number
  ageMax?: number
  dateField: AppointmentDateField
  dateFrom?: string
  dateTo?: string
  sort: PatientSort
}

export interface PatientListResult {
  items: Patient[]
  /** Total de pacientes del kinesiólogo, sin aplicar filtros. */
  total: number
}
