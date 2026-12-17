/**
 * Reglas del reporte de soporte. Funciones puras: las usan el formulario y el servicio simulado
 * (que imita al backend), así los dos validan exactamente lo mismo. El backend real debe repetirlas.
 */
import {
  ticketCategoryLabels,
  ticketPriorityLabels,
  type TicketCategory,
  type TicketInput,
  type TicketPriority,
} from '@/types/ticket'

export const SUBJECT_MIN = 5
export const SUBJECT_MAX = 80
export const DESCRIPTION_MIN = 20
export const DESCRIPTION_MAX = 2000
export const COMMENT_MIN = 3
export const COMMENT_MAX = 1000
export const RESOLUTION_MIN = 10
export const RESOLUTION_MAX = 2000

export interface TicketErrors {
  category?: string
  priority?: string
  subject?: string
  description?: string
}

export function isCategory(value: string): value is TicketCategory {
  return value in ticketCategoryLabels
}

export function isPriority(value: string): value is TicketPriority {
  return value in ticketPriorityLabels
}

export function validateTicket(input: { category: string; priority: string; subject: string; description: string }): TicketErrors {
  const errors: TicketErrors = {}
  if (!isCategory(input.category)) errors.category = 'Elige la categoría que mejor describe el problema.'
  if (!isPriority(input.priority)) errors.priority = 'Indica qué tanto te afecta.'

  const subject = input.subject.trim()
  if (subject.length === 0) errors.subject = 'Escribe un resumen corto del problema.'
  else if (subject.length < SUBJECT_MIN) errors.subject = `Agrega un poco más (mínimo ${SUBJECT_MIN} caracteres).`
  else if (subject.length > SUBJECT_MAX) errors.subject = `Máximo ${SUBJECT_MAX} caracteres.`

  const description = input.description.trim()
  if (description.length === 0) errors.description = 'Cuéntanos qué pasó para poder ayudarte.'
  else if (description.length < DESCRIPTION_MIN) errors.description = `Cuéntanos un poco más: qué hacías y qué ocurrió (mínimo ${DESCRIPTION_MIN} caracteres).`
  else if (description.length > DESCRIPTION_MAX) errors.description = `Máximo ${DESCRIPTION_MAX} caracteres.`
  return errors
}

export function validateComment(text: string): string | undefined {
  const value = text.trim()
  if (value.length === 0) return 'Escribe tu comentario.'
  if (value.length < COMMENT_MIN) return `Agrega un poco más (mínimo ${COMMENT_MIN} caracteres).`
  if (value.length > COMMENT_MAX) return `Máximo ${COMMENT_MAX} caracteres.`
  return undefined
}

/** Cerrar exige dejar una resolución. Lo usa el administrador (software aparte) y la simulación del servidor. */
export function validateResolution(text: string): string | undefined {
  const value = text.trim()
  if (value.length === 0) return 'Para cerrar un ticket debes dejar una resolución.'
  if (value.length < RESOLUTION_MIN) return `Explica qué se hizo (mínimo ${RESOLUTION_MIN} caracteres).`
  if (value.length > RESOLUTION_MAX) return `Máximo ${RESOLUTION_MAX} caracteres.`
  return undefined
}

export const hasTicketErrors = (errors: TicketErrors): boolean => Object.keys(errors).length > 0

/** Texto que se guarda: sin espacios sobrantes en los bordes. */
export function cleanTicket(input: TicketInput): TicketInput {
  return { ...input, subject: input.subject.trim(), description: input.description.trim() }
}
