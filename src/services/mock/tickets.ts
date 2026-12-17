import {
  cleanTicket,
  hasTicketErrors,
  validateComment,
  validateResolution,
  validateTicket,
} from '@/features/soporte/validation'
import type { Role } from '@/types'
import type {
  SupportTicket,
  TicketEvent,
  TicketFilters,
  TicketInput,
  TicketStatus,
  TicketSummary,
} from '@/types/ticket'
import { ApiError } from '../http'
import { findAccount } from './chatStore'
import { assertMockSession } from './session'

/**
 * SOLO DATOS SIMULADOS: imita al backend de soporte. Los tickets viven en memoria (se pierden al recargar).
 * El servidor real debe aplicar las mismas reglas: cada persona solo ve sus tickets, el solicitante y la fecha
 * los fija el servidor, y un ticket cerrado no admite cambios.
 */

const delay = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

interface Requester {
  id: string
  name: string
  role: Role
}

function currentUser(): Requester {
  const user = findAccount(assertMockSession())
  if (!user) throw new ApiError('Tu sesión no es válida o expiró. Inicia sesión nuevamente.', 401)
  return { id: user.id, name: user.name, role: user.role }
}

// ── Almacén ────────────────────────────────────────────────────────────────────

interface TicketRecord extends SupportTicket {
  /** Última vez que el solicitante abrió el ticket. */
  seenAt: string
  /** Último movimiento del equipo de soporte (para saber si hay novedades). */
  staffAt: string | null
}

let tickets: TicketRecord[] | null = null
let counter = 0
let eventCounter = 0

const SUPPORT_TEAM = ['Valentina Paredes', 'Matías Cortés'] as const

function hoursAgo(hours: number): string {
  return new Date(Date.now() - hours * 3_600_000).toISOString()
}

function nextTicketId(): string {
  counter += 1
  return `TCK-${String(counter).padStart(4, '0')}`
}

function event(partial: Omit<TicketEvent, 'id'>): TicketEvent {
  eventCounter += 1
  return { id: `TEV-${String(eventCounter).padStart(4, '0')}`, ...partial }
}

interface SeedInput {
  requester: Requester
  category: TicketInput['category']
  priority: TicketInput['priority']
  subject: string
  description: string
  hoursOld: number
  /** Qué pasó después: lo que hizo el equipo de soporte. */
  progress?: 'asignado' | 'en-proceso' | 'cerrado'
  assignee?: string
  resolution?: string
  comment?: string
  /** El solicitante todavía no ve lo último que hizo soporte. */
  unseen?: boolean
}

function seedTicket(input: SeedInput): TicketRecord {
  const createdAt = hoursAgo(input.hoursOld)
  const events: TicketEvent[] = [
    event({ at: createdAt, kind: 'creado', byName: input.requester.name, byRole: input.requester.role, note: 'Reporte enviado.', fromStatus: null, toStatus: 'abierto', assignee: null }),
  ]
  let status: TicketStatus = 'abierto'
  let assigneeName: string | null = null
  let closedAt: string | null = null
  let staffAt: string | null = null
  const later = (fraction: number) => hoursAgo(input.hoursOld * (1 - fraction))

  if (input.progress) {
    assigneeName = input.assignee ?? SUPPORT_TEAM[0]
    staffAt = later(0.3)
    events.push(event({ at: staffAt, kind: 'asignado', byName: 'Soporte KineConTacto', byRole: 'administrador', note: `Asignado a ${assigneeName}.`, fromStatus: null, toStatus: null, assignee: assigneeName }))
    status = 'en-proceso'
    staffAt = later(0.45)
    events.push(event({ at: staffAt, kind: 'estado', byName: assigneeName, byRole: 'administrador', note: 'Estamos revisando el problema.', fromStatus: 'abierto', toStatus: 'en-proceso', assignee: null }))
  }
  if (input.comment) {
    events.push(event({ at: later(0.6), kind: 'comentario', byName: input.requester.name, byRole: input.requester.role, note: input.comment, fromStatus: null, toStatus: null, assignee: null }))
  }
  if (input.progress === 'cerrado' && input.resolution) {
    closedAt = later(0.85)
    staffAt = closedAt
    status = 'cerrado'
    events.push(event({ at: closedAt, kind: 'cerrado', byName: assigneeName ?? SUPPORT_TEAM[0], byRole: 'administrador', note: input.resolution, fromStatus: 'en-proceso', toStatus: 'cerrado', assignee: null }))
  }
  const updatedAt = events[events.length - 1]?.at ?? createdAt
  return {
    id: nextTicketId(),
    requesterId: input.requester.id,
    requesterName: input.requester.name,
    requesterRole: input.requester.role,
    category: input.category,
    priority: input.priority,
    subject: input.subject,
    description: input.description,
    status,
    assigneeName,
    createdAt,
    updatedAt,
    closedAt,
    resolution: status === 'cerrado' ? (input.resolution ?? null) : null,
    hasUpdate: false,
    events,
    seenAt: input.unseen && staffAt ? new Date(new Date(staffAt).getTime() - 60_000).toISOString() : updatedAt,
    staffAt,
  }
}

