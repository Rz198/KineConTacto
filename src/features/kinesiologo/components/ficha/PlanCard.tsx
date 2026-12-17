import { useRef, useState, type FormEvent } from 'react'
import { Alert } from '@/components/ui/Alert'
import { Badge, type BadgeTone } from '@/components/ui/Badge'
import { Card, SectionHeading } from '@/components/ui/Card'
import { SelectField } from '@/components/ui/SelectField'
import { TextArea } from '@/components/ui/TextArea'
import { TextField } from '@/components/ui/TextField'
import { formatDateTime, formatShortDate } from '@/lib/format'
import { validateTreatment } from '@/lib/recordValidation'
import { updateTreatmentSection } from '@/services/recordEditService'
import { planStatusLabels, type PatientRecord, type PlanStatus } from '@/types/clinical'
import { RECORD_LIMITS, type FieldErrors, type TreatmentSectionInput } from '@/types/recordEdit'
import {
  AuditLine,
  EditButton,
  SaveBar,
  SaveError,
  SavedNotice,
  ValidationSummary,
  useFocusFirstError,
  useSectionMode,
  withoutError,
} from './edit/EditControls'
import { useRecordMutation } from './edit/useRecordMutation'
import { Facts } from './Facts'

const statusTone: Record<PlanStatus, BadgeTone> = {
  activo: 'success',
  pausado: 'warning',
  finalizado: 'info',
}

const statusOptions = (Object.keys(planStatusLabels) as PlanStatus[]).map((value) => ({ value, label: planStatusLabels[value] }))

/** Campos del formulario como texto (así se puede borrar y volver a escribir un número sin saltos). */
interface TreatmentDraft {
  name: string
  status: PlanStatus
  startDate: string
  durationWeeks: string
  frequencyPerWeek: string
  justification: string
}

function toDraft(plan: NonNullable<PatientRecord['plan']>): TreatmentDraft {
  return {
    name: plan.name,
    status: plan.status,
    startDate: plan.startDate,
    durationWeeks: String(plan.durationWeeks),
    frequencyPerWeek: String(plan.frequencyPerWeek),
    justification: '',
  }
}

function toInput(draft: TreatmentDraft): TreatmentSectionInput {
  return {
    ...draft,
    durationWeeks: draft.durationWeeks.trim() === '' ? Number.NaN : Number(draft.durationWeeks),
    frequencyPerWeek: draft.frequencyPerWeek.trim() === '' ? Number.NaN : Number(draft.frequencyPerWeek),
  }
}

/** Versiones anteriores del plan: cada una con quién la reemplazó, cuándo y por qué. */
function VersionHistory({ history }: { history: PatientRecord['planHistory'] }) {
  if (history.length === 0) return null
  return (
    <details className="mt-5 rounded-xl border border-line px-4 text-sm">
      <summary className="flex min-h-11 cursor-pointer items-center font-semibold text-brand-900">
        Versiones anteriores ({history.length})
      </summary>
      <ul className="flex flex-col gap-4 pb-4 pt-1">
        {history.map((entry) => (
          <li key={entry.version}>
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="neutral">Versión {entry.version} · Reemplazada</Badge>
              <span className="font-semibold text-ink">{entry.name}</span>
            </div>
            <p className="mt-1.5 text-ink-soft">
              {formatDateTime(entry.replacedAt)} · {entry.replacedBy}
            </p>
            <p className="mt-1 text-ink">
              <span className="font-semibold">Motivo del cambio:</span> {entry.justification}
            </p>
          </li>
        ))}
      </ul>
    </details>
  )
}

interface PlanCardProps {
  record: PatientRecord
  canEdit: boolean
}

