import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Link, useBlocker, useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, ClipboardList, UserX } from 'lucide-react'
import { Alert } from '@/components/ui/Alert'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { ButtonLink } from '@/components/ui/ButtonLink'
import { Card } from '@/components/ui/Card'
import { Dialog } from '@/components/ui/Dialog'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/StateViews'
import { TextArea } from '@/components/ui/TextArea'
import { TextField } from '@/components/ui/TextField'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { env } from '@/lib/env'
import { getFirstName, isoToday } from '@/lib/format'
import { paths } from '@/routes/paths'
import { ApiError } from '@/services/http'
import { listOwnExercises } from '@/services/exerciseLibraryService'
import { getExerciseCatalog, getPlanEditor, savePlan } from '@/services/planService'
import type { OwnExercise } from '@/types/exerciseLibrary'
import { PLAN_LIMITS, type CatalogExercise, type PlanDetail, type PlanEditorData } from '@/types/plan'
import { CatalogPanel, type CatalogTab } from '../components/plan/CatalogPanel'
import { DemoDialog } from '../components/plan/DemoDialog'
import { OwnVideosPanel } from '../components/plan/OwnVideosPanel'
import {
  draftToInput,
  isDirty,
  newDraftItem,
  toDraft,
  validateDraft,
  type DraftPlan,
  type ItemField,
  type PlanErrors,
} from '../components/plan/planForm'
import { SelectedExerciseRow } from '../components/plan/SelectedExerciseRow'
import { UploadExerciseDialog } from '../components/plan/UploadExerciseDialog'

const EMPTY_ERRORS: PlanErrors = { byItem: {} }

function PlanSkeleton() {
  return (
    <div role="status" aria-label="Cargando el plan terapéutico" className="mt-6 grid gap-6 lg:grid-cols-[2fr_3fr]">
      <Skeleton className="h-[34rem]" />
      <Skeleton className="h-[34rem]" />
    </div>
  )
}

interface PlanEditorProps {
  data: PlanEditorData
  catalog: CatalogExercise[]
}

