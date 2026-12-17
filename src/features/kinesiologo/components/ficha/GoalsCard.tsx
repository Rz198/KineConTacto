import { useRef, useState, type FormEvent } from 'react'
import { CircleAlert, Plus, Trash2 } from 'lucide-react'
import { GoalList } from '@/components/clinical/GoalList'
import { Button } from '@/components/ui/Button'
import { Card, SectionHeading } from '@/components/ui/Card'
import { ProgressBar } from '@/components/ui/Progress'
import { SelectField } from '@/components/ui/SelectField'
import { TextField } from '@/components/ui/TextField'
import { addDays, isoToday } from '@/lib/format'
import { countCompleted, normalizeGoal, reconcileGoal, validateGoals } from '@/lib/recordValidation'
import { updateGoalsSection } from '@/services/recordEditService'
import type { PatientRecord } from '@/types/clinical'
import { RECORD_LIMITS, type FieldErrors, type GoalInput } from '@/types/recordEdit'
import { goalStatusLabels, type GoalStatus } from '@/types/treatment'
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

const statusOptions = (Object.keys(goalStatusLabels) as GoalStatus[]).map((value) => ({ value, label: goalStatusLabels[value] }))

interface DraftGoal {
  /** Identificador estable solo para la pantalla (no es el de la base de datos). */
  key: string
  id?: string
  title: string
  dueDate: string
  status: GoalStatus
  progress: number
}

let counter = 0
function newKey(): string {
  counter += 1
  return `goal-draft-${counter}`
}

function toDraft(goals: PatientRecord['goals']): DraftGoal[] {
  return goals.map((goal) => ({ key: newKey(), id: goal.id, title: goal.title, dueDate: goal.dueDate, status: goal.status, progress: goal.progress }))
}

function toInput(goals: DraftGoal[]): GoalInput[] {
  return goals.map(({ id, title, dueDate, status, progress }) => ({ ...(id ? { id } : {}), title, dueDate, status, progress }))
}

function snapshot(goals: GoalInput[]): string {
  return JSON.stringify(goals.map((goal) => ({ ...goal, title: goal.title.trim() })))
}

interface GoalsCardProps {
  record: PatientRecord
  canEdit: boolean
}

