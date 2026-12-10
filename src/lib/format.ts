/** Iniciales para avatares. Ignora el tratamiento "Dr." / "Dra.". */
export function getInitials(name: string): string {
  const parts = name
    .replace(/^dra?\.\s+/i, '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
  return parts
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('')
}

export function getFirstName(name: string): string {
  const [first] = name.trim().split(/\s+/)
  return first ?? name
}

/** Ej.: "Miércoles, 18 de noviembre de 2026". */
export function formatLongDate(date: Date = new Date()): string {
  const text = new Intl.DateTimeFormat('es-CL', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date)
  return text.charAt(0).toUpperCase() + text.slice(1)
}

// ── Fechas ISO (yyyy-mm-dd) tratadas como fecha local, sin desfase de zona horaria ──

function parseIsoDate(iso: string): Date {
  const [year, month, day] = iso.split('-').map(Number)
  return new Date(year ?? 1970, (month ?? 1) - 1, day ?? 1)
}

function toIsoDate(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

export function isoToday(): string {
  return toIsoDate(new Date())
}

export function addDays(iso: string, days: number): string {
  const date = parseIsoDate(iso)
  date.setDate(date.getDate() + days)
  return toIsoDate(date)
}

/** Ej.: "12 nov 2026". */
export function formatShortDate(iso: string): string {
  return new Intl.DateTimeFormat('es-CL', { day: 'numeric', month: 'short', year: 'numeric' })
    .format(parseIsoDate(iso))
    .replace(/\./g, '')
}

/** Edad cumplida a la fecha de referencia. */
export function calcAge(birthIso: string, reference: Date = new Date()): number {
  const birth = parseIsoDate(birthIso)
  let age = reference.getFullYear() - birth.getFullYear()
  const hadBirthday =
    reference.getMonth() > birth.getMonth() ||
    (reference.getMonth() === birth.getMonth() && reference.getDate() >= birth.getDate())
  if (!hadBirthday) age -= 1
  return age
}

/** Minúsculas y sin tildes: búsquedas que ignoran "María" vs "maria". */
export function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim()
}

/** Días entre hoy y la fecha ISO (positivo = futuro, negativo = pasado). */
export function daysFromToday(iso: string): number {
  const today = parseIsoDate(isoToday())
  return Math.round((parseIsoDate(iso).getTime() - today.getTime()) / 86_400_000)
}

/** "Hoy", "Mañana", "Ayer" o null cuando la fecha no es cercana. */
export function relativeDayLabel(iso: string): string | null {
  const days = daysFromToday(iso)
  if (days === 0) return 'Hoy'
  if (days === 1) return 'Mañana'
  if (days === -1) return 'Ayer'
  return null
}

/** Ej.: "Hoy", "Mañana", "En 4 días", "Hace 3 días". */
export function formatDaysFromToday(iso: string): string {
  const days = daysFromToday(iso)
  if (days === 0) return 'Hoy'
  if (days === 1) return 'Mañana'
  if (days === -1) return 'Ayer'
  return days > 0 ? `En ${days} días` : `Hace ${Math.abs(days)} días`
}

/** Lunes de la semana de la fecha ISO. */
export function startOfWeek(iso: string): string {
  const date = parseIsoDate(iso)
  const offset = (date.getDay() + 6) % 7 // lunes = 0
  date.setDate(date.getDate() - offset)
  return toIsoDate(date)
}

/** Ej.: "12 nov" (sin año). */
export function formatDayMonth(iso: string): string {
  return new Intl.DateTimeFormat('es-CL', { day: 'numeric', month: 'short' })
    .format(parseIsoDate(iso))
    .replace(/\./g, '')
}

/** Reloj de video: 65 → "1:05". */
export function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds))
  const minutes = Math.floor(safe / 60)
  const seconds = String(safe % 60).padStart(2, '0')
  return `${minutes}:${seconds}`
}

/** Tiempo transcurrido desde una fecha y hora ISO: "Hace un momento", "Hace 5 min", "Hace 3 h", "Hace 2 días". */
export function formatTimeAgo(isoDateTime: string, now: Date = new Date()): string {
  const minutes = Math.floor((now.getTime() - new Date(isoDateTime).getTime()) / 60_000)
  if (minutes < 1) return 'Hace un momento'
  if (minutes < 60) return `Hace ${minutes} min`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `Hace ${hours} h`
  const days = Math.floor(hours / 24)
  if (days === 1) return 'Hace 1 día'
  if (days < 30) return `Hace ${days} días`
  return formatShortDate(isoDateTime.slice(0, 10))
}

// ── Fecha y hora (ISO con hora, ej.: 2026-12-09T15:32:00.000Z) ──────────────────

/** Fecha local (yyyy-mm-dd) de una fecha y hora ISO. */
export function localDateOf(isoDateTime: string): string {
  return toIsoDate(new Date(isoDateTime))
}

/** Ej.: "15:32". */
export function formatTime(isoDateTime: string): string {
  return new Intl.DateTimeFormat('es-CL', { hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(isoDateTime))
}

/** Ej.: "12 nov 2026, 15:32". Fecha y hora exactas, para alertas y registros. */
export function formatDateTime(isoDateTime: string): string {
  return `${formatShortDate(localDateOf(isoDateTime))}, ${formatTime(isoDateTime)}`
}

/** Ej.: "Hoy", "Ayer" o "12 nov 2026": separador de días en una conversación. */
export function formatChatDay(isoDateTime: string): string {
  const date = localDateOf(isoDateTime)
  return relativeDayLabel(date) ?? formatShortDate(date)
}

/** Ej.: "15:32" si es de hoy, "Ayer" o "12 nov": hora compacta para listas. */
export function formatListTime(isoDateTime: string): string {
  const date = localDateOf(isoDateTime)
  if (daysFromToday(date) === 0) return formatTime(isoDateTime)
  return relativeDayLabel(date) ?? formatDayMonth(date)
}
