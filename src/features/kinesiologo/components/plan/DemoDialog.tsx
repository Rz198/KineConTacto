import { Button } from '@/components/ui/Button'
import { Dialog } from '@/components/ui/Dialog'
import type { CatalogExercise } from '@/types/plan'

interface DemoDialogProps {
  exercise: CatalogExercise | null
  onClose: () => void
}

/** Video de referencia del ejercicio. Las instrucciones escritas acompañan al video (accesibilidad). */
export function DemoDialog({ exercise, onClose }: DemoDialogProps) {
  const video = exercise?.demoVideo
  return (
    <Dialog
      open={exercise !== null && video !== undefined}
      onClose={onClose}
      title={exercise ? `Demostración: ${exercise.name}` : 'Demostración'}
      wide
      actions={
        <Button variant="outline" onClick={onClose}>
          Cerrar
        </Button>
      }
    >
      {exercise && video && (
        <div className="flex flex-col gap-4">
          <video
            key={video.src}
            src={video.src}
            poster={video.poster}
            controls
            playsInline
            preload="metadata"
            aria-label={`Video de demostración: ${exercise.name}`}
            className="aspect-video w-full rounded-xl bg-brand-900 object-contain"
          />
          <div>
            <p className="font-bold text-brand-900">Cómo se hace</p>
            <ol className="mt-2 list-decimal space-y-1 pl-5">
              {exercise.instructions.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
          </div>
          {exercise.precautions && (
            <div>
              <p className="font-bold text-brand-900">Precauciones y cuándo suspender</p>
              <p className="mt-2">{exercise.precautions}</p>
            </div>
          )}
        </div>
      )}
    </Dialog>
  )
}
