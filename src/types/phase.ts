/**
 * Fase del tratamiento que ve el paciente. El kinesiólogo la define en «Tratamiento vigente» con tres campos que ya
 * existen en la ficha: «Título o fase» (nombre), «Inicio» y «Duración (semanas)». No hay tabla ni campo nuevo: la fase
 * se calcula en el servidor a partir de la versión vigente del plan, así que paciente y kinesiólogo ven siempre lo mismo.
 */

/**
 * - `programada`: la fase aún no empieza (la fecha de inicio es futura).
 * - `en-curso`: dentro de sus semanas.
 * - `por-revisar`: ya pasaron sus semanas; el kinesiólogo decide si avanza a la siguiente fase o la extiende.
 * - `pausada` / `finalizada`: el plan fue pausado o finalizado por el kinesiólogo.
 */
export type PhaseState = 'programada' | 'en-curso' | 'por-revisar' | 'pausada' | 'finalizada'

export interface TreatmentPhase {
  /** Nombre del tratamiento sin la fase. Ej.: «Rehabilitación de hombro». */
  treatmentName: string
  /** Nombre de la fase tal como lo escribió el kinesiólogo. Ej.: «Fase inicial». null si el título no distingue una fase. */
  name: string | null
  state: PhaseState
  /** Fecha ISO de inicio de la fase. */
  startDate: string
  /** Fecha ISO del último día de la fase (inicio + semanas). */
  endDate: string
  /** Semanas que indicó el kinesiólogo. */
  durationWeeks: number
  /** Semana en curso (1 a durationWeeks). 0 si aún no empieza; durationWeeks cuando ya se cumplió. */
  currentWeek: number
  /** Días que faltan para el último día de la fase (0 si ya pasó). */
  daysLeft: number
  /** Avance por tiempo, 0–100. */
  elapsedPercent: number
  /** Rutinas que corresponden a toda la fase (frecuencia semanal × semanas). */
  routinesPrescribed: number
  /** Días en que el paciente completó su rutina dentro de la fase. */
  routinesDone: number
  /** Versión del plan de la que sale (cada cambio del kinesiólogo crea una nueva). */
  planVersion: number
}