/** Resumen del plan terapéutico vigente (los ejercicios se editan desde el botón "Plan terapéutico"). */
export function PlanCard({ record, canEdit }: PlanCardProps) {
  const { plan } = record
  const mode = useSectionMode()
  const [draft, setDraft] = useState<TreatmentDraft | null>(null)
  const [errors, setErrors] = useState<FieldErrors>({})
  const formRef = useRef<HTMLFormElement>(null)
  const mutation = useRecordMutation(record.patient.id, updateTreatmentSection)
  useFocusFirstError(formRef, errors)

  if (!plan) {
    return (
      <Card>
        <SectionHeading eyebrow="Tratamiento" title="Plan terapéutico" />
        <p className="text-sm text-ink-soft">Este paciente aún no tiene un plan terapéutico.</p>
      </Card>
    )
  }

  const current = toDraft(plan)
  const dirty =
    draft !== null &&
    (draft.name.trim() !== current.name ||
      draft.status !== current.status ||
      draft.startDate !== current.startDate ||
      draft.durationWeeks.trim() !== current.durationWeeks ||
      draft.frequencyPerWeek.trim() !== current.frequencyPerWeek)

  function startEdit() {
    setDraft(toDraft(plan!))
    setErrors({})
    mutation.reset()
    mode.startEdit()
  }

  function change<K extends keyof TreatmentDraft>(key: K, value: TreatmentDraft[K]) {
    setDraft((previous) => (previous ? { ...previous, [key]: value } : previous))
    setErrors((previous) => withoutError(previous, key))
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!draft) return
    const input = toInput(draft)
    const found = validateTreatment(input)
    setErrors(found)
    if (Object.keys(found).length > 0) return
    mutation.mutate(input, { onSuccess: mode.finish })
  }

  if (mode.editing && draft) {
    return (
      <Card>
        <SectionHeading eyebrow="Tratamiento vigente" title={plan.name} />
        <form ref={formRef} noValidate onSubmit={onSubmit} aria-label="Editar tratamiento vigente">
          <ValidationSummary errors={errors} />
          <SaveError error={mutation.error} />
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              className="sm:col-span-2"
              label="Título o fase"
              value={draft.name}
              error={errors.name}
              onChange={(event) => change('name', event.target.value)}
            />
            <SelectField
              label="Estado"
              value={draft.status}
              options={statusOptions}
              onChange={(event) => change('status', event.target.value as PlanStatus)}
            />
            <TextField
              label="Inicio"
              type="date"
              value={draft.startDate}
              error={errors.startDate}
              onChange={(event) => change('startDate', event.target.value)}
            />
            <TextField
              label="Duración (semanas)"
              type="number"
              inputMode="numeric"
              min={RECORD_LIMITS.durationWeeks.min}
              max={RECORD_LIMITS.durationWeeks.max}
              step={1}
              value={draft.durationWeeks}
              error={errors.durationWeeks}
              onChange={(event) => change('durationWeeks', event.target.value)}
            />
            <TextField
              label="Frecuencia (sesiones por semana)"
              type="number"
              inputMode="numeric"
              min={RECORD_LIMITS.frequencyPerWeek.min}
              max={RECORD_LIMITS.frequencyPerWeek.max}
              step={1}
              hint="Ajusta los días por semana de todos los ejercicios del plan."
              value={draft.frequencyPerWeek}
              error={errors.frequencyPerWeek}
              onChange={(event) => change('frequencyPerWeek', event.target.value)}
            />
          </div>

          <div className="mt-5 rounded-xl bg-mint-50 p-4">
            <p className="mb-3 text-xs font-bold uppercase tracking-widest text-leaf-700">Solo lectura</p>
            <Facts
              items={[
                { label: 'Versión', value: `Versión ${plan.version}` },
                { label: 'Ejercicios', value: `${plan.exerciseCount} ejercicios (se editan en "Plan terapéutico")` },
                { label: 'Responsable', value: plan.responsible },
              ]}
            />
          </div>

          <TextArea
            className="mt-5"
            label="Justificación del cambio (obligatoria)"
            hint="Queda en el historial clínico junto con tu nombre y la fecha."
            value={draft.justification}
            error={errors.justification}
            onChange={(event) => change('justification', event.target.value)}
          />
          <Alert tone="info" className="mt-4">
            Al guardar se crea la <strong>versión {plan.version + 1}</strong> del plan y la versión {plan.version} queda
            guardada como reemplazada.
          </Alert>
          <SaveBar saving={mutation.isPending} dirty={dirty} onCancel={mode.cancel} />
        </form>
      </Card>
    )
  }

  return (
    <Card>
      <SectionHeading
        eyebrow="Tratamiento vigente"
        title={plan.name}
        action={canEdit ? <EditButton onClick={startEdit} label="Editar tratamiento vigente" /> : undefined}
      />
      {mode.saved && <SavedNotice>{`Cambios guardados correctamente. El plan pasó a la versión ${plan.version}.`}</SavedNotice>}
      <Facts
        items={[
          { label: 'Estado', value: <Badge tone={statusTone[plan.status]}>{planStatusLabels[plan.status]}</Badge> },
          { label: 'Versión', value: `Versión ${plan.version}` },
          { label: 'Responsable', value: plan.responsible },
          { label: 'Inicio', value: formatShortDate(plan.startDate) },
          { label: 'Duración', value: `${plan.durationWeeks} semanas` },
          { label: 'Frecuencia', value: `${plan.frequencyPerWeek} sesiones por semana` },
          { label: 'Ejercicios', value: `${plan.exerciseCount} ejercicios` },
        ]}
      />
      <AuditLine stamp={record.audit.tratamiento} />
      <VersionHistory history={record.planHistory} />
    </Card>
  )
}
