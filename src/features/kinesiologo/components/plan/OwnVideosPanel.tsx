import { useState } from 'react'
import { useMutation, useQueryClient, type UseQueryResult } from '@tanstack/react-query'
import { Check, CircleCheck, FilePen, Library, Lock, Plus, Trash2, Video } from 'lucide-react'
import { Alert } from '@/components/ui/Alert'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Dialog } from '@/components/ui/Dialog'
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/StateViews'
import { formatDateTime } from '@/lib/format'
import { ApiError } from '@/services/http'
import { deleteExercise, setExerciseStatus } from '@/services/exerciseLibraryService'
import { exerciseApprovalLabels, exerciseVisibilityLabels, type ExerciseApproval, type OwnExercise, type OwnExerciseList } from '@/types/exerciseLibrary'
import type { CatalogExercise } from '@/types/plan'
import { formatFileSize } from './uploadForm'

interface OwnVideosPanelProps {
  query: UseQueryResult<OwnExerciseList>
  /** Ejercicios que el catálogo ofrece para este paciente (permite agregar al plan solo los que corresponden). */
  catalog: CatalogExercise[]
  /** Ejercicios del plan que se está editando (incluye cambios sin guardar). */
  addedIds: ReadonlySet<string>
  /** Aviso de lo último que se hizo (por ejemplo, "Subiste …"). */
  notice: string | null
  onUpload: () => void
  onAdd: (exercise: CatalogExercise) => void
  onShowDemo: (exercise: CatalogExercise) => void
}

function toCatalog(own: OwnExercise): CatalogExercise {
  return {
    id: own.id,
    origin: 'propio',
    name: own.name,
    summary: own.instructions[0] ?? '',
    category: 'personalizado',
    intensity: null,
    stages: ['inicial', 'fortalecimiento'],
    supportsAiTracking: false,
    region: own.region,
    precautions: own.precautions,
    visibility: own.visibility,
    patientId: own.patientId,
    instructions: own.instructions,
    unit: null,
    defaults: { sets: 2, reps: 10, daysPerWeek: 3, target: 0 },
    demoVideo: { src: own.signedVideo.src },
  }
}

