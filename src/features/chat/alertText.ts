import { PAIN_SCALE_MAX } from '@/lib/pain'
import type { AlertType, ChatAlertPayload } from '@/types/chat'

/** Título corto de una alerta del chat. */
export function alertHeadline(payload: Pick<ChatAlertPayload, 'alertType' | 'highPain'>): string {
  if (payload.alertType === 'dolor') return payload.highPain ? 'Alerta de dolor alto' : 'Reporte de dolor'
  const titles: Record<AlertType, string> = {
    consulta: 'Consulta del paciente',
    dolor: 'Reporte de dolor',
    'dificultad-ejercicio': 'Dificultad con un ejercicio',
    'falta-adherencia': 'Falta de adherencia',
    'riesgo-abandono': 'Riesgo de abandono',
    otro: 'Alerta',
  }
  return titles[payload.alertType]
}

/** Texto de apoyo de una alerta, en tercera persona para el kinesiólogo y en segunda para el paciente. */
export function alertSentence(payload: ChatAlertPayload, viewer: 'paciente' | 'kinesiologo'): string {
  const pain = payload.painLevel === null ? '' : ` Nivel reportado: ${payload.painLevel}/${PAIN_SCALE_MAX}.`
  const exercise = payload.relatedExerciseName ? ` Ejercicio relacionado: ${payload.relatedExerciseName}.` : ''
  if (viewer === 'paciente') {
    const what =
      payload.alertType === 'dolor' ? 'reporte de dolor' : payload.alertType === 'dificultad-ejercicio' ? 'consulta sobre un ejercicio' : 'consulta'
    return `Enviaste un ${what} desde Progreso.${pain}${exercise}`
  }
  const what =
    payload.alertType === 'dolor'
      ? payload.highPain
        ? 'El paciente reportó un nivel de dolor alto.'
        : 'El paciente reportó dolor.'
      : payload.alertType === 'dificultad-ejercicio'
        ? 'El paciente indicó dificultad con un ejercicio.'
        : 'El paciente envió una consulta.'
  return `${what}${pain}${exercise}`
}