function seed(): TicketRecord[] {
  const kine: Requester = { id: 'KIN-001', name: 'Dra. Camila Rojas', role: 'kinesiologo' }
  const patient: Requester = { id: 'PAC-001', name: 'Antonia Muñóz', role: 'paciente' }
  const other: Requester = { id: 'PAC-002', name: 'Josefina Araya', role: 'paciente' }
  return [
    seedTicket({
      requester: kine, category: 'videos', priority: 'alta', hoursOld: 20 * 24, progress: 'cerrado', assignee: 'Matías Cortés',
      subject: 'El video de un paciente no se reproduce',
      description: 'Al abrir la revisión del video de un paciente queda la pantalla negra y no avanza. Pasa solo con ese video; los demás se ven bien.',
      resolution: 'El archivo se había subido incompleto. Se recuperó la copia del dispositivo del paciente y el video ya se reproduce. Si vuelve a ocurrir con otro, avísanos con este mismo reporte.',
    }),
    seedTicket({
      requester: kine, category: 'datos', priority: 'media', hoursOld: 30, progress: 'asignado', assignee: 'Valentina Paredes', unseen: true,
      subject: 'El gráfico de dolor muestra una fecha equivocada',
      description: 'En la ficha de un paciente el último punto del gráfico de dolor aparece con la fecha de ayer, pero la sesión fue hoy.',
      comment: 'Lo vi también en otro paciente, siempre con un día de diferencia.',
    }),
    seedTicket({
      requester: kine, category: 'otro', priority: 'baja', hoursOld: 3,
      subject: 'Sugerencia: ordenar la lista de alertas por paciente',
      description: 'Sería útil poder ordenar la bandeja de alertas por el nombre del paciente, además de la prioridad.',
    }),
    seedTicket({
      requester: patient, category: 'camara', priority: 'alta', hoursOld: 6 * 24, progress: 'cerrado', assignee: 'Valentina Paredes',
      subject: 'La cámara no se activa en mi teléfono',
      description: 'Cuando toco «Activar la cámara y comenzar» no pasa nada y no me pide permiso. Uso el navegador del teléfono.',
      resolution: 'El permiso de cámara estaba bloqueado para el sitio. Te indicamos cómo activarlo en los ajustes del navegador y probamos contigo: ya funciona. Gracias por avisarnos.',
    }),
    seedTicket({
      requester: patient, category: 'chat', priority: 'media', hoursOld: 26, progress: 'asignado', assignee: 'Matías Cortés', unseen: true,
      subject: 'No me llegó el mensaje de voz de mi kinesióloga',
      description: 'Mi kinesióloga dice que me envió un audio ayer, pero en el chat solo veo el texto.',
    }),
    seedTicket({
      requester: other, category: 'cuenta', priority: 'media', hoursOld: 10,
      subject: 'No puedo cambiar mi contraseña',
      description: 'El enlace del correo dice que venció, aunque lo abrí enseguida.',
    }),
  ]
}