/** Pestaña "Videos de kinesiólogo": los ejercicios que subí yo (nadie más los ve), con su estado y visibilidad. */
export function OwnVideosPanel({ query, catalog, addedIds, notice, onUpload, onAdd, onShowDemo }: OwnVideosPanelProps) {
  const queryClient = useQueryClient()
  const [toDelete, setToDelete] = useState<OwnExercise | null>(null)
  const [message, setMessage] = useState<{ tone: 'success' | 'danger'; text: string } | null>(null)

  function refresh() {
    void queryClient.invalidateQueries({ queryKey: ['own-exercises'] })
    void queryClient.invalidateQueries({ queryKey: ['exercise-catalog'] })
  }
  const errorText = (error: unknown) => (error instanceof ApiError ? error.message : 'No pudimos completar la acción. Inténtalo de nuevo.')

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: ExerciseApproval }) => setExerciseStatus(id, status),
    onSuccess: (exercise) => {
      setMessage({
        tone: 'success',
        text: exercise.status === 'aprobado' ? `«${exercise.name}» quedó aprobado y ya se puede indicar en un plan.` : `«${exercise.name}» volvió a borrador.`,
      })
      refresh()
    },
    onError: (error) => setMessage({ tone: 'danger', text: errorText(error) }),
  })
  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteExercise(id),
    onSuccess: () => {
      setMessage({ tone: 'success', text: 'Ejercicio eliminado.' })
      setToDelete(null)
      refresh()
    },
    onError: (error) => {
      setMessage({ tone: 'danger', text: errorText(error) })
      setToDelete(null)
    },
  })

  if (query.isPending) {
    return (
      <div role="status" aria-label="Cargando tus videos" className="flex flex-col gap-3">
        <Skeleton className="h-28" />
        <Skeleton className="h-28" />
      </div>
    )
  }
  if (query.isError) return <ErrorState message="No pudimos cargar tus videos." onRetry={() => void query.refetch()} />

  const exercises = query.data.exercises
  const catalogById = new Map(catalog.map((exercise) => [exercise.id, exercise]))

  return (
    <div>
      <p className="text-sm text-ink-soft">
        Videos que subiste tú. Son privados: ningún otro kinesiólogo los ve, ni siquiera de tu institución. Solo los ejercicios{' '}
        <strong>aprobados</strong> se pueden indicar en un plan.
      </p>

      <div className="mt-3 flex flex-col gap-3" aria-live="polite">
        {notice && !message && <Alert tone="success">{notice}</Alert>}
        {message && <Alert tone={message.tone}>{message.text}</Alert>}
      </div>

      {exercises.length === 0 ? (
        <EmptyState
          icon={Video}
          title="Aún no subes ejercicios"
          description="Sube un video de un ejercicio que no está en el catálogo para indicárselo a un paciente."
          action={
            <Button onClick={onUpload}>
              <Plus className="size-4" aria-hidden="true" />
              Subir nuevo ejercicio
            </Button>
          }
        />
      ) : (
        <ul className="mt-4 flex flex-col gap-4">
          {exercises.map((exercise) => {
            const available = catalogById.get(exercise.id)
            const inPlan = addedIds.has(exercise.id)
            const busy = statusMutation.isPending || deleteMutation.isPending
            const locked = exercise.inUseCount > 0 || inPlan
            return (
              <li key={exercise.id} className="rounded-2xl border border-line bg-white p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={exercise.status === 'aprobado' ? 'success' : 'warning'} icon={exercise.status === 'aprobado' ? CircleCheck : FilePen}>
                    {exerciseApprovalLabels[exercise.status]}
                  </Badge>
                  <Badge tone="info" icon={exercise.visibility === 'privado' ? Lock : Library}>
                    {exercise.visibility === 'privado' ? `${exerciseVisibilityLabels.privado}: ${exercise.patientName ?? 'paciente'}` : exerciseVisibilityLabels.biblioteca}
                  </Badge>
                  <Badge>{exercise.region}</Badge>
                  <Badge>Sin análisis</Badge>
                </div>
                <h4 className="mt-3 text-lg font-bold leading-snug tracking-tight text-brand-900">{exercise.name}</h4>
                <p className="mt-1 text-sm text-ink-soft">
                  {exercise.video.fileName} · {formatFileSize(exercise.video.sizeBytes)} · subido el {formatDateTime(exercise.createdAt)}
                </p>
                {exercise.inUseCount > 0 && (
                  <p className="mt-1 text-sm text-ink-soft">En el plan vigente de {exercise.inUseCount === 1 ? '1 paciente' : `${exercise.inUseCount} pacientes`}.</p>
                )}

                <div className="mt-4 flex flex-wrap gap-2">
                  <Button variant="ghost" onClick={() => onShowDemo(toCatalog(exercise))}>
                    <Video className="size-4" aria-hidden="true" />
                    Ver video
                  </Button>
                  {exercise.status === 'borrador' ? (
                    <Button variant="soft" disabled={busy} onClick={() => statusMutation.mutate({ id: exercise.id, status: 'aprobado' })} aria-label={`Aprobar: ${exercise.name}`}>
                      <Check className="size-4" aria-hidden="true" />
                      Aprobar
                    </Button>
                  ) : (
                    <>
                      {available ? (
                        inPlan ? (
                          <Button variant="soft" disabled aria-label={`${exercise.name}: ya está en el plan`} className="disabled:opacity-100">
                            <Check className="size-4" aria-hidden="true" />
                            Agregado
                          </Button>
                        ) : (
                          <Button variant="outline" onClick={() => onAdd(available)} aria-label={`Agregar al plan: ${exercise.name}`}>
                            <Plus className="size-4" aria-hidden="true" />
                            Agregar al plan
                          </Button>
                        )
                      ) : (
                        <span className="self-center text-sm text-ink-soft">Solo se indica a {exercise.patientName ?? 'otro paciente'}.</span>
                      )}
                      <Button
                        variant="ghost"
                        disabled={busy || locked}
                        title={locked ? 'Está en un plan: quítalo del plan antes de volverlo borrador.' : undefined}
                        onClick={() => statusMutation.mutate({ id: exercise.id, status: 'borrador' })}
                        aria-label={`Volver a borrador: ${exercise.name}`}
                      >
                        <FilePen className="size-4" aria-hidden="true" />
                        Volver a borrador
                      </Button>
                    </>
                  )}
                  <Button
                    variant="ghost"
                    disabled={busy || locked}
                    title={locked ? 'Está en un plan: quítalo del plan antes de eliminarlo.' : undefined}
                    onClick={() => setToDelete(exercise)}
                    aria-label={`Eliminar: ${exercise.name}`}
                    className="text-danger-700 hover:bg-danger-50 hover:text-danger-700"
                  >
                    <Trash2 className="size-4" aria-hidden="true" />
                    Eliminar
                  </Button>
                </div>
              </li>
            )
          })}
        </ul>
      )}

      <Dialog
        open={toDelete !== null}
        onClose={() => setToDelete(null)}
        role="alertdialog"
        title="¿Eliminar este ejercicio?"
        actions={
          <>
            <Button variant="outline" onClick={() => setToDelete(null)}>
              Conservarlo
            </Button>
            <Button variant="danger" loading={deleteMutation.isPending} onClick={() => toDelete && deleteMutation.mutate(toDelete.id)}>
              Eliminar
            </Button>
          </>
        }
      >
        {toDelete && `«${toDelete.name}» y su video se borrarán de tu cuenta. Esta acción no se puede deshacer.`}
      </Dialog>
    </div>
  )
}
