import { useEffect, useId, useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { CircleCheck, ShieldAlert } from 'lucide-react'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Dialog } from '@/components/ui/Dialog'
import { SelectField } from '@/components/ui/SelectField'
import { TextArea } from '@/components/ui/TextArea'
import { TextField } from '@/components/ui/TextField'
import { cn } from '@/lib/cn'
import { getFirstName } from '@/lib/format'
import { ApiError } from '@/services/http'
import { uploadExercise } from '@/services/exerciseLibraryService'
import {
  EXERCISE_REGIONS,
  UPLOAD_LIMITS,
  UPLOAD_WARNING,
  type ExerciseApproval,
  type ExerciseVisibility,
  type OwnExercise,
  type PatientConsent,
} from '@/types/exerciseLibrary'
import {
  EMPTY_UPLOAD,
  formatFileSize,
  uploadToInput,
  validateUpload,
  validateVideoFile,
  type UploadDraft,
  type UploadErrors,
} from './uploadForm'

interface UploadExerciseDialogProps {
  open: boolean
  onClose: () => void
  patientId: string
  patientName: string
  consent: PatientConsent
  /** Se llama con el ejercicio ya guardado. */
  onUploaded: (exercise: OwnExercise) => void
}

const optionBase =
  'flex min-h-14 cursor-pointer items-start gap-3 rounded-xl border bg-white p-3 text-left transition-colors peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand-600'

