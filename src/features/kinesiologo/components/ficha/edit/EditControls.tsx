import { useEffect, useState, type RefObject } from 'react'
import { History, Pencil } from 'lucide-react'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { formatDateTime } from '@/lib/format'
import { ApiError } from '@/services/http'
import type { AuditStamp } from '@/types/clinical'
import type { FieldErrors } from '@/types/recordEdit'

/** Botón "Editar" de una card (solo lo ve el kinesiólogo). */
export function EditButton({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <Button variant="outline" onClick={onClick} aria-label={label} className="shrink-0">
      <Pencil className="size-4" aria-hidden="true" />
      Editar
    </Button>
  )
}

interface SaveBarProps {
  saving: boolean
  /** Sin cambios no hay nada que guardar. */
  dirty: boolean
  onCancel: () => void
}

/** Guardar cambios / Cancelar al pie de una card en edición. */
export function SaveBar({ saving, dirty, onCancel }: SaveBarProps) {
  return (
    <div className="mt-6 flex flex-col-reverse gap-3 border-t border-line pt-5 sm:flex-row sm:justify-end">
      <Button variant="outline" onClick={onCancel} disabled={saving}>
        Cancelar
      </Button>
      <Button type="submit" loading={saving} disabled={!dirty}>
        Guardar cambios
      </Button>
    </div>
  )
}

/** Trazabilidad: quién y cuándo modificó la sección por última vez. */
export function AuditLine({ stamp }: { stamp: AuditStamp | undefined }) {
  if (!stamp) return null
  return (
    <p className="mt-5 flex items-start gap-1.5 text-xs text-ink-soft">
      <History className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
      <span>
        Última modificación: {formatDateTime(stamp.at)} · {stamp.by}
      </span>
    </p>
  )
}

/** Confirmación tras guardar. */
export function SavedNotice({ children = 'Cambios guardados correctamente.' }: { children?: string }) {
  return (
    <Alert tone="success" className="mb-4">
      {children}
    </Alert>
  )
}

/** Error al guardar: lo escrito se conserva en el formulario. */
export function SaveError({ error }: { error: unknown }) {
  if (!error) return null
  const message =
    error instanceof ApiError ? error.message : 'No pudimos guardar los cambios. Revisa tu conexión e inténtalo otra vez.'
  return (
    <Alert tone="danger" title="No se guardaron los cambios" className="mb-4">
      {message} Lo que escribiste sigue aquí.
    </Alert>
  )
}

/** Resumen de errores de validación (los campos además muestran el suyo). */
export function ValidationSummary({ errors }: { errors: FieldErrors }) {
  const count = Object.keys(errors).length
  if (count === 0) return null
  return (
    <Alert tone="danger" title="Revisa los datos antes de guardar" className="mb-4">
      {count === 1 ? 'Hay 1 campo por corregir.' : `Hay ${count} campos por corregir.`} No se perdió nada de lo que escribiste.
    </Alert>
  )
}

/** Modo de una card: ver / editar, y el aviso de "guardado" que se apaga solo. */
export function useSectionMode() {
  const [editing, setEditing] = useState(false)
  const [saved, setSaved] = useState(false)

  useEffect(() => {
    if (!saved) return
    const timer = window.setTimeout(() => setSaved(false), 8000)
    return () => window.clearTimeout(timer)
  }, [saved])

  return {
    editing,
    saved,
    startEdit: () => {
      setSaved(false)
      setEditing(true)
    },
    cancel: () => setEditing(false),
    finish: () => {
      setEditing(false)
      setSaved(true)
    },
  }
}

/** Al fallar la validación, lleva el foco al primer campo con error. */
export function useFocusFirstError(formRef: RefObject<HTMLFormElement | null>, errors: FieldErrors) {
  useEffect(() => {
    if (Object.keys(errors).length === 0) return
    formRef.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()
  }, [errors, formRef])
}

/** Quita el error de un campo en cuanto el profesional lo vuelve a escribir. */
export function withoutError(errors: FieldErrors, key: string): FieldErrors {
  if (!(key in errors)) return errors
  const { [key]: _removed, ...rest } = errors
  return rest
}