/** Objetivos terapéuticos: el kinesiólogo puede agregar, editar y eliminar metas; el contador se recalcula solo. */
export function GoalsCard({ record, canEdit }: GoalsCardProps) {
  const { goals } = record
  const mode = useSectionMode()
  const [draft, setDraft] = useState<DraftGoal[]>(() => toDraft(goals))
  const [errors, setErrors] = useState<FieldErrors>({})
  const formRef = useRef<HTMLFormElement>(null)
  const mutation = useRecordMutation(record.patient.id, updateGoalsSection)
  useFocusFirstError(formRef, errors)

  const dirty = snapshot(toInput(draft)) !== snapshot(toInput(toDraft(goals)))

  function startEdit() {
    setDraft(toDraft(goals))
    setErrors({})
    mutation.reset()
    mode.startEdit()
  }

  function update(key: string, change: (goal: DraftGoal) => DraftGoal, errorKeys: string[] = []) {
    const index = draft.findIndex((goal) => goal.key === key)
    setDraft((current) => current.map((goal) => (goal.key === key ? change(goal) : goal)))
    setErrors((current) => errorKeys.reduce((acc, name) => withoutError(acc, `${name}.${index}`), current))
  }

  function add() {
    if (draft.length >= RECORD_LIMITS.goalsMax) return
    setDraft((current) => [
      ...current,
      { key: newKey(), title: '', dueDate: addDays(isoToday(), 30), status: 'pendiente', progress: 0 },
    ])
    setErrors((current) => withoutError(current, 'goals'))
  }

  function remove(key: string) {
    setDraft((current) => current.filter((goal) => goal.key !== key))
    setErrors({}) // las filas se corren: los errores por posición dejarían de corresponder
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const input = toInput(draft).map((goal) => normalizeGoal(goal))
    const found = validateGoals(input)
    setErrors(found)
    if (Object.keys(found).length > 0) return
    mutation.mutate({ goals: input }, { onSuccess: mode.finish })
  }

  if (!mode.editing) {
    return (
      <GoalList
        goals={goals}
        eyebrow="Objetivos"
        title="Objetivos terapéuticos"
        action={canEdit ? <EditButton onClick={startEdit} label="Editar objetivos terapéuticos" /> : undefined}
        notice={mode.saved ? <SavedNotice /> : undefined}
        footer={<AuditLine stamp={record.audit.objetivos} />}
      />
    )
  }

  const completed = countCompleted(draft)

  return (
    <Card>
      <SectionHeading eyebrow="Objetivos" title="Objetivos terapéuticos" />
      <p className="-mt-3 mb-5 text-sm text-ink-soft" aria-live="polite">
        {completed} de {draft.length} metas cumplidas
      </p>
      <form ref={formRef} noValidate onSubmit={onSubmit} aria-label="Editar objetivos terapéuticos">
        <ValidationSummary errors={errors} />
        <SaveError error={mutation.error} />
        {draft.length === 0 && <p className="mb-4 text-sm text-ink-soft">Aún no hay metas. Agrega la primera.</p>}
        <ul className="flex flex-col gap-4">
          {draft.map((goal, index) => (
            <li key={goal.key} className="rounded-xl border border-line bg-canvas/60 p-4">
              <div className="flex items-start gap-2">
                <TextField
                  className="min-w-0 flex-1"
                  label={`Descripción de la meta ${index + 1}`}
                  value={goal.title}
                  error={errors[`title.${index}`]}
                  onChange={(event) => update(goal.key, (current) => ({ ...current, title: event.target.value }), ['title'])}
                />
                <Button
                  variant="ghost"
                  size="icon"
                  className="mt-7"
                  aria-label={`Eliminar la meta ${index + 1}`}
                  onClick={() => remove(goal.key)}
                >
                  <Trash2 className="size-5" aria-hidden="true" />
                </Button>
              </div>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <TextField
                  label="Fecha meta"
                  type="date"
                  value={goal.dueDate}
                  error={errors[`dueDate.${index}`]}
                  onChange={(event) => update(goal.key, (current) => ({ ...current, dueDate: event.target.value }), ['dueDate'])}
                />
                <SelectField
                  label="Estado"
                  value={goal.status}
                  options={statusOptions}
                  onChange={(event) =>
                    update(goal.key, (current) => reconcileGoal({ ...current, status: event.target.value as GoalStatus }, 'status'), ['status', 'progress'])
                  }
                />
              </div>
              <div className="mt-3">
                <div className="flex items-end gap-3">
                  <div className="min-w-0 flex-1">
                    <label htmlFor={`${goal.key}-range`} className="block text-sm font-semibold text-brand-900">
                      Porcentaje de avance
                    </label>
                    <input
                      id={`${goal.key}-range`}
                      type="range"
                      min={0}
                      max={100}
                      step={5}
                      value={goal.progress}
                      onChange={(event) =>
                        update(goal.key, (current) => reconcileGoal({ ...current, progress: Number(event.target.value) }, 'progress'), ['progress'])
                      }
                      className="mt-1 h-11 w-full cursor-pointer accent-brand-600"
                    />
                  </div>
                  <TextField
                    className="w-24 shrink-0"
                    hideLabel
                    label={`Avance de la meta ${index + 1} en porcentaje`}
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={100}
                    value={goal.progress}
                    error={errors[`progress.${index}`]}
                    onChange={(event) =>
                      update(
                        goal.key,
                        (current) => reconcileGoal({ ...current, progress: event.target.value === '' ? 0 : Number(event.target.value) }, 'progress'),
                        ['progress'],
                      )
                    }
                  />
                </div>
                <ProgressBar label="Avance" value={goal.progress} className="mt-1" />
                {goal.status === 'cumplida' && goal.progress === 100 && (
                  <p className="mt-2 text-xs text-ink-soft">Al llegar al 100 % la meta queda como cumplida.</p>
                )}
              </div>
            </li>
          ))}
        </ul>
        {errors.goals && (
          <p className="mt-3 flex items-start gap-1.5 text-sm font-medium text-danger-700">
            <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            {errors.goals}
          </p>
        )}
        <Button variant="soft" className="mt-4" onClick={add} disabled={draft.length >= RECORD_LIMITS.goalsMax}>
          <Plus className="size-4" aria-hidden="true" />
          Agregar meta
        </Button>
        <SaveBar saving={mutation.isPending} dirty={dirty} onCancel={mode.cancel} />
      </form>
    </Card>
  )
}