function store(): TicketRecord[] {
  if (!tickets) tickets = seed()
  return tickets
}

/** Solo para pruebas: deja el almacén como al inicio. */
export function resetMockTickets(): void {
  tickets = null
  counter = 0
  eventCounter = 0
}

// ── Vistas ─────────────────────────────────────────────────────────────────────

function view(record: TicketRecord): SupportTicket {
  const { seenAt, staffAt, ...ticket } = record
  return {
    ...ticket,
    hasUpdate: staffAt !== null && staffAt > seenAt,
    events: record.events.map((e) => ({ ...e })),
  }
}

/** Busca un ticket y comprueba que sea de quien pregunta; si no, responde como si no existiera. */
function ownTicket(user: Requester, ticketId: string): TicketRecord {
  const found = store().find((t) => t.id === ticketId)
  if (!found || found.requesterId !== user.id) throw new ApiError('No encontramos este ticket.', 404)
  return found
}

function touch(record: TicketRecord, at: string): void {
  record.updatedAt = at
}

// ── API simulada (lo que el cliente consume) ───────────────────────────────────

export async function mockListTickets(filters: TicketFilters): Promise<SupportTicket[]> {
  const user = currentUser()
  await delay(300)
  return store()
    .filter((t) => {
      if (t.requesterId !== user.id) return false
      if (filters.status === 'abiertos' ? t.status === 'cerrado' : filters.status !== 'todos' && t.status !== filters.status) return false
      return filters.category === 'todas' || t.category === filters.category
    })
    .sort((a, b) => Number(a.status === 'cerrado') - Number(b.status === 'cerrado') || b.updatedAt.localeCompare(a.updatedAt))
    .map(view)
}

export async function mockGetTicket(ticketId: string): Promise<SupportTicket> {
  const user = currentUser()
  await delay(250)
  return view(ownTicket(user, ticketId))
}

export async function mockCreateTicket(input: TicketInput): Promise<SupportTicket> {
  const user = currentUser()
  await delay(500)
  store() // primero el almacén: así el código nuevo siempre sigue al de los tickets de ejemplo
  const errors = validateTicket(input)
  if (hasTicketErrors(errors)) throw new ApiError('Revisa los datos del reporte.', 422)
  const clean = cleanTicket(input)
  const now = new Date().toISOString()
  const record: TicketRecord = {
    id: nextTicketId(),
    requesterId: user.id,
    requesterName: user.name,
    requesterRole: user.role,
    ...clean,
    status: 'abierto',
    assigneeName: null,
    createdAt: now,
    updatedAt: now,
    closedAt: null,
    resolution: null,
    hasUpdate: false,
    events: [event({ at: now, kind: 'creado', byName: user.name, byRole: user.role, note: 'Reporte enviado.', fromStatus: null, toStatus: 'abierto', assignee: null })],
    seenAt: now,
    staffAt: null,
  }
  store().push(record)
  return view(record)
}

export async function mockAddTicketComment(ticketId: string, text: string): Promise<SupportTicket> {
  const user = currentUser()
  await delay(350)
  const record = ownTicket(user, ticketId)
  if (record.status === 'cerrado') throw new ApiError('Este ticket ya está cerrado. Si el problema continúa, crea un reporte nuevo.', 409)
  if (validateComment(text)) throw new ApiError('Revisa el comentario.', 422)
  const now = new Date().toISOString()
  record.events.push(event({ at: now, kind: 'comentario', byName: user.name, byRole: user.role, note: text.trim(), fromStatus: null, toStatus: null, assignee: null }))
  touch(record, now)
  record.seenAt = now
  return view(record)
}

