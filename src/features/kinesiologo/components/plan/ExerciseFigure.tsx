import type { ReactNode } from 'react'
import type { ExerciseId } from '@/types/vision'

/**
 * Ilustración esquemática de cada ejercicio (figura de palitos). Sirve de imagen del catálogo
 * mientras no haya un video de una persona real; es decorativa, el nombre del ejercicio la acompaña.
 */

const BODY = 'stroke-brand-600'
const BAND = 'stroke-leaf-300'

function Limb({ points, className = BODY }: { points: string; className?: string }) {
  return <polyline points={points} fill="none" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round" className={className} />
}

/** Cuerpo de frente: cabeza, tronco y piernas. Los brazos se dibujan aparte. */
function FrontBody() {
  return (
    <>
      <Limb points="160,70 160,128" />
      <Limb points="160,128 146,190" />
      <Limb points="160,128 174,190" />
      <circle cx="160" cy="48" r="18" className="fill-brand-900" />
    </>
  )
}

function Dashed({ d }: { d: string }) {
  return <path d={d} fill="none" strokeWidth="4" strokeLinecap="round" strokeDasharray="2 9" className={BAND} />
}

const poses: Record<ExerciseId, ReactNode> = {
  // Codo pegado al cuerpo, antebrazo hacia afuera, banda sujeta a un poste.
  'rotacion-externa': (
    <>
      <FrontBody />
      <Limb points="160,80 174,110 224,110" />
      <Limb points="160,80 146,108 144,134" />
      <rect x="258" y="66" width="9" height="116" rx="4.5" className="fill-leaf-300" />
      <path d="M224 110 Q242 128 258 112" fill="none" strokeWidth="4" strokeLinecap="round" className="stroke-brand-600/60" />
      <Dashed d="M180 140 Q206 150 226 130" />
    </>
  ),
  // Brazo estirado hacia el costado, hasta la altura del hombro.
  'elevacion-lateral': (
    <>
      <FrontBody />
      <Limb points="160,80 236,84" />
      <Limb points="160,80 146,108 144,134" />
      <Dashed d="M236 148 Q248 116 242 92" />
    </>
  ),
  // De perfil: ambos brazos se elevan hacia adelante (la otra mano ayuda).
  'elevacion-frontal': (
    <>
      <Limb points="150,74 150,128" />
      <Limb points="150,128 138,190" />
      <Limb points="150,128 164,190" />
      <circle cx="150" cy="48" r="18" className="fill-brand-900" />
      <Limb points="150,80 206,56" />
      <Limb points="150,84 196,70" className="stroke-brand-600/60" />
      <Dashed d="M214 110 Q226 84 214 64" />
    </>
  ),
  // Tronco inclinado hacia adelante y brazo colgando que se balancea.
  'pendulo-codman': (
    <>
      <Limb points="122,124 184,98" />
      <Limb points="122,124 112,190" />
      <Limb points="122,124 138,190" />
      <circle cx="204" cy="94" r="17" className="fill-brand-900" />
      <Limb points="178,102 184,168" />
      <Dashed d="M156 184 Q184 196 214 184" />
    </>
  ),
  // Codos hacia atrás: juntar los omóplatos.
  'retraccion-escapular': (
    <>
      <FrontBody />
      <Limb points="156,80 112,100 130,128" />
      <Limb points="164,80 208,100 190,128" />
      <Dashed d="M94 84 L120 84" />
      <Dashed d="M226 84 L200 84" />
    </>
  ),
}

interface ExerciseFigureProps {
  exerciseId: ExerciseId
  className?: string
}

export function ExerciseFigure({ exerciseId, className }: ExerciseFigureProps) {
  return (
    <svg viewBox="0 0 320 200" preserveAspectRatio="xMidYMax meet" aria-hidden="true" focusable="false" className={className}>
      <circle cx="40" cy="22" r="26" className="fill-white/60" />
      <circle cx="292" cy="196" r="44" className="fill-white/50" />
      {poses[exerciseId]}
    </svg>
  )
}
