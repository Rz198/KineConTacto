import { addDays, calcAge, isoToday, normalizeText } from '@/lib/format'
import { buildRut, normalizeRut } from '@/lib/rut'
import type { Patient, PatientFilters, PatientListResult, PatientSex, PatientStatus } from '@/types/patient'
import { getRecordEdits } from './recordState'
import { assertMockSession } from './session'

const delay = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

interface Seed {
  rutBody: number
  fullName: string
  birthDate: string
  sex: PatientSex
  status: PatientStatus
  diagnosis: string
  /** Días desde hoy (negativo = pasado). */
  lastOffset: number | null
  nextOffset: number | null
}

// Personas y RUT ficticios (el dígito verificador se calcula, pero no corresponden a personas reales).
const seeds: Seed[] = [
  { rutBody: 20456789, fullName: 'Antonia Muñóz', birthDate: '1998-04-12', sex: 'femenino', status: 'activo', diagnosis: 'Síndrome de pinzamiento subacromial', lastOffset: -3, nextOffset: 4 },
  { rutBody: 18234567, fullName: 'Josefina Araya', birthDate: '1996-09-30', sex: 'femenino', status: 'activo', diagnosis: 'Tendinopatía del manguito rotador', lastOffset: -2, nextOffset: 5 },
  { rutBody: 16789012, fullName: 'Diego Fuentes', birthDate: '1990-01-22', sex: 'masculino', status: 'activo', diagnosis: 'Capsulitis adhesiva', lastOffset: -6, nextOffset: 1 },
  { rutBody: 14567890, fullName: 'Carolina Muñoz', birthDate: '1985-06-08', sex: 'femenino', status: 'activo', diagnosis: 'Lesión del manguito rotador (postquirúrgico)', lastOffset: -1, nextOffset: 7 },
  { rutBody: 19876543, fullName: 'Sebastián Pino', birthDate: '1994-11-15', sex: 'masculino', status: 'activo', diagnosis: 'Síndrome de pinzamiento subacromial', lastOffset: -4, nextOffset: 3 },
  { rutBody: 12345678, fullName: 'Francisca Vergara', birthDate: '1979-03-27', sex: 'femenino', status: 'activo', diagnosis: 'Tendinopatía del manguito rotador', lastOffset: -5, nextOffset: 2 },
  { rutBody: 17654321, fullName: 'Matías Cárcamo', birthDate: '1992-08-03', sex: 'masculino', status: 'activo', diagnosis: 'Bursitis subacromial', lastOffset: -7, nextOffset: 6 },
  { rutBody: 21345678, fullName: 'Valentina Sepúlveda', birthDate: '2001-12-19', sex: 'femenino', status: 'activo', diagnosis: 'Inestabilidad glenohumeral', lastOffset: -2, nextOffset: 9 },
  { rutBody: 15432109, fullName: 'Rodrigo Henríquez', birthDate: '1983-02-14', sex: 'masculino', status: 'inactivo', diagnosis: 'Capsulitis adhesiva', lastOffset: -42, nextOffset: null },
  { rutBody: 13210987, fullName: 'Paulina Contreras', birthDate: '1975-10-05', sex: 'femenino', status: 'inactivo', diagnosis: 'Tendinopatía del manguito rotador', lastOffset: -35, nextOffset: null },
  { rutBody: 18901234, fullName: 'Ignacio Lagos', birthDate: '1995-07-21', sex: 'masculino', status: 'inactivo', diagnosis: 'Síndrome de pinzamiento subacromial', lastOffset: -60, nextOffset: null },
  { rutBody: 11234567, fullName: 'Marcela Opazo', birthDate: '1968-05-09', sex: 'femenino', status: 'alta', diagnosis: 'Lesión del manguito rotador (postquirúrgico)', lastOffset: -21, nextOffset: null },
  { rutBody: 16012345, fullName: 'Andrés Tapia', birthDate: '1988-09-17', sex: 'masculino', status: 'alta', diagnosis: 'Bursitis subacromial', lastOffset: -30, nextOffset: null },
  { rutBody: 19234561, fullName: 'Daniela Riquelme', birthDate: '1997-01-03', sex: 'femenino', status: 'alta', diagnosis: 'Capsulitis adhesiva', lastOffset: -14, nextOffset: null },
]

