import { useId } from 'react'
import { ChevronDown, Search, SlidersHorizontal, X } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { SelectField, type SelectOption } from '@/components/ui/SelectField'
import { TextField } from '@/components/ui/TextField'
import { cn } from '@/lib/cn'
import type { AppointmentDateField, PatientSex, PatientSort, PatientStatus } from '@/types/patient'
import type { FilterDraft, FilterErrors } from '../hooks/usePatientFilters'

const statusOptions: SelectOption[] = [
  { value: 'todos', label: 'Todos los estados' },
  { value: 'activo', label: 'Activo' },
  { value: 'inactivo', label: 'Inactivo' },
  { value: 'alta', label: 'Dado de alta' },
]

const sexOptions: SelectOption[] = [
  { value: 'todos', label: 'Todos' },
  { value: 'femenino', label: 'Femenino' },
  { value: 'masculino', label: 'Masculino' },
]

const dateFieldOptions: SelectOption[] = [
  { value: 'proxima', label: 'Próxima cita' },
  { value: 'ultima', label: 'Última cita' },
]

const sortOptions: SelectOption[] = [
  { value: 'nombre-asc', label: 'Nombre (A–Z)' },
  { value: 'nombre-desc', label: 'Nombre (Z–A)' },
  { value: 'edad-asc', label: 'Edad (menor a mayor)' },
  { value: 'edad-desc', label: 'Edad (mayor a menor)' },
  { value: 'ultima-desc', label: 'Última cita (más reciente)' },
  { value: 'proxima-asc', label: 'Próxima cita (más cercana)' },
]

interface PatientFiltersPanelProps {
  draft: FilterDraft
  errors: FilterErrors
  setField: <K extends keyof FilterDraft>(key: K, value: FilterDraft[K]) => void
  onReset: () => void
  activeCount: number
  isDirty: boolean
  /** Los filtros se muestran u ocultan con el botón "Filtros". */
  open: boolean
  onToggle: () => void
}

export function PatientFiltersPanel({
  draft,
  errors,
  setField,
  onReset,
  activeCount,
  isDirty,
  open,
  onToggle,
}: PatientFiltersPanelProps) {
  const advancedId = useId()

  return (
    <section aria-label="Búsqueda y filtros de pacientes" className="rounded-2xl border border-line bg-white p-4 sm:p-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end">
        <TextField
          className="min-w-0 flex-1"
          label="Buscar por nombre o RUT"
          type="text"
          name="q"
          autoComplete="off"
          enterKeyHint="search"
          maxLength={80}
          placeholder="Ej.: Josefina o 18.234.567-8"
          value={draft.search}
          onChange={(e) => setField('search', e.target.value)}
          endAdornment={
            draft.search ? (
              <button
                type="button"
                onClick={() => setField('search', '')}
                aria-label="Borrar búsqueda"
                className="flex size-10 items-center justify-center rounded-lg text-ink-soft hover:bg-mint-50"
              >
                <X className="size-5" aria-hidden="true" />
              </button>
            ) : (
              <span className="flex size-10 items-center justify-center text-ink-soft" aria-hidden="true">
                <Search className="size-5" />
              </span>
            )
          }
        />
        <SelectField
          className="sm:w-60"
          label="Ordenar por"
          value={draft.sort}
          onChange={(e) => setField('sort', e.target.value as PatientSort)}
          options={sortOptions}
        />
        <Button
          variant="outline"
          size="lg"
          aria-expanded={open}
          aria-controls={advancedId}
          onClick={onToggle}
        >
          <SlidersHorizontal className="size-4" aria-hidden="true" />
          Filtros{activeCount > 0 ? ` (${activeCount})` : ''}
          <ChevronDown className={cn('size-4 transition-transform', open && 'rotate-180')} aria-hidden="true" />
        </Button>
      </div>

      <div
        id={advancedId}
        className={cn('mt-4 gap-4 border-t border-line pt-4 sm:grid-cols-2 lg:grid-cols-4', open ? 'grid' : 'hidden')}
      >
        <SelectField
          label="Estado del paciente"
          value={draft.status}
          onChange={(e) => setField('status', e.target.value as PatientStatus | 'todos')}
          options={statusOptions}
        />
        <SelectField
          label="Sexo"
          value={draft.sex}
          onChange={(e) => setField('sex', e.target.value as PatientSex | 'todos')}
          options={sexOptions}
        />
        <TextField
          label="Edad mínima"
          type="number"
          inputMode="numeric"
          name="age-min"
          min={0}
          max={120}
          value={draft.ageMin}
          onChange={(e) => setField('ageMin', e.target.value)}
          error={errors.ageMin}
        />
        <TextField
          label="Edad máxima"
          type="number"
          inputMode="numeric"
          name="age-max"
          min={0}
          max={120}
          value={draft.ageMax}
          onChange={(e) => setField('ageMax', e.target.value)}
          error={errors.ageMax}
        />
        <SelectField
          label="Filtrar por fecha de"
          value={draft.dateField}
          onChange={(e) => setField('dateField', e.target.value as AppointmentDateField)}
          options={dateFieldOptions}
        />
        <TextField
          label="Desde"
          type="date"
          name="date-from"
          value={draft.dateFrom}
          onChange={(e) => setField('dateFrom', e.target.value)}
        />
        <TextField
          label="Hasta"
          type="date"
          name="date-to"
          value={draft.dateTo}
          onChange={(e) => setField('dateTo', e.target.value)}
          error={errors.dateTo}
        />
        <div className="flex items-end">
          <Button variant="ghost" size="lg" className="w-full" onClick={onReset} disabled={!isDirty}>
            <X className="size-4" aria-hidden="true" />
            Limpiar filtros
          </Button>
        </div>
      </div>
    </section>
  )
}