export async function mockMarkTicketSeen(ticketId: string): Promise<void> {
  const user = currentUser()
  await delay(100)
  ownTicket(user, ticketId).seenAt = new Date().toISOString()
}

export async function mockGetTicketSummary(): Promise<TicketSummary> {
  const user = currentUser()
  await delay(150)
  const own = store().filter((t) => t.requesterId === user.id)
  return { open: own.filter((t) => t.status !== 'cerrado').length, updated: own.filter((t) => view(t).hasUpdate).length }
}

// ── Lado del administrador (simulado) ──────────────────────────────────────────
// El panel del administrador es software aparte. Estas funciones imitan lo que hará ese panel contra el mismo servidor,
// para poder probar el seguimiento. No forman parte de ninguna pantalla de esta aplicación.

export const mockAdmin = {
  /** Asigna un responsable. Si estaba abierto, pasa a «en proceso». */
  assign(ticketId: string, assignee: string = SUPPORT_TEAM[0]): SupportTicket {
    const record = store().find((t) => t.id === ticketId)
    if (!record) throw new ApiError('No encontramos este ticket.', 404)
    if (record.status === 'cerrado') throw new ApiError('Este ticket ya está cerrado.', 409)
    const now = new Date().toISOString()
    record.assigneeName = assignee
    record.events.push(event({ at: now, kind: 'asignado', byName: 'Soporte KineConTacto', byRole: 'administrador', note: `Asignado a ${assignee}.`, fromStatus: null, toStatus: null, assignee }))
    if (record.status === 'abierto') {
      record.status = 'en-proceso'
      record.events.push(event({ at: now, kind: 'estado', byName: assignee, byRole: 'administrador', note: 'Estamos revisando el problema.', fromStatus: 'abierto', toStatus: 'en-proceso', assignee: null }))
    }
    record.staffAt = now
    touch(record, now)
    return view(record)
  },

  /** Responde al solicitante sin cerrar. */
  comment(ticketId: string, text: string): SupportTicket {
    const record = store().find((t) => t.id === ticketId)
    if (!record) throw new ApiError('No encontramos este ticket.', 404)
    if (record.status === 'cerrado') throw new ApiError('Este ticket ya está cerrado.', 409)
    const now = new Date().toISOString()
    record.events.push(event({ at: now, kind: 'comentario', byName: record.assigneeName ?? 'Soporte KineConTacto', byRole: 'administrador', note: text, fromStatus: null, toStatus: null, assignee: null }))
    record.staffAt = now
    touch(record, now)
    return view(record)
  },

  /** Cierra el ticket. Exige una resolución; un ticket cerrado no se vuelve a modificar. */
  close(ticketId: string, resolution: string): SupportTicket {
    const record = store().find((t) => t.id === ticketId)
    if (!record) throw new ApiError('No encontramos este ticket.', 404)
    if (record.status === 'cerrado') throw new ApiError('Este ticket ya está cerrado.', 409)
    const problem = validateResolution(resolution)
    if (problem) throw new ApiError(problem, 422)
    const now = new Date().toISOString()
    const from = record.status
    record.status = 'cerrado'
    record.closedAt = now
    record.resolution = resolution.trim()
    record.events.push(event({ at: now, kind: 'cerrado', byName: record.assigneeName ?? 'Soporte KineConTacto', byRole: 'administrador', note: resolution.trim(), fromStatus: from, toStatus: 'cerrado', assignee: null }))
    record.staffAt = now
    touch(record, now)
    return view(record)
  },
}

/** En desarrollo, deja el panel simulado a mano en la consola: `kcMockAdmin.close('TCK-0003', 'Resolución…')`. */
if (import.meta.env.DEV && typeof window !== 'undefined') {
  ;(window as unknown as { kcMockAdmin?: typeof mockAdmin }).kcMockAdmin = mockAdmin
}
