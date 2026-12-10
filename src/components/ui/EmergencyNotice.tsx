import { Siren } from 'lucide-react'
import { cn } from '@/lib/cn'

/**
 * Aviso de seguridad obligatorio en la experiencia del paciente:
 * la aplicación complementa el tratamiento, no reemplaza la atención de urgencia.
 */
export function EmergencyNotice({ className }: { className?: string }) {
  return (
    <aside
      aria-label="Aviso de seguridad"
      className={cn('flex gap-3 rounded-xl border border-warn-300 bg-warn-50 p-4 text-sm text-warn-800', className)}
    >
      <Siren className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
      <p className="leading-relaxed">
        KineConTacto complementa tu tratamiento y <strong>no reemplaza la atención médica ni de urgencia</strong>. Si
        tienes una emergencia, llama al <strong>131 (SAMU)</strong> o acude al servicio de urgencia más cercano.
      </p>
    </aside>
  )
}
