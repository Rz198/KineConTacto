import { CircleAlert, CircleCheck, TriangleAlert, type LucideIcon } from 'lucide-react'
import type { BadgeTone } from '@/components/ui/Badge'
import { normalizeText } from '@/lib/format'

export interface PainLevel {
  label: string
  tone: BadgeTone
  icon: LucideIcon
}

/**
 * Desde este dolor (EVA 0–10) un reporte del paciente se trata como «dolor alto» y genera una alerta destacada.
 * CRITERIO PROVISORIO: lo define la institución con su equipo clínico.
 */
export const HIGH_PAIN_FROM = 7

/** Desde este dolor se recomienda contactar de inmediato al profesional o a urgencias. Provisorio, igual que el anterior. */
export const CRITICAL_PAIN_FROM = 9

/** Escala numérica usada por la aplicación (0 a PAIN_SCALE_MAX). */
export const PAIN_SCALE_MAX = 10

/**
 * Con este dolor al comenzar el día (el máximo de la escala) los ejercicios de hoy quedan bloqueados.
 * CRITERIO PROVISORIO: lo confirma el área clínica.
 */
export const BLOCK_ROUTINE_FROM = PAIN_SCALE_MAX

/** true si, con el dolor marcado antes de empezar, hoy no se hacen ejercicios. */
export function blocksRoutineToday(pain: number): boolean {
  return pain >= BLOCK_ROUTINE_FROM
}

/**
 * Señales de alarma que el paciente puede describir con sus palabras. Regla simple y visible (sin tildes, en minúsculas);
 * la lista definitiva la fija el área clínica de la institución.
 */
const ALARM_PATTERNS = [
  'entumec',
  'adormec',
  'perdida de fuerza',
  'perdida de movilidad',
  'no puedo mover',
  'no puedo levantar',
  'debilidad',
  'fiebre',
  'inflamacion importante',
  'muy hinchado',
  'dolor insoportable',
  'dolor intenso',
  'no aguanto',
  'dolor en el pecho',
  'falta de aire',
]

/** true si el texto describe alguna señal de alarma (ver ALARM_PATTERNS). */
export function describesAlarmSymptoms(text: string): boolean {
  const normalized = normalizeText(text)
  return ALARM_PATTERNS.some((pattern) => normalized.includes(pattern))
}

/** Clasificación habitual de la escala de dolor (EVA, 0–10). */
export function getPainLevel(value: number): PainLevel {
  if (value <= 0) return { label: 'Sin dolor', tone: 'success', icon: CircleCheck }
  if (value <= 3) return { label: 'Dolor leve', tone: 'success', icon: CircleCheck }
  if (value <= 6) return { label: 'Dolor moderado', tone: 'warning', icon: TriangleAlert }
  return { label: 'Dolor intenso', tone: 'danger', icon: CircleAlert }
}