/** Editor del plan: datos del plan y ejercicios a la izquierda, catálogo (con recomendados) a la derecha. */
function PlanEditor({ data, catalog }: PlanEditorProps) {
  const { patientId, patientName } = data
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const formRef = useRef<HTMLFormElement>(null)

  const [saved, setSaved] = useState<DraftPlan>(() => toDraft(data.plan, isoToday()))
  const [draft, setDraft] = useState<DraftPlan>(saved)
  const [errors, setErrors] = useState<PlanErrors>(EMPTY_ERRORS)
  const [announcement, setAnnouncement] = useState('')
  const [savedVersion, setSavedVersion] = useState<number | null>(null)
  const [demo, setDemo] = useState<CatalogExercise | null>(null)
  const [tab, setTab] = useState<CatalogTab>('catalogo')
  const [uploadOpen, setUploadOpen] = useState(false)
  const [uploadNotice, setUploadNotice] = useState<string | null>(null)
  const ownQuery = useQuery({ queryKey: ['own-exercises'], queryFn: listOwnExercises, refetchOnWindowFocus: false })

  const byId = useMemo(() => new Map(catalog.map((exercise) => [exercise.id, exercise])), [catalog])
  const unitOf = (id: string) => {
    const exercise = byId.get(id)
    return exercise ? exercise.unit : '°'
  }
  const addedIds = useMemo(() => new Set(draft.items.map((item) => item.exerciseId)), [draft.items])
  const dirty = isDirty(draft, saved)

  // ── Salir con cambios sin guardar (el enlace "Volver", "Cancelar", el menú o el botón Atrás) ──
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) => dirty && currentLocation.pathname !== nextLocation.pathname,
  )
  useEffect(() => {
    if (!dirty) return
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  const mutation = useMutation({
    mutationFn: () => savePlan(patientId, draftToInput(draft)),
    onSuccess: (plan: PlanDetail) => {
      const next = toDraft(plan, isoToday())
      setSaved(next)
      setDraft(next)
      setSavedVersion(plan.version)
      void queryClient.invalidateQueries({ queryKey: ['patient-record', patientId] })
      void queryClient.invalidateQueries({ queryKey: ['plan-editor', patientId] })
      void queryClient.invalidateQueries({ queryKey: ['exercise-catalog', patientId] })
      // Cuántos pacientes usan cada video propio (impide volverlo borrador o eliminarlo mientras esté en un plan).
      void queryClient.invalidateQueries({ queryKey: ['own-exercises'] })
      // La rutina y el resumen del paciente salen de este mismo plan.
      void queryClient.invalidateQueries({ queryKey: ['routine'] })
      void queryClient.invalidateQueries({ queryKey: ['treatment-summary'] })
    },
  })

  function edit(change: (current: DraftPlan) => DraftPlan) {
    setDraft(change)
    setSavedVersion(null)
    mutation.reset()
  }

  function addExercise(exercise: CatalogExercise) {
    if (addedIds.has(exercise.id)) return
    if (draft.items.length >= PLAN_LIMITS.maxExercises) {
      setAnnouncement(`El plan puede tener como máximo ${PLAN_LIMITS.maxExercises} ejercicios.`)
      return
    }
    edit((current) => ({ ...current, items: [...current.items, newDraftItem(exercise)] }))
    setErrors((current) => ({ ...current, items: undefined }))
    setAnnouncement(`Agregaste ${exercise.name} al plan.`)
  }

  function onUploaded(exercise: OwnExercise) {
    setUploadOpen(false)
    setTab('videos')
    const state = exercise.status === 'aprobado' ? 'aprobado' : 'guardado como borrador'
    setUploadNotice(`Subiste «${exercise.name}» (${state}).`)
    setAnnouncement(`Ejercicio ${exercise.name} subido, ${state}.`)
  }

  function removeExercise(id: string) {
    const name = byId.get(id)?.name ?? 'El ejercicio'
    edit((current) => ({ ...current, items: current.items.filter((item) => item.exerciseId !== id) }))
    setAnnouncement(`Quitaste ${name} del plan.`)
  }

  function changeItem(id: string, field: ItemField, value: string) {
    edit((current) => ({
      ...current,
      items: current.items.map((item) => {
        if (item.exerciseId !== id) return item
        return { ...item, [field]: value }
      }),
    }))
    setErrors((current) => {
      const itemErrors = current.byItem[id]
      if (!itemErrors?.[field]) return current
      return { ...current, byItem: { ...current.byItem, [id]: { ...itemErrors, [field]: undefined } } }
    })
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const found = validateDraft(draft, unitOf)
    if (found) {
      setErrors(found)
      // Lleva el foco al primer campo con error.
      requestAnimationFrame(() => formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus())
      return
    }
    setErrors(EMPTY_ERRORS)
    mutation.mutate()
  }

  const hasPlan = data.plan !== null
  const hasErrors =
    Object.values(errors).some((value) => typeof value === 'string') ||
    Object.values(errors.byItem).some((item) => item && Object.values(item).some(Boolean))
  const saveError =
    mutation.error instanceof ApiError ? mutation.error.message : mutation.isError ? 'No pudimos guardar el plan. Inténtalo de nuevo.' : null

  return (
    <>
      <p className="sr-only" role="status" aria-live="polite">
        {announcement}
      </p>

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[2fr_3fr]">
        <Card className="p-6 sm:p-8">
          <form ref={formRef} onSubmit={onSubmit} noValidate aria-label="Plan terapéutico">
            <h2 className="text-2xl font-bold tracking-tight text-brand-900">Datos del plan</h2>

            <div className="mt-5 flex flex-col gap-5">
              <TextField
                label="Nombre"
                value={draft.name}
                onChange={(event) => edit((current) => ({ ...current, name: event.target.value }))}
                error={errors.name}
                autoComplete="off"
              />
              <TextArea
                label="Objetivo general"
                rows={3}
                value={draft.objective}
                onChange={(event) => edit((current) => ({ ...current, objective: event.target.value }))}
                error={errors.objective}
                hint={`${draft.objective.length} de ${PLAN_LIMITS.objectiveMax} caracteres`}
              />
              <div className="grid gap-5 sm:grid-cols-2">
                <TextField
                  label="Fecha de inicio"
                  type="date"
                  value={draft.startDate}
                  onChange={(event) => edit((current) => ({ ...current, startDate: event.target.value }))}
                  error={errors.startDate}
                />
                <TextField
                  label="Duración"
                  value={`${data.plan?.totalSessions ?? 10} sesiones`}
                  readOnly
                  hint="Estructura fija del tratamiento."
                />
              </div>
            </div>

            {data.precautions.length > 0 && (
              <Alert tone="warning" title={`Precauciones de ${getFirstName(patientName)}`} className="mt-6">
                <ul className="list-disc space-y-1 pl-5">
                  {data.precautions.map((precaution) => (
                    <li key={precaution}>{precaution}</li>
                  ))}
                </ul>
              </Alert>
            )}

            <h2 className="mt-8 text-2xl font-bold tracking-tight text-brand-900">Ejercicios seleccionados</h2>
            {draft.items.length > 0 ? (
              <ul className="mt-4 flex flex-col gap-3">
                {draft.items.map((item) => {
                  const exercise = byId.get(item.exerciseId)
                  if (!exercise) return null
                  return (
                    <SelectedExerciseRow
                      key={item.exerciseId}
                      item={item}
                      exercise={exercise}
                      errors={errors.byItem[item.exerciseId]}
                      onChange={(field, value) => changeItem(item.exerciseId, field, value)}
                      onRemove={() => removeExercise(item.exerciseId)}
                    />
                  )
                })}
              </ul>
            ) : (
              <p
                className={`mt-4 rounded-2xl border border-dashed p-5 text-sm ${errors.items ? 'border-danger-500 text-danger-700' : 'border-line text-ink-soft'}`}
                role={errors.items ? 'alert' : undefined}
              >
                {errors.items ?? 'Aún no hay ejercicios en el plan. Agrégalos desde el catálogo.'}
              </p>
            )}

            <div className="mt-6 flex flex-col gap-3">
              {savedVersion !== null && (
                <Alert tone="success" title={`Plan guardado (versión ${savedVersion})`}>
                  {getFirstName(patientName)} verá los cambios en su rutina la próxima vez que la abra.
                </Alert>
              )}
              {saveError && <Alert tone="danger">{saveError}</Alert>}
              {hasErrors && !saveError && <Alert tone="danger">Revisa los campos marcados antes de guardar.</Alert>}

              <div className="flex flex-wrap gap-3">
                <Button variant="outline" onClick={() => void navigate(paths.kine.ficha(patientId))}>
                  {dirty ? 'Cancelar' : 'Volver a la ficha'}
                </Button>
                <Button type="submit" loading={mutation.isPending} disabled={!dirty && hasPlan}>
                  Guardar plan terapéutico
                </Button>
              </div>
            </div>
          </form>
        </Card>

        <CatalogPanel
          exercises={catalog}
          addedIds={addedIds}
          lastPain={data.lastPain}
          tab={tab}
          onTabChange={(next) => {
            setTab(next)
            setUploadNotice(null)
          }}
          onUpload={() => setUploadOpen(true)}
          ownCount={ownQuery.data ? ownQuery.data.exercises.length : null}
          videosTab={
            <OwnVideosPanel
              query={ownQuery}
              catalog={catalog}
              addedIds={addedIds}
              notice={uploadNotice}
              onUpload={() => setUploadOpen(true)}
              onAdd={addExercise}
              onShowDemo={setDemo}
            />
          }
          onAdd={addExercise}
          onShowDemo={setDemo}
        />
      </div>

      <DemoDialog exercise={demo} onClose={() => setDemo(null)} />
      <UploadExerciseDialog
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        patientId={patientId}
        patientName={patientName}
        consent={data.consent}
        onUploaded={onUploaded}
      />

      <Dialog
        open={blocker.state === 'blocked'}
        onClose={() => blocker.reset?.()}
        role="alertdialog"
        title="¿Salir sin guardar?"
        actions={
          <>
            <Button variant="outline" onClick={() => blocker.proceed?.()}>
              Salir sin guardar
            </Button>
            <Button onClick={() => blocker.reset?.()}>Seguir editando</Button>
          </>
        }
      >
        Tienes cambios en el plan que aún no se guardan. Si sales ahora, se perderán.
      </Dialog>
    </>
  )
}

/** Plan terapéutico del paciente (RF-K04/K05): datos del plan, ejercicios con su dosificación y catálogo integrado. */
export function PlanTerapeuticoPage() {
  const { patientId = '' } = useParams()
  const enabled = patientId !== ''

  const editorQuery = useQuery({
    queryKey: ['plan-editor', patientId],
    queryFn: () => getPlanEditor(patientId),
    enabled,
    // El editor guarda su propio borrador: no se vuelve a pedir al volver a la pestaña mientras se edita.
    refetchOnWindowFocus: false,
  })
  const catalogQuery = useQuery({
    queryKey: ['exercise-catalog', patientId],
    queryFn: () => getExerciseCatalog(patientId),
    enabled,
    refetchOnWindowFocus: false,
  })

  const data = editorQuery.data
  useDocumentTitle(data ? `Plan terapéutico de ${data.patientName}` : 'Plan terapéutico')

  const backToRecord = (
    <Link
      to={paths.kine.ficha(patientId)}
      className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-brand-700 underline-offset-4 hover:underline"
    >
      <ArrowLeft className="size-4" aria-hidden="true" />
      Volver al paciente
    </Link>
  )

  if (editorQuery.isError && !data) {
    const notFound = editorQuery.error instanceof ApiError && editorQuery.error.status === 404
    if (notFound) {
      return (
        <EmptyState
          icon={UserX}
          title="No encontramos a este paciente"
          description="Puede que el enlace esté incompleto o que el paciente no esté entre tus pacientes."
          action={<ButtonLink to={paths.kine.pacientes}>Volver a pacientes</ButtonLink>}
        />
      )
    }
    return (
      <>
        {backToRecord}
        <ErrorState onRetry={() => void editorQuery.refetch()} />
      </>
    )
  }

  const hasPlan = data?.plan != null

  return (
    <>
      {backToRecord}

      <header className="mt-3 flex flex-wrap items-start justify-between gap-3">
        <div>
          {data && <p className="text-xs font-bold uppercase tracking-widest text-leaf-700">{data.patientName}</p>}
          <h1 className="mt-1 text-3xl font-bold tracking-tight text-brand-900 sm:text-4xl">
            {hasPlan ? 'Actualizar plan terapéutico' : 'Crear plan terapéutico'}
          </h1>
          <p className="mt-2 text-ink-soft">
            Tratamiento limitado al hombro · estructura de {data?.plan?.totalSessions ?? 10} sesiones
          </p>
        </div>
        {env.useMocks && (
          <Badge tone="info" icon={ClipboardList}>
            Simulación
          </Badge>
        )}
      </header>

      {catalogQuery.isError && !catalogQuery.data ? (
        <ErrorState message="No pudimos cargar el catálogo de ejercicios." onRetry={() => void catalogQuery.refetch()} />
      ) : !data || !catalogQuery.data ? (
        <PlanSkeleton />
      ) : (
        <PlanEditor key={patientId} data={data} catalog={catalogQuery.data.exercises} />
      )}
    </>
  )
}
