/**
 * Reglas para registrar una acción sobre una alerta. Funciones puras: las usan el formulario y el servicio simulado
 * (que imita al backend), así los dos validan exactamente lo mismo.
 *
 * Resolver, posponer y escalar EXIGEN un motivo; posponer y pedir un control exigen fecha; derivar y escalar, un destino.
 */
import { addDays } from '@/lib/format'
import { ESCALATION_DESTINATIONS, type AlertActionInput, type AlertActionKind } from '@/types/alert'

export const NOTE_MIN = 10
export const NOTE_MAX = 1000
export const MESSAGE_MIN = 3
export const POSTPONE_MAX_DAYS = 30
export const CONTROL_MAX_DAYS = 120

export interface AlertActionErrors {
  note?: string
  date?: string
  destination?: string
}

/** Acciones que cambian el estado de la alerta. */
export const STATUS_ACTIONS: ReadonlySet<AlertActionKind> = new Set(['posponer', 'escalar', 'resolver'])

export const noteLabels: Record<AlertActionInput['kind'], string> = {
  mensaje: 'Mensaje para el paciente',
  control: 'Indicación del control',
  derivacion: 'Motivo de la derivación',
  nota: 'Nota clínica',
  posponer: 'Motivo para posponer',
  escalar: 'Motivo para escalar',
  resolver: 'Cómo se resolvió',
}

export function needsDate(kind: AlertActionInput['kind']): boolean {
  return kind === 'control' || kind === 'posponer'
}

export function needsDestination(kind: AlertActionInput['kind']): boolean {
  return kind === 'derivacion' || kind === 'escalar'
}

export function validateAlertAction(input: AlertActionInput, today: string): AlertActionErrors {
  const errors: AlertActionErrors = {}
  const note = input.note.trim()
  const min = input.kind === 'mensaje' ? MESSAGE_MIN : NOTE_MIN

  if (note.length === 0) {
    errors.note = input.kind === 'mensaje' ? 'Escribe el mensaje.' : 'Este registro es obligatorio: explica el motivo o la acción.'
  } else if (note.length < min) {
    errors.note = `Agrega un poco más de detalle (mínimo ${min} caracteres).`
  } else if (note.length > NOTE_MAX) {
    errors.note = `Máximo ${NOTE_MAX} caracteres.`
  }

  if (needsDate(input.kind)) {
    const limit = input.kind === 'posponer' ? POSTPONE_MAX_DAYS : CONTROL_MAX_DAYS
    if (!input.date || !/^\d{4}-\d{2}-\d{2}$/.test(input.date)) {
      errors.date = input.kind === 'posponer' ? 'Elige hasta cuándo se pospone.' : 'Elige la fecha del control.'
    } else if (input.kind === 'posponer' && input.date <= today) {
      errors.date = 'La fecha debe ser posterior a hoy.'
    } else if (input.kind === 'control' && input.date < today) {
      errors.date = 'La fecha no puede ser anterior a hoy.'
    } else if (input.date > addDays(today, limit)) {
      errors.date = `Elige una fecha dentro de los próximos ${limit} días.`
    }
  }

  if (needsDestination(input.kind)) {
    if (!input.destination || !(ESCALATION_DESTINATIONS as readonly string[]).includes(input.destination)) {
      errors.destination = 'Elige a quién se deriva.'
    }
  }

  return errors
}

export function hasErrors(errors: AlertActionErrors): boolean {
  return Object.keys(errors).length > 0
}
