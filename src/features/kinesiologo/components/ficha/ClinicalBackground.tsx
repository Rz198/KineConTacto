import { useRef, useState, type FormEvent } from 'react'
import { TriangleAlert } from 'lucide-react'
import { Card, SectionHeading } from '@/components/ui/Card'
import { SelectField } from '@/components/ui/SelectField'
import { TextArea } from '@/components/ui/TextArea'
import { TextField } from '@/components/ui/TextField'
import { formatShortDate } from '@/lib/format'
import { cleanList, validateClinical, validatePrecautions } from '@/lib/recordValidation'
import { updateClinicalSection, updatePrecautionsSection } from '@/services/recordEditService'
import { affectedSideLabels, type AffectedSide, type PatientRecord } from '@/types/clinical'
import { RECORD_LIMITS, type ClinicalSectionInput, type FieldErrors } from '@/types/recordEdit'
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
import { ListEditor, draftTexts, toDraftItems, type DraftItem } from './edit/ListEditor'
import { useRecordMutation } from './edit/useRecordMutation'
import { Facts } from './Facts'

interface EditableCardProps {
  record: PatientRecord
  /** Solo el kinesiólogo puede editar; con `false` la card es de solo lectura. */
  canEdit: boolean
}

const sideOptions = (Object.keys(affectedSideLabels) as AffectedSide[]).map((value) => ({ value, label: affectedSideLabels[value] }))

// ── Ficha clínica: antecedentes y diagnóstico ──────────────────────────────────

interface ClinicalDraft {
  diagnosis: string
  reason: string
  referredBy: string
  affectedSide: AffectedSide
  onsetDate: string
  background: DraftItem[]
  email: string
  phone: string
}

function toClinicalDraft(record: PatientRecord): ClinicalDraft {
  return {
    diagnosis: record.patient.diagnosis,
    reason: record.referral.reason,
    referredBy: record.referral.referredBy,
    affectedSide: record.referral.affectedSide,
    onsetDate: record.referral.onsetDate,
    background: toDraftItems(record.background),
    email: record.contact.email,
    phone: record.contact.phone,
  }
}

function toClinicalInput(draft: ClinicalDraft): ClinicalSectionInput {
  return { ...draft, background: draftTexts(draft.background) }
}

/** Lo que cambiaría al guardar (ignora espacios sobrantes y filas vacías), para saber si hay algo que guardar. */
function clinicalSnapshot(input: ClinicalSectionInput): string {
  return JSON.stringify({
    ...input,
    diagnosis: input.diagnosis.trim(),
    reason: input.reason.trim(),
    referredBy: input.referredBy.trim(),
    email: input.email.trim().toLowerCase(),
    phone: input.phone.trim(),
    background: cleanList(input.background),
  })
}

