import { QueryClient } from '@tanstack/react-query'

/**
 * TanStack Query administra el estado del servidor: caché, recarga y estados de carga.
 * Es un módulo aparte para poder vaciar la caché al cerrar sesión (los datos clínicos
 * de un usuario no deben quedar en memoria para el siguiente).
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      refetchOnWindowFocus: false,
      // No se reintentan los errores 4xx (sesión, permisos, datos): solo fallas de red o 5xx.
      retry: (failureCount, error) => {
        const status = (error as { status?: number }).status ?? 0
        if (status >= 400 && status < 500) return false
        return failureCount < 1
      },
    },
  },
})