/** Las fechas de cita son relativas a "hoy" para que la demostración siempre se vea vigente. */
export function buildPatients(): Patient[] {
  const today = isoToday()
  return seeds.map((seed, index) => {
    const id = `PAC-${String(index + 1).padStart(3, '0')}`
    return {
      id,
      rut: buildRut(seed.rutBody),
      fullName: seed.fullName,
      age: calcAge(seed.birthDate),
      sex: seed.sex,
      status: seed.status,
      // Si el kinesiólogo corrigió el diagnóstico en la ficha, la lista y el encabezado muestran el nuevo.
      diagnosis: getRecordEdits(id)?.clinical?.diagnosis ?? seed.diagnosis,
      lastAppointment: seed.lastOffset === null ? null : addDays(today, seed.lastOffset),
      nextAppointment: seed.nextOffset === null ? null : addDays(today, seed.nextOffset),
    }
  })
}

/** Diagnóstico con el que parte el paciente (sirve para elegir sus datos de ejemplo aunque se haya editado). */
export function seedDiagnosisOf(patientId: string): string | undefined {
  const index = Number(patientId.replace('PAC-', '')) - 1
  return seeds[index]?.diagnosis
}

function matchesSearch(patient: Patient, search: string): boolean {
  const text = normalizeText(search)
  if (!text) return true
  if (normalizeText(patient.fullName).includes(text)) return true
  // Búsqueda por RUT: solo si el texto trae algún dígito (evita que "ana" coincida con todos).
  if (/\d/.test(search)) return normalizeRut(patient.rut).includes(normalizeRut(search))
  return false
}

function compareDates(a: string | null, b: string | null, direction: 'asc' | 'desc'): number {
  if (a === null && b === null) return 0
  if (a === null) return 1 // sin fecha siempre al final
  if (b === null) return -1
  return direction === 'asc' ? a.localeCompare(b) : b.localeCompare(a)
}

function applyFilters(patients: Patient[], filters: PatientFilters): Patient[] {
  return patients.filter((patient) => {
    if (!matchesSearch(patient, filters.search)) return false
    if (filters.status !== 'todos' && patient.status !== filters.status) return false
    if (filters.sex !== 'todos' && patient.sex !== filters.sex) return false
    if (filters.ageMin !== undefined && patient.age < filters.ageMin) return false
    if (filters.ageMax !== undefined && patient.age > filters.ageMax) return false

    if (filters.dateFrom || filters.dateTo) {
      const date = filters.dateField === 'ultima' ? patient.lastAppointment : patient.nextAppointment
      if (date === null) return false
      if (filters.dateFrom && date < filters.dateFrom) return false
      if (filters.dateTo && date > filters.dateTo) return false
    }
    return true
  })
}

function applySort(patients: Patient[], sort: PatientFilters['sort']): Patient[] {
  const sorted = [...patients]
  sorted.sort((a, b) => {
    switch (sort) {
      case 'nombre-asc':
        return a.fullName.localeCompare(b.fullName, 'es', { sensitivity: 'base' })
      case 'nombre-desc':
        return b.fullName.localeCompare(a.fullName, 'es', { sensitivity: 'base' })
      case 'edad-asc':
        return a.age - b.age
      case 'edad-desc':
        return b.age - a.age
      case 'ultima-desc':
        return compareDates(a.lastAppointment, b.lastAppointment, 'desc')
      case 'proxima-asc':
        return compareDates(a.nextAppointment, b.nextAppointment, 'asc')
    }
  })
  return sorted
}

/** Simula GET /patients con búsqueda, filtros y orden resueltos "en el servidor". */
export async function mockListPatients(filters: PatientFilters): Promise<PatientListResult> {
  await delay(450)
  assertMockSession()
  const all = buildPatients()
  return { items: applySort(applyFilters(all, filters), filters.sort), total: all.length }
}