/** Diagnóstico o motivo de derivación, antecedentes y datos de contacto. */
export function ReferralCard({ record, canEdit }: EditableCardProps) {
  const { referral, background, contact, patient } = record
  const mode = useSectionMode()
  const [draft, setDraft] = useState<ClinicalDraft>(() => toClinicalDraft(record))
  const [errors, setErrors] = useState<FieldErrors>({})
  const formRef = useRef<HTMLFormElement>(null)
  const mutation = useRecordMutation(patient.id, updateClinicalSection)
  useFocusFirstError(formRef, errors)

  const dirty = clinicalSnapshot(toClinicalInput(draft)) !== clinicalSnapshot(toClinicalInput(toClinicalDraft(record)))

  function startEdit() {
    setDraft(toClinicalDraft(record))
    setErrors({})
    mutation.reset()
    mode.startEdit()
  }

  function change<K extends keyof ClinicalDraft>(key: K, value: ClinicalDraft[K]) {
    setDraft((current) => ({ ...current, [key]: value }))
    setErrors((current) => withoutError(current, key))
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const input = toClinicalInput(draft)
    const found = validateClinical(input)
    setErrors(found)
    if (Object.keys(found).length > 0) return
    mutation.mutate(input, { onSuccess: mode.finish })
  }

  if (mode.editing) {
    return (
      <Card>
        <SectionHeading eyebrow="Ficha clínica" title="Antecedentes y diagnóstico" />
        <form ref={formRef} noValidate onSubmit={onSubmit} aria-label="Editar ficha clínica">
          <ValidationSummary errors={errors} />
          <SaveError error={mutation.error} />
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              className="sm:col-span-2"
              label="Diagnóstico"
              value={draft.diagnosis}
              error={errors.diagnosis}
              onChange={(event) => change('diagnosis', event.target.value)}
            />
            <TextArea
              className="sm:col-span-2"
              label="Motivo de derivación"
              value={draft.reason}
              error={errors.reason}
              onChange={(event) => change('reason', event.target.value)}
            />
            <TextField
              label="Derivado por"
              value={draft.referredBy}
              error={errors.referredBy}
              onChange={(event) => change('referredBy', event.target.value)}
            />
            <SelectField
              label="Hombro afectado"
              value={draft.affectedSide}
              options={sideOptions}
              onChange={(event) => change('affectedSide', event.target.value as AffectedSide)}
            />
            <TextField
              label="Inicio de los síntomas"
              type="date"
              hint="Fecha aproximada."
              value={draft.onsetDate}
              error={errors.onsetDate}
              onChange={(event) => change('onsetDate', event.target.value)}
            />
            <ListEditor
              className="sm:col-span-2"
              legend="Antecedentes"
              itemLabel="Antecedente"
              addLabel="Agregar antecedente"
              emptyText="Sin antecedentes registrados."
              placeholder="Ej.: Sedentarismo prolongado"
              items={draft.background}
              errors={errors}
              errorKey="background"
              max={RECORD_LIMITS.backgroundMax}
              onChange={(items) => {
                setDraft((current) => ({ ...current, background: items }))
                setErrors((current) => Object.fromEntries(Object.entries(current).filter(([key]) => !key.startsWith('background'))))
              }}
            />
            <TextField
              label="Correo"
              type="email"
              autoComplete="off"
              value={draft.email}
              error={errors.email}
              onChange={(event) => change('email', event.target.value)}
            />
            <TextField
              label="Teléfono"
              type="tel"
              autoComplete="off"
              placeholder="+56 9 5550 1444"
              value={draft.phone}
              error={errors.phone}
              onChange={(event) => change('phone', event.target.value)}
            />
          </div>
          <SaveBar saving={mutation.isPending} dirty={dirty} onCancel={mode.cancel} />
        </form>
      </Card>
    )
  }

  return (
    <Card>
      <SectionHeading
        eyebrow="Ficha clínica"
        title="Antecedentes y diagnóstico"
        action={canEdit ? <EditButton onClick={startEdit} label="Editar ficha clínica" /> : undefined}
      />
      {mode.saved && <SavedNotice />}
      <Facts
        items={[
          { label: 'Diagnóstico', value: patient.diagnosis, wide: true },
          { label: 'Motivo de derivación', value: referral.reason, wide: true },
          { label: 'Derivado por', value: referral.referredBy },
          { label: 'Hombro afectado', value: affectedSideLabels[referral.affectedSide] },
          { label: 'Inicio de los síntomas', value: `Aprox. ${formatShortDate(referral.onsetDate)}` },
          {
            label: 'Antecedentes',
            wide: true,
            value:
              background.length === 0 ? (
                <span className="text-ink-soft">Sin antecedentes registrados.</span>
              ) : (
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
      <AuditLine stamp={record.audit.clinica} />
    </Card>
  )
}

// ── Seguridad: precauciones y restricciones ────────────────────────────────────

const warningIcon = <TriangleAlert className="size-5 text-warn-800" aria-hidden="true" />

/** Precauciones y criterios de suspensión para tener presentes al ajustar el plan. */
export function PrecautionsCard({ record, canEdit }: EditableCardProps) {
  const { precautions } = record
  const mode = useSectionMode()
  const [items, setItems] = useState<DraftItem[]>(() => toDraftItems(precautions))
  const [errors, setErrors] = useState<FieldErrors>({})
  const formRef = useRef<HTMLFormElement>(null)
  const mutation = useRecordMutation(record.patient.id, updatePrecautionsSection)
  useFocusFirstError(formRef, errors)

  const dirty = JSON.stringify(cleanList(draftTexts(items))) !== JSON.stringify(precautions)

  function startEdit() {
    setItems(toDraftItems(precautions))
    setErrors({})
    mutation.reset()
    mode.startEdit()
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const found = validatePrecautions(draftTexts(items))
    setErrors(found)
    if (Object.keys(found).length > 0) return
    mutation.mutate({ precautions: draftTexts(items) }, { onSuccess: mode.finish })
  }

  if (mode.editing) {
    return (
      <Card>
        <SectionHeading eyebrow="Seguridad" title="Precauciones y restricciones" />
        <form ref={formRef} noValidate onSubmit={onSubmit} aria-label="Editar precauciones y restricciones">
          <ValidationSummary errors={errors} />
          <SaveError error={mutation.error} />
          <ListEditor
            legend="Precauciones y criterios de suspensión"
            itemLabel="Precaución"
            addLabel="Agregar precaución"
            emptyText="Sin precauciones registradas."
            placeholder="Ej.: Suspender el ejercicio si el dolor supera 6/10"
            items={items}
            errors={errors}
            errorKey="precautions"
            max={RECORD_LIMITS.precautionsMax}
            leadingIcon={warningIcon}
            onChange={(next) => {
              setItems(next)
              setErrors({})
            }}
          />
          <SaveBar saving={mutation.isPending} dirty={dirty} onCancel={mode.cancel} />
        </form>
      </Card>
    )
  }

  return (
    <Card>
      <SectionHeading
        eyebrow="Seguridad"
        title="Precauciones y restricciones"
        action={canEdit ? <EditButton onClick={startEdit} label="Editar precauciones y restricciones" /> : undefined}
      />
      {mode.saved && <SavedNotice />}
      {precautions.length === 0 ? (
        <p className="text-sm text-ink-soft">Sin precauciones registradas.</p>
      ) : (
        <ul className="flex flex-col gap-3">
          {precautions.map((item) => (
            <li key={item} className="flex items-start gap-3 text-sm text-ink">
              <TriangleAlert className="mt-0.5 size-5 shrink-0 text-warn-800" aria-hidden="true" />
              {item}
            </li>
          ))}
        </ul>
      )}
      <AuditLine stamp={record.audit.seguridad} />
    </Card>
  )
}
