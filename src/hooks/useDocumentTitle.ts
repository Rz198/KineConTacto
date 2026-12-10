import { useEffect } from 'react'

const APP_NAME = 'KineConTacto'

/** Actualiza el título de la pestaña (útil para lectores de pantalla y navegación). */
export function useDocumentTitle(title: string): void {
  useEffect(() => {
    document.title = `${title} | ${APP_NAME}`
  }, [title])
}
