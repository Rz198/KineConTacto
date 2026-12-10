import { useCallback, useMemo, useState } from 'react'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import type { AppointmentDateField, PatientFilters, PatientSex, PatientSort, PatientStatus } from '@/types/patient'

/** Valores tal como los escribe la persona (los números llegan como texto). */
export interface FilterDraft {
  search: string
  status: PatientStatus | 'todos'
  sex: PatientSex | 'todos'
  ageMin: string
  ageMax: string
  dateField: AppointmentDateField
  dateFrom: string
  dateTo: string
  sort: PatientSort
}

export interface FilterErrors {
  ageMin?: string
  ageMax?: string
  dateTo?: string
}

export const defaultDraft: FilterDraft = {
  search: '',
  status: 'todos',
  sex: 'todos',
  ageMin: '',
  ageMax: '',
  dateField: 'proxima',
  dateFrom: '',
  dateTo: '',
  sort: 'nombre-asc',
}

const MAX_AGE = 120

function parseAge(text: string): { value?: number; error?: string } {
  const clean = text.trim()
  if (clean === '') return {}
  const value = Number(clean)
  if (!Number.isInteger(value) || value < 0 || value > MAX_AGE) return { error: `Ingresa una edad entre 0 y ${MAX_AGE}.` }
  return { value }
}

function validate(draft: FilterDraft): { errors: FilterErrors; ageMin?: number; ageMax?: number } {
  const errors: FilterErrors = {}
  const min = parseAge(draft.ageMin)
  const max = parseAge(draft.ageMax)
  if (min.error) errors.ageMin = min.error
  if (max.error) errors.ageMax = max.error
  if (min.value !== undefined && max.value !== undefined && min.value > max.value)
    errors.ageMax = 'La edad máxima debe ser mayor o igual a la mínima.'
  if (draft.dateFrom && draft.dateTo && draft.dateFrom > draft.dateTo)
    errors.dateTo = 'La fecha "hasta" debe ser igual o posterior a "desde".'
  return { errors, ageMin: min.value, ageMax: max.value }
}

export interface UsePatientFiltersResult {
  draft: FilterDraft
  setField: <K extends keyof FilterDraft>(key: K, value: FilterDraft[K]) => void
  reset: () => void
  /** Filtros ya validados y con pausa al escribir: es lo que se envía a la consulta. */
  filters: PatientFilters
  errors: FilterErrors
  hasErrors: boolean
  /** Cantidad de filtros avanzados activos (sin contar la búsqueda ni el orden). */
  activeCount: number
  /** Hay algo distinto del estado inicial (búsqueda, filtros u orden). */
  isDirty: boolean
}

export function usePatientFilters(): UsePatientFiltersResult {
  const [draft, setDraft] = useState<FilterDraft>(defaultDraft)

  const setField = useCallback(<K extends keyof FilterDraft>(key: K, value: FilterDraft[K]) => {
    setDraft((current) => ({ ...current, [key]: value }))
  }, [])

  const reset = useCallback(() => setDraft(defaultDraft), [])

  const { errors, ageMin, ageMax } = useMemo(() => validate(draft), [draft])
  const hasErrors = Object.keys(errors).length > 0

  const immediate = useMemo<PatientFilters>(
    () => ({
      search: draft.search.trim(),
      status: draft.status,
      sex: draft.sex,
      ageMin,
      ageMax,
      dateField: draft.dateField,
      dateFrom: draft.dateFrom || undefined,
      dateTo: draft.dateTo || undefined,
      sort: draft.sort,
    }),
    [draft, ageMin, ageMax],
  )

  // Una sola pausa para todo: no se consulta en cada tecla.
  const filters = useDebouncedValue(immediate, 300)

  const activeCount =
    (draft.status !== 'todos' ? 1 : 0) +
    (draft.sex !== 'todos' ? 1 : 0) +
    (draft.ageMin !== '' || draft.ageMax !== '' ? 1 : 0) +
    (draft.dateFrom !== '' || draft.dateTo !== '' ? 1 : 0)

  const isDirty = activeCount > 0 || draft.search !== '' || draft.sort !== defaultDraft.sort

  return { draft, setField, reset, filters, errors, hasErrors, activeCount, isDirty }
}
