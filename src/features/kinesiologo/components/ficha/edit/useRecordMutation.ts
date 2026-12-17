import { useMutation, useQueryClient } from '@tanstack/react-query'
import type { PatientRecord } from '@/types/clinical'

/**
 * Guarda una sección de la ficha. La respuesta es la ficha completa y ya actualizada (con la fecha y el responsable
 * del cambio), que reemplaza a la que está en pantalla; lo demás que depende de estos datos se vuelve a pedir.
 */
export function useRecordMutation<TInput>(
  patientId: string,
  save: (patientId: string, input: TInput) => Promise<PatientRecord>,
) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: TInput) => save(patientId, input),
    onSuccess: (record) => {
      queryClient.setQueryData(['patient-record', patientId], record)
      void queryClient.invalidateQueries({ queryKey: ['patients'] })
      void queryClient.invalidateQueries({ queryKey: ['plan-editor', patientId] })
      void queryClient.invalidateQueries({ queryKey: ['exercise-catalog', patientId] })
      void queryClient.invalidateQueries({ queryKey: ['video'] })
      // La rutina y el resumen del paciente salen de estos mismos datos.
      void queryClient.invalidateQueries({ queryKey: ['routine'] })
      void queryClient.invalidateQueries({ queryKey: ['treatment-summary'] })
    },
  })
}
