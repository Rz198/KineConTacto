import { useId, useRef, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft } from 'lucide-react'
import { Alert } from '@/components/ui/Alert'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { EmergencyNotice } from '@/components/ui/EmergencyNotice'
import { SelectField } from '@/components/ui/SelectField'
import { TextArea } from '@/components/ui/TextArea'
import { TextField } from '@/components/ui/TextField'
import { useDocumentTitle } from '@/hooks/useDocumentTitle'
import { cn } from '@/lib/cn'
import { createTicket } from '@/services/ticketService'
import type { Role } from '@/types'
import {
  ticketCategoryLabels,
  ticketPriorityHints,
  ticketPriorityLabels,
  type TicketCategory,
  type TicketPriority,
} from '@/types/ticket'
import { ticketKeys } from '../hooks'
import { supportPaths } from '../supportPaths'
import { DESCRIPTION_MAX, SUBJECT_MAX, hasTicketErrors, isCategory, validateTicket, type TicketErrors } from '../validation'

const priorities: TicketPriority[] = ['baja', 'media', 'alta']

/** Formulario para reportar un error. El solicitante y la fecha los registra el servidor. */
export function NuevoTicketPage({ role }: { role: Role }) {
  useDocumentTitle('Nuevo reporte de soporte')
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [params] = useSearchParams()
  const preset = params.get('categoria') ?? ''
  const group = useId()
  const paths = supportPaths(role)

  const [category, setCategory] = useState<TicketCategory | ''>(isCategory(preset) ? preset : '')
  const [priority, setPriority] = useState<TicketPriority | ''>('')
  const [subject, setSubject] = useState('')
  const [description, setDescription] = useState('')
  const [errors, setErrors] = useState<TicketErrors>({})
  const categoryRef = useRef<HTMLSelectElement>(null)
  const subjectRef = useRef<HTMLInputElement>(null)
  const descriptionRef = useRef<HTMLTextAreaElement>(null)
  const priorityRef = useRef<HTMLInputElement>(null)

  const mutation = useMutation({
    mutationFn: createTicket,
    onSuccess: (ticket) => {
      void queryClient.invalidateQueries({ queryKey: ticketKeys.all })
      navigate(paths.ticket(ticket.id), { state: { sent: true } })
    },
  })

  function submit() {
    const found = validateTicket({ category, priority, subject, description })
    setErrors(found)
    if (hasTicketErrors(found)) {
      ;(found.category ? categoryRef : found.priority ? priorityRef : found.subject ? subjectRef : descriptionRef).current?.focus()
      return
    }
    mutation.mutate({ category: category as TicketCategory, priority: priority as TicketPriority, subject, description })
  }

  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-6">
      <div>
        <Link to={paths.list} className="inline-flex items-center gap-1 text-sm font-semibold text-brand-700 hover:underline">
          <ArrowLeft className="size-4" aria-hidden="true" />
          Volver a soporte
        </Link>
        <h1 className="mt-3 text-2xl font-bold tracking-tight text-brand-900">Nuevo reporte</h1>
        <p className="mt-1 text-sm text-ink-soft">Cuéntanos qué pasó. Mientras más claro, más rápido podremos ayudarte.</p>
      </div>

      {role === 'paciente' && <EmergencyNotice />}

      <Card>
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault()
            submit()
          }}
          className="flex flex-col gap-5"
        >
          <div>
            <SelectField
              ref={categoryRef}
              label="Categoría"
              value={category}
              onChange={(event) => setCategory(event.target.value as TicketCategory | '')}
              aria-invalid={errors.category ? true : undefined}
              options={[{ value: '', label: 'Elige una categoría…' }, ...(Object.keys(ticketCategoryLabels) as TicketCategory[]).map((c) => ({ value: c, label: ticketCategoryLabels[c] }))]}
            />
            {errors.category && <p className="mt-2 text-sm font-medium text-danger-700">{errors.category}</p>}
          </div>

          <fieldset>
            <legend className="text-sm font-semibold text-brand-900">¿Qué tanto te afecta?</legend>
            <div className="mt-2 grid gap-2 sm:grid-cols-3">
              {priorities.map((item, index) => (
                <label key={item}>
                  <input
                    ref={index === 0 ? priorityRef : undefined}
                    type="radio"
                    name={group}
                    checked={priority === item}
                    onChange={() => setPriority(item)}
                    className="peer sr-only"
                  />
                  <span
                    className={cn(
                      'flex h-full cursor-pointer flex-col gap-1 rounded-xl border p-3 text-left',
                      'border-line bg-white hover:border-brand-600',
                      'peer-checked:border-brand-600 peer-checked:bg-mint-50',
                      'peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand-600',
                    )}
                  >
                    <span className="text-sm font-bold text-brand-900">{ticketPriorityLabels[item]}</span>
                    <span className="text-xs leading-snug text-ink-soft">{ticketPriorityHints[item]}</span>
                  </span>
                </label>
              ))}
            </div>
            {errors.priority && <p className="mt-2 text-sm font-medium text-danger-700">{errors.priority}</p>}
          </fieldset>

          <TextField
            ref={subjectRef}
            label="Resumen del problema"
            value={subject}
            onChange={(event) => setSubject(event.target.value)}
            error={errors.subject}
            maxLength={SUBJECT_MAX}
            placeholder="Ej.: La cámara no se activa"
          />

          <TextArea
            ref={descriptionRef}
            label="Descripción"
            value={description}
            onChange={(event) => setDescription(event.target.value)}
            error={errors.description}
            rows={6}
            maxLength={DESCRIPTION_MAX}
            hint="¿Qué estabas haciendo, qué esperabas que pasara y qué pasó en realidad?"
          />

          <Alert tone="warning" title="Cuida los datos">
            No escribas contraseñas ni datos clínicos de pacientes (nombres, RUT, diagnósticos). Si hace falta identificar un caso, soporte te pedirá lo mínimo por este mismo ticket.
          </Alert>

          {mutation.isError && (
            <Alert tone="danger" title="No pudimos enviar el reporte">
              {mutation.error instanceof Error ? mutation.error.message : 'Inténtalo de nuevo.'}
            </Alert>
          )}

          <div className="flex flex-wrap justify-end gap-3">
            <Button type="button" variant="ghost" onClick={() => navigate(paths.list)}>
              Cancelar
            </Button>
            <Button type="submit" loading={mutation.isPending}>
              Enviar reporte
            </Button>
          </div>
        </form>
      </Card>
    </div>
  )
}