/** Formulario "Subir nuevo ejercicio" desde un video (el ejercicio no tendrá análisis automático). */
export function UploadExerciseDialog({ open, onClose, patientId, patientName, consent, onUploaded }: UploadExerciseDialogProps) {
  const queryClient = useQueryClient()
  const formId = useId()
  const formRef = useRef<HTMLFormElement>(null)
  const firstFieldRef = useRef<HTMLInputElement>(null)
  const [draft, setDraft] = useState<UploadDraft>(EMPTY_UPLOAD)
  const [errors, setErrors] = useState<UploadErrors>({})

  // Cada vez que se abre, parte vacío (el video elegido antes no debe quedar guardado en el formulario).
  useEffect(() => {
    if (open) {
      setDraft(EMPTY_UPLOAD)
      setErrors({})
      mutation.reset()
    }
    // Solo al abrir o cerrar.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const mutation = useMutation({
    mutationFn: uploadExercise,
    onSuccess: (exercise) => {
      void queryClient.invalidateQueries({ queryKey: ['own-exercises'] })
      void queryClient.invalidateQueries({ queryKey: ['exercise-catalog'] })
      onUploaded(exercise)
    },
  })

  const first = getFirstName(patientName)
  const privateBlocked = !consent.accepted

  function change<K extends keyof UploadDraft>(key: K, value: UploadDraft[K]) {
    setDraft((current) => ({ ...current, [key]: value }))
    setErrors((current) => (current[key] ? { ...current, [key]: undefined } : current))
    mutation.reset()
  }

  function chooseVisibility(visibility: ExerciseVisibility) {
    setDraft((current) => ({ ...current, visibility }))
    setErrors((current) => ({ ...current, visibility: undefined, rightsConfirmed: undefined }))
    mutation.reset()
  }

  function onFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0] ?? null
    setDraft((current) => ({ ...current, file }))
    setErrors((current) => ({ ...current, file: file ? (validateVideoFile(file) ?? undefined) : undefined }))
    mutation.reset()
  }

  function onRights(checked: boolean) {
    // "Mi biblioteca" solo está disponible con la confirmación de autoría o autorización.
    setDraft((current) => ({
      ...current,
      rightsConfirmed: checked,
      visibility: !checked && current.visibility === 'biblioteca' ? null : current.visibility,
    }))
    setErrors((current) => ({ ...current, rightsConfirmed: undefined }))
  }

  function submit(status: ExerciseApproval) {
    const found = validateUpload(draft, consent)
    if (found) {
      setErrors(found)
      requestAnimationFrame(() => formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus())
      return
    }
    const input = uploadToInput(draft, patientId, status)
    if (input) mutation.mutate(input)
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    submit('borrador')
  }

  const serverError = mutation.error instanceof ApiError ? mutation.error.message : mutation.isError ? 'No pudimos subir el ejercicio. Inténtalo de nuevo.' : null
  const pending = mutation.isPending
  const fileErrorId = `${formId}-file-error`

  return (
    <Dialog
      open={open}
      onClose={pending ? () => undefined : onClose}
      title="Subir nuevo ejercicio"
      wide
      initialFocusRef={firstFieldRef}
      actions={
        <>
          <Button variant="outline" onClick={onClose} disabled={pending}>
            Cancelar
          </Button>
          <Button variant="outline" onClick={() => submit('borrador')} disabled={pending}>
            Guardar como borrador
          </Button>
          <Button onClick={() => submit('aprobado')} loading={pending}>
            Guardar y aprobar
          </Button>
        </>
      }
    >
      <form ref={formRef} id={formId} onSubmit={onSubmit} noValidate aria-label="Subir nuevo ejercicio" className="flex flex-col gap-5">
        <Alert tone="info">
          Este ejercicio <strong>no tendrá análisis automático</strong>: el paciente ve tu video y, al hacerlo, la cámara solo graba un
          respaldo para que lo revises, sin medir el movimiento. Solo lo verás tú{draft.visibility === 'privado' ? ` y ${first}` : ' (y los pacientes a quienes se lo indiques)'}.
        </Alert>

        <div>
          <label htmlFor={`${formId}-file`} className="block text-sm font-semibold text-brand-900">
            Video del ejercicio
          </label>
          <input
            ref={firstFieldRef}
            id={`${formId}-file`}
            type="file"
            accept="video/mp4,video/webm,.mp4,.webm"
            onChange={onFile}
            aria-invalid={errors.file ? true : undefined}
            aria-describedby={`${formId}-file-hint${errors.file ? ` ${fileErrorId}` : ''}`}
            className={cn(
              'mt-2 block w-full cursor-pointer rounded-xl border bg-white text-sm text-ink file:mr-4 file:h-12 file:cursor-pointer file:border-0 file:bg-mint-50 file:px-4 file:text-sm file:font-semibold file:text-brand-700',
              errors.file ? 'border-danger-500' : 'border-line',
            )}
          />
          <p id={`${formId}-file-hint`} className="mt-1 text-sm text-ink-soft">
            {draft.file ? `${draft.file.name} · ${formatFileSize(draft.file.size)}` : 'MP4 o WebM, hasta 80 MB. Se guarda cifrado (AES-256) en un almacenamiento privado.'}
          </p>
          {errors.file && (
            <p id={fileErrorId} className="mt-1 text-sm font-medium text-danger-700">
              {errors.file}
            </p>
          )}
        </div>

        <TextField label="Nombre del ejercicio" value={draft.name} onChange={(event) => change('name', event.target.value)} error={errors.name} autoComplete="off" maxLength={UPLOAD_LIMITS.nameMax} />

        <SelectField
          label="Región anatómica"
          value={draft.region}
          onChange={(event) => change('region', event.target.value as UploadDraft['region'])}
          options={EXERCISE_REGIONS.map((region) => ({ value: region, label: region }))}
        />

        <TextArea
          label="Cómo se hace (paso a paso)"
          rows={5}
          value={draft.steps}
          onChange={(event) => change('steps', event.target.value)}
          error={errors.steps}
          hint={`Un paso por línea (hasta ${UPLOAD_LIMITS.maxSteps}). El paciente los lee junto al video.`}
        />

        <TextArea
          label="Precauciones y criterios de suspensión"
          rows={3}
          value={draft.precautions}
          onChange={(event) => change('precautions', event.target.value)}
          error={errors.precautions}
          hint={`${draft.precautions.length} de ${UPLOAD_LIMITS.precautionsMax} caracteres. Ej.: detener si el dolor supera 6/10.`}
        />

        <div className="rounded-2xl bg-canvas p-4">
          <label className="flex min-h-11 cursor-pointer items-start gap-3">
            <input
              type="checkbox"
              checked={draft.rightsConfirmed}
              onChange={(event) => onRights(event.target.checked)}
              aria-invalid={errors.rightsConfirmed ? true : undefined}
              className="mt-1 size-5 shrink-0 accent-brand-600"
            />
            <span className="text-sm text-ink">
              Confirmo que yo grabé este video, o que tengo autorización expresa o licencia para usarlo. <span className="text-ink-soft">(Obligatorio para guardarlo en mi biblioteca.)</span>
            </span>
          </label>
          {errors.rightsConfirmed && <p className="mt-1 text-sm font-medium text-danger-700">{errors.rightsConfirmed}</p>}
        </div>

        <fieldset aria-describedby={errors.visibility ? `${formId}-vis-error` : undefined}>
          <legend className="text-sm font-semibold text-brand-900">¿Quién podrá usar este ejercicio?</legend>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <label className="relative">
              <input
                type="radio"
                name={`${formId}-vis`}
                value="privado"
                checked={draft.visibility === 'privado'}
                onChange={() => chooseVisibility('privado')}
                disabled={privateBlocked}
                className="peer sr-only"
              />
              <span className={cn(optionBase, 'peer-checked:border-brand-600 peer-checked:bg-mint-50', privateBlocked ? 'cursor-not-allowed border-line opacity-60' : 'border-line hover:border-brand-600')}>
                <span>
                  <span className="block text-sm font-bold text-brand-900">Solo para este paciente</span>
                  <span className="block text-sm text-ink-soft">Solo tú y {first} lo ven. Queda en su plan, no en tu biblioteca.</span>
                </span>
              </span>
            </label>
            <label className="relative">
              <input
                type="radio"
                name={`${formId}-vis`}
                value="biblioteca"
                checked={draft.visibility === 'biblioteca'}
                onChange={() => chooseVisibility('biblioteca')}
                disabled={!draft.rightsConfirmed}
                className="peer sr-only"
              />
              <span className={cn(optionBase, 'peer-checked:border-brand-600 peer-checked:bg-mint-50', !draft.rightsConfirmed ? 'cursor-not-allowed border-line opacity-60' : 'border-line hover:border-brand-600')}>
                <span>
                  <span className="block text-sm font-bold text-brand-900">Guardar en mi biblioteca</span>
                  <span className="block text-sm text-ink-soft">Biblioteca privada tuya, para usarlo con otros pacientes.</span>
                </span>
              </span>
            </label>
          </div>
          {privateBlocked ? (
            <p className="mt-2 flex items-start gap-2 text-sm font-medium text-warn-800">
              <ShieldAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              {first} aún no tiene un consentimiento informado digital vigente: no se puede subir material suyo.
            </p>
          ) : (
            <p className="mt-2 flex items-start gap-2 text-sm text-leaf-700">
              <CircleCheck className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
              {first} tiene consentimiento informado digital vigente.
            </p>
          )}
          {!draft.rightsConfirmed && <p className="mt-1 text-sm text-ink-soft">«Guardar en mi biblioteca» se habilita al confirmar la autoría o autorización de arriba.</p>}
          {errors.visibility && (
            <p id={`${formId}-vis-error`} role="alert" className="mt-2 text-sm font-medium text-danger-700">
              {errors.visibility}
            </p>
          )}
        </fieldset>

        <Alert tone="warning" title="Aviso clínico y de privacidad">
          {UPLOAD_WARNING}
        </Alert>
        <div>
          <label className="flex min-h-11 cursor-pointer items-start gap-3">
            <input
              type="checkbox"
              checked={draft.warningAccepted}
              onChange={(event) => change('warningAccepted', event.target.checked)}
              aria-invalid={errors.warningAccepted ? true : undefined}
              className="mt-1 size-5 shrink-0 accent-brand-600"
            />
            <span className="text-sm text-ink">Leí el aviso y me comprometo a manejar este material con precaución y profesionalismo.</span>
          </label>
          {errors.warningAccepted && <p className="mt-1 text-sm font-medium text-danger-700">{errors.warningAccepted}</p>}
        </div>

        {serverError && <Alert tone="danger">{serverError}</Alert>}
        {pending && (
          <p role="status" className="text-sm text-ink-soft">
            Subiendo el video…
          </p>
        )}
        <button type="submit" hidden aria-hidden="true" tabIndex={-1} />
      </form>
    </Dialog>
  )
}
